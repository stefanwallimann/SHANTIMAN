import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { InvitationCryptoService } from './invitation-crypto.service.js';

/** Delivery adapter MUST honor idempotencyKey across retries before live use. */
export interface InvitationDeliveryAdapter {
  deliver(message: {
    recipient: string;
    token: string;
    type: 'TENANT_INVITATION' | 'MEMBER_INVITATION';
    idempotencyKey: string;
  }): Promise<void>;
}

type Job = {
  id: string;
  invitation_id: string | null;
  delivery_type: 'TENANT_INVITATION' | 'MEMBER_INVITATION';
  recipient_email: string;
  ciphertext: string;
  iv: string;
  auth_tag: string;
  key_version: string;
  attempts: number;
  expires_at: Date | null;
  used_at: Date | null;
  revoked_at: Date | null;
};

function hasOneUpdatedRow(value: unknown): boolean {
  if (!Array.isArray(value) || value.length !== 2) {
    return false;
  }

  const [rows, affected] = value;

  return (
    Array.isArray(rows) &&
    rows.length === 1 &&
    typeof rows[0]?.id === 'string' &&
    affected === 1
  );
}

@Injectable()
export class InvitationDeliveryWorker {
  // An abandoned PROCESSING claim may be retried only after this interval.
  // An external mail adapter MUST support idempotency; this is at-least-once.
  private readonly claimTimeoutSeconds = 900;
  private readonly maxAttempts = 5;

  constructor(
    private readonly dataSource: DataSource,
    private readonly cryptoService: InvitationCryptoService,
    private readonly adapter: InvitationDeliveryAdapter,
  ) {}

