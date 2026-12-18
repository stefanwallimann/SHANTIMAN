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
  async processOne(): Promise<'EMPTY' | 'SENT' | 'RETRY' | 'CANCELLED'> {
    const job = await this.dataSource.transaction(async (manager) => {
      const rows: Job[] = await manager.query(`
        SELECT o.id, o.invitation_id, o.delivery_type, o.recipient_email,
               o.ciphertext, o.iv, o.auth_tag, o.key_version, o.attempts,
               i.expires_at, i.used_at, i.revoked_at
        FROM invitation_delivery_outbox o
        LEFT JOIN tenant_invitations i ON i.id = o.invitation_id
        WHERE (
          (o.status IN ('PENDING', 'FAILED') AND o.next_attempt_at <= NOW())
          OR (o.status = 'PROCESSING' AND
              o.updated_at < NOW() - ($1 * INTERVAL '1 second'))
        ) AND o.attempts < $2
        ORDER BY o.created_at, o.id
        LIMIT 1 FOR UPDATE OF o SKIP LOCKED
      `, [this.claimTimeoutSeconds, this.maxAttempts]);
      if (rows.length === 0) return null;
      const row = rows[0];
      await manager.query(`
        UPDATE invitation_delivery_outbox
        SET status='PROCESSING', attempts=attempts+1, updated_at=NOW()
        WHERE id=$1 AND attempts=$2 AND status IN ('PENDING','FAILED','PROCESSING')
      `, [row.id, row.attempts]);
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
    try {
      const token = this.cryptoService.unseal({
        ciphertext: job.ciphertext, iv: job.iv,
        authTag: job.auth_tag, keyVersion: job.key_version,
      });
      await this.adapter.deliver({
        recipient: job.recipient_email,
        token,
        type: job.delivery_type,
        idempotencyKey: job.id,
      });
      await this.transition(job.id, job.attempts, 'SENT');
      return 'SENT';
    } catch {
      // Deliberately do not log or persist secrets or provider error strings.
      await this.transition(job.id, job.attempts, 'FAILED');
      return 'RETRY';
    }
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
