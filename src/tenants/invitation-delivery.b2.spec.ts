import { describe, expect, it, vi } from 'vitest';
import { InvitationDeliveryWorker } from './invitation-delivery.worker.js';

function setup(revoked = false) {
  const deliver = vi.fn().mockResolvedValue(undefined);
  const unseal = vi.fn().mockReturnValue('synthetic-token');

  const job = {
    id: 'job-b2',
    invitation_id: 'inv-b2',
    delivery_type: 'TENANT_INVITATION',
    recipient_email: 'b2@example.invalid',
    ciphertext: 'synthetic',
    iv: 'synthetic',
    auth_tag: 'synthetic',
    key_version: 'test',
    attempts: 0,
    expires_at: new Date(Date.now() + 60000),
    used_at: null,
    revoked_at: revoked ? new Date() : null,
  };

  const manager = {
    query: vi.fn()
      .mockResolvedValueOnce([job])
      .mockResolvedValueOnce([{ id: 'job-b2' }]),
  };

  const ds = {
    transaction: vi.fn(async (fn: any) => fn(manager)),
    query: vi.fn(async (sql: string) => {
      if (sql.includes('AS allowed')) {
        return [{ allowed: true }];
      }
      return [];
    }),
  };

  const worker = new InvitationDeliveryWorker(
    ds as any,
    { unseal } as any,
    { deliver },
  );

  return { worker, ds, deliver, unseal };
}

describe('B.2 Worker Security', () => {

  it('B2-01 cancels revoked invitation', async () => {
    const x = setup(true);

    expect(await x.worker.processOne()).toBe('CANCELLED');
    expect(x.deliver).not.toHaveBeenCalled();
    expect(x.unseal).not.toHaveBeenCalled();
  });


  it('B2-02 blocks revocation committed after claim', async () => {
    const x = setup();

    let releaseClaim!: () => void;

    const claimBarrier = new Promise<void>((resolve) => {
      releaseClaim = resolve;
    });

    let claimReached!: () => void;

    const claimed = new Promise<void>((resolve) => {
      claimReached = resolve;
    });

    let revoked = false;

    // The first A1 revalidation occurs after the claim.
    // B.2.2-B must close the remaining race window.
    x.ds.query.mockImplementation(
      async (sql: string) => {
        if (sql.includes('AS allowed')) {
          return [{ allowed: !revoked }];
        }
        return [];
      },
    );

    x.ds.transaction.mockImplementationOnce(
      async (fn: any) => {
        const manager = {
          query: vi.fn()
            .mockResolvedValueOnce([{
              id: 'job-b2',
              invitation_id: 'inv-b2',
              delivery_type: 'TENANT_INVITATION',
              recipient_email: 'b2@example.invalid',
              ciphertext: 'synthetic',
              iv: 'synthetic',
              auth_tag: 'synthetic',
              key_version: 'test',
              attempts: 0,
              expires_at: new Date(Date.now() + 60000),
              used_at: null,
              revoked_at: null,
            }])
            .mockResolvedValueOnce([{ id: 'job-b2' }]),
        };

        const result = await fn(manager);

        claimReached();
        await claimBarrier;

        return result;
      },
    );

    const processing = x.worker.processOne();

    await claimed;

    // Simulated independent transaction:
    // invitation revocation commits after claim.
    revoked = true;

    releaseClaim();

    const result = await processing;

    expect(revoked).toBe(true);

    // Security requirement:
    // revoked invitation must not reach adapter.
    expect(x.deliver).not.toHaveBeenCalled();
    expect(result).toBe('CANCELLED');
  });

  it('B2-03 uses claim attempt for transition', async () => {
    const x = setup(true);

    await x.worker.processOne();

    const calls = x.ds.query.mock.calls;
    expect(calls.length).toBeGreaterThan(0);

    const sql = calls[0][0] as string;
    expect(sql).toContain('attempts=$4');
    expect(sql).toContain("status='PROCESSING'");
  });

  it('B2-04 retries adapter failure', async () => {
    const x = setup();

    x.deliver.mockRejectedValueOnce(
      new Error('synthetic adapter failure'),
    );

    expect(await x.worker.processOne()).toBe('REVIEW_REQUIRED');
    expect(x.ds.query.mock.calls.some((call: any[]) =>
      String(call[0]).includes("status='FAILED'")
    )).toBe(false);

    expect(x.ds.query).toHaveBeenCalled();
  });


  it('B2-05 rejects unsuccessful claim update', async () => {
    const x = setup();

    x.ds.transaction.mockImplementationOnce(async (fn: any) =>
      fn({
        query: vi.fn()
          .mockResolvedValueOnce([{
            id: 'job-b2',
            attempts: 0,
          }])
          .mockResolvedValueOnce([]),
      }),
    );

    expect(await x.worker.processOne()).toBe('EMPTY');
    expect(x.unseal).not.toHaveBeenCalled();
    expect(x.deliver).not.toHaveBeenCalled();
  });

  it('B2-06 blocks denied revalidation', async () => {
    const x = setup();

    x.ds.query.mockImplementation(async (sql: string) => {
      if (sql.includes('AS allowed')) {
        return [{ allowed: false }];
      }
      return [];
    });

    expect(await x.worker.processOne()).toBe('CANCELLED');
    expect(x.unseal).not.toHaveBeenCalled();
    expect(x.deliver).not.toHaveBeenCalled();
  });

  it('B2-07 excludes previously authorized jobs', async () => {
    const x = setup();

    let claimSql = '';

    x.ds.transaction.mockImplementationOnce(async (fn: any) =>
      fn({
        query: vi.fn(async (sql: string) => {
          if (sql.includes('SELECT o.id')) {
            claimSql = sql;
            return [];
          }
          return [];
        }),
      }),
    );

    expect(await x.worker.processOne()).toBe('EMPTY');

    expect(claimSql).toContain(
      "o.status = 'FAILED'"
    );
    expect(claimSql).toContain(
      'o.authorized_at IS NULL'
    );
    expect(claimSql).toContain(
      'o.authorization_attempt IS NULL'
    );
    expect(claimSql).not.toContain(
      "o.status = 'DELIVERY_AUTHORIZED'"
    );

    expect(x.unseal).not.toHaveBeenCalled();
    expect(x.deliver).not.toHaveBeenCalled();
  });

});