  /** Explicit single-operation call. No scheduler or live mail transport. */
  async processOne(): Promise<'EMPTY' | 'SENT' | 'RETRY' | 'CANCELLED' | 'REVIEW_REQUIRED'> {
    const job = await this.dataSource.transaction(async (manager) => {
      const rows: Job[] = await manager.query(`
        SELECT o.id, o.invitation_id, o.delivery_type, o.recipient_email,
               o.ciphertext, o.iv, o.auth_tag, o.key_version, o.attempts,
               i.expires_at, i.used_at, i.revoked_at
        FROM invitation_delivery_outbox o
        LEFT JOIN tenant_invitations i ON i.id = o.invitation_id
        WHERE (
          (o.status = 'PENDING'
           AND o.next_attempt_at <= NOW())
          OR
          (o.status = 'FAILED'
           AND o.authorized_at IS NULL
           AND o.authorization_attempt IS NULL
           AND o.next_attempt_at <= NOW())
          OR
          (o.status = 'PROCESSING'
           AND o.authorized_at IS NULL
           AND o.authorization_attempt IS NULL
           AND o.updated_at <
             NOW() - ($1 * INTERVAL '1 second'))
        )
        AND o.attempts < $2
        ORDER BY o.created_at, o.id
        LIMIT 1 FOR UPDATE OF o SKIP LOCKED
      `, [this.claimTimeoutSeconds, this.maxAttempts]);
      if (rows.length === 0) return null;
      const row = rows[0];
      const claimed: Array<{ id: string }> =
        await manager.query(`
        UPDATE invitation_delivery_outbox
        SET status='PROCESSING',
            attempts=attempts+1,
            updated_at=NOW()
        WHERE id=$1
          AND attempts=$2
          AND status IN ('PENDING','FAILED','PROCESSING')
          AND authorized_at IS NULL
          AND authorization_attempt IS NULL
        RETURNING id
      `, [row.id, row.attempts]);

      if (claimed.length !== 1) return null;
      // attempts is the fencing value for this claim.
      return {...row, attempts: row.attempts + 1};
    });
    if (!job) return 'EMPTY';

    // MEMBER delivery is deliberately disabled until its domain-specific
    // invitation lookup and BUSINESS_OWNER authority are implemented.
    const invalid = job.delivery_type !== 'TENANT_INVITATION' ||
      !job.invitation_id || !job.expires_at ||
      new Date(job.expires_at).getTime() <= Date.now() ||
      job.used_at !== null || job.revoked_at !== null;
    if (invalid) {
      await this.transition(job.id, job.attempts, 'CANCELLED');
      return 'CANCELLED';
    }
    // Pre-authorization failures may still use the bounded retry path.
    try {
      // A1: Preserve the existing claim revalidation.
      const rows: Array<{ allowed: boolean }> =
        await this.dataSource.query(`
          SELECT (
            o.status = 'PROCESSING'
            AND o.attempts = $2
            AND o.delivery_type = 'TENANT_INVITATION'
            AND i.id IS NOT NULL
            AND i.used_at IS NULL
            AND i.revoked_at IS NULL
            AND i.expires_at > NOW()
            AND i.tenant_id = o.tenant_id
          ) AS allowed
          FROM invitation_delivery_outbox o
          LEFT JOIN tenant_invitations i
            ON i.id = o.invitation_id
          WHERE o.id = $1
        `, [job.id, job.attempts]);


      if (rows.length !== 1 || rows[0].allowed !== true) {
        await this.transition(job.id, job.attempts, 'CANCELLED');
        return 'CANCELLED';
      }
    } catch {
      await this.transition(job.id, job.attempts, 'FAILED');
      return 'RETRY';
    }

    // B4-B: Atomic authorization before token access or delivery.
    let authorized: boolean;

    try {
      authorized = await this.authorizeDelivery(
        job.id,
        job.attempts,
      );
    } catch {
      // Authorization failure is not permission to deliver.
      // Do not retry automatically if the database outcome is unknown.
      return 'REVIEW_REQUIRED';
    }

    if (!authorized) {
      // Conditional transition affects only the still-owned
      // PROCESSING claim. It cannot cancel an authorized delivery.
      await this.transition(job.id, job.attempts, 'CANCELLED');
      return 'CANCELLED';
    }

    // From here onward automatic retries are forbidden.
    try {
      const token = this.cryptoService.unseal({
        ciphertext: job.ciphertext,
        iv: job.iv,
        authTag: job.auth_tag,
        keyVersion: job.key_version,
      });

      await this.adapter.deliver({
        recipient: job.recipient_email,
        token,
        type: job.delivery_type,
        idempotencyKey: job.id,
      });
    } catch {
      // External delivery outcome may be unknown.
      // Preserve DELIVERY_AUTHORIZED for manual reconciliation.
      return 'REVIEW_REQUIRED';
    }

    try {
      const completed = await this.completeAuthorizedDelivery(
        job.id,
        job.attempts,
      );

      return completed ? 'SENT' : 'REVIEW_REQUIRED';
    } catch {
      // Delivery may have succeeded even if persistence failed.
      // Never trigger another automatic delivery.
      return 'REVIEW_REQUIRED';
    }
  }


  /**
   * Atomically authorizes a claimed invitation delivery.
   *
   * Lock order: Tenant -> Invitation -> Outbox.
   * No external adapter call occurs inside this transaction.
   *
   * Not yet activated in processOne().
   */
  private async authorizeDelivery(
    jobId: string,
    claimAttempt: number,
  ): Promise<boolean> {
    if (!Number.isSafeInteger(claimAttempt) || claimAttempt <= 0) {
      return false;
    }

    return this.dataSource.transaction(async (manager) => {
      // Discover identifiers without acquiring row locks.
      // Revalidate all relationships after locking.
      const candidates: Array<{
        tenant_id: string;
        invitation_id: string | null;
      }> = await manager.query(`
        SELECT tenant_id, invitation_id
        FROM invitation_delivery_outbox
        WHERE id = $1
      `, [jobId]);

      if (candidates.length !== 1) return false;

      const candidate = candidates[0];
      if (!candidate.invitation_id) return false;

      // 1. Lock tenant.
      const tenants: Array<{ id: string }> =
        await manager.query(`
          SELECT id
          FROM tenants
          WHERE id = $1
          FOR UPDATE
        `, [candidate.tenant_id]);

      if (tenants.length !== 1) return false;

      // 2. Lock invitation.
      const invitations: Array<{
        id: string;
        tenant_id: string;
        used_at: Date | null;
        revoked_at: Date | null;
        expires_at: Date;
      }> = await manager.query(`
        SELECT id, tenant_id, used_at,
               revoked_at, expires_at
        FROM tenant_invitations
        WHERE id = $1
        FOR UPDATE
      `, [candidate.invitation_id]);

      if (invitations.length !== 1) return false;

      const invitation = invitations[0];

      if (
        invitation.tenant_id !== candidate.tenant_id ||
        invitation.used_at !== null ||
        invitation.revoked_at !== null ||
        new Date(invitation.expires_at).getTime() <= Date.now()
      ) {
        return false;
      }

      // 3. Lock current outbox claim.
      const jobs: Array<{
        id: string;
        tenant_id: string;
        invitation_id: string | null;
        delivery_type: string;
        status: string;
        attempts: number;
        authorized_at: Date | null;
        authorization_attempt: number | null;
      }> = await manager.query(`
        SELECT id, tenant_id, invitation_id,
               delivery_type, status, attempts,
               authorized_at, authorization_attempt
        FROM invitation_delivery_outbox
        WHERE id = $1
        FOR UPDATE
      `, [jobId]);

      if (jobs.length !== 1) return false;

      const job = jobs[0];

      if (
        job.tenant_id !== candidate.tenant_id ||
        job.invitation_id !== candidate.invitation_id ||
        job.delivery_type !== 'TENANT_INVITATION' ||
        job.status !== 'PROCESSING' ||
        Number(job.attempts) !== claimAttempt ||
        job.authorized_at !== null ||
        job.authorization_attempt !== null
      ) {
        return false;
      }

      // 4. Commit the authorization atomically.
      const authorized: unknown =
        await manager.query(`
          UPDATE invitation_delivery_outbox
          SET status = 'DELIVERY_AUTHORIZED',
              authorized_at = NOW(),
              authorization_attempt = $2,
              updated_at = NOW()
          WHERE id = $1
            AND status = 'PROCESSING'
            AND attempts = $2
            AND authorized_at IS NULL
            AND authorization_attempt IS NULL
          RETURNING id
        `, [jobId, claimAttempt]);

      return hasOneUpdatedRow(authorized);
    });
  }

  /**
   * Complete an explicitly authorized delivery.
   *
   * The claim and authorization attempts must match.
   * No external adapter call occurs here.
   */
  private async completeAuthorizedDelivery(
    jobId: string,
    claimAttempt: number,
  ): Promise<boolean> {
    if (
      typeof jobId !== 'string' ||
      jobId.length === 0 ||
      !Number.isSafeInteger(claimAttempt) ||
      claimAttempt <= 0
    ) {
      return false;
    }

    const completed: unknown =
      await this.dataSource.query(`
        UPDATE invitation_delivery_outbox
        SET status = 'SENT',
            sent_at = NOW(),
            updated_at = NOW()
        WHERE id = $1
          AND status = 'DELIVERY_AUTHORIZED'
          AND attempts = $2
          AND authorization_attempt = $2
          AND authorized_at IS NOT NULL
        RETURNING id
      `, [jobId, claimAttempt]);

    return hasOneUpdatedRow(completed);
  }

  private async transition(
    id: string,
    claimAttempt: number,
    status: 'SENT' | 'FAILED' | 'CANCELLED',
  ): Promise<void> {
    const delaySeconds = Math.min(
      3600, 30 * 2 ** Math.min(Math.max(claimAttempt - 1, 0), 7),
    );
    await this.dataSource.query(`
      UPDATE invitation_delivery_outbox
      SET status=$2,
          sent_at=CASE WHEN $2='SENT' THEN NOW() ELSE sent_at END,
          next_attempt_at=CASE WHEN $2='FAILED'
            THEN NOW() + ($3 * INTERVAL '1 second') ELSE next_attempt_at END,
          updated_at=NOW()
      WHERE id=$1 AND attempts=$4 AND status='PROCESSING'
    `, [id, status, delaySeconds, claimAttempt]);
  }
}
