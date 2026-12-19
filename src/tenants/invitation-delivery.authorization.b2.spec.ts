import { describe, expect, it, vi } from 'vitest';
import { InvitationDeliveryWorker } from './invitation-delivery.worker.js';

type AuthorizationAccess = {
  authorizeDelivery(
    jobId: string,
    claimAttempt: number,
  ): Promise<boolean>;
};

function setup(options: {
  revoked?: boolean;
  stale?: boolean;
  authorized?: boolean;
  missingInvitation?: boolean;
  fail?: boolean;
} = {}) {
  const calls: string[] = [];

  const manager = {
    query: vi.fn(async (sql: string) => {
      calls.push(sql);

      if (options.fail && sql.includes('UPDATE invitation_delivery_outbox')) {
        throw new Error('synthetic database failure');
      }

      if (sql.includes('SELECT tenant_id, invitation_id')) {
        return [{
          tenant_id: 'tenant-b2',
          invitation_id: 'inv-b2',
        }];
      }

      if (sql.includes('FROM tenants')) {
        return [{ id: 'tenant-b2' }];
      }

      if (sql.includes('FROM tenant_invitations')) {
        if (options.missingInvitation) return [];

        return [{
          id: 'inv-b2',
          tenant_id: 'tenant-b2',
          used_at: null,
          revoked_at: options.revoked ? new Date() : null,
          expires_at: new Date(Date.now() + 3600000),
        }];
      }

      if (
        sql.includes('FROM invitation_delivery_outbox') &&
        sql.includes('FOR UPDATE')
      ) {
        return [{
          id: 'job-b2',
          tenant_id: 'tenant-b2',
          invitation_id: 'inv-b2',
          delivery_type: 'TENANT_INVITATION',
          status: options.authorized
            ? 'DELIVERY_AUTHORIZED'
            : 'PROCESSING',
          attempts: options.stale ? 2 : 1,
          authorized_at: options.authorized ? new Date() : null,
          authorization_attempt: options.authorized ? 1 : null,
        }];
      }

      if (sql.includes('UPDATE invitation_delivery_outbox')) {
        return [[{ id: 'job-b2' }], 1];
      }

      return [];
    }),
  };

  const ds = {
    transaction: vi.fn(async (fn: any) => fn(manager)),
  };

  const adapter = {
    deliver: vi.fn(),
  };

  const crypto = {
    unseal: vi.fn(),
  };

  const worker = new InvitationDeliveryWorker(
    ds as any,
    crypto as any,
    adapter as any,
  ) as unknown as AuthorizationAccess;

  return {
    worker,
    ds,
    manager,
    calls,
    adapter,
    crypto,
  };
}

describe('B.2.2-B2-C Atomic Delivery Authorization', () => {

  it('C01 authorizes a valid claim', async () => {
    const x = setup();

    expect(
      await x.worker.authorizeDelivery('job-b2', 1),
    ).toBe(true);

    expect(x.ds.transaction).toHaveBeenCalledOnce();

    const sql = x.calls.join('\n');

    expect(sql).toContain('DELIVERY_AUTHORIZED');
    expect(sql).toContain('authorization_attempt');
    expect(sql).toContain('FOR UPDATE');

    expect(x.adapter.deliver).not.toHaveBeenCalled();
    expect(x.crypto.unseal).not.toHaveBeenCalled();
  });

  it('C02 rejects stale claim', async () => {
    const x = setup({ stale: true });

    expect(
      await x.worker.authorizeDelivery('job-b2', 1),
    ).toBe(false);

    expect(
      x.calls.some(sql =>
        sql.includes('UPDATE invitation_delivery_outbox')
      ),
    ).toBe(false);
  });

  it('C03 rejects revoked invitation', async () => {
    const x = setup({ revoked: true });

    expect(
      await x.worker.authorizeDelivery('job-b2', 1),
    ).toBe(false);

    expect(x.adapter.deliver).not.toHaveBeenCalled();
  });

  it('C04 rejects already authorized job', async () => {
    const x = setup({ authorized: true });

    expect(
      await x.worker.authorizeDelivery('job-b2', 1),
    ).toBe(false);
  });

  it('C05 rejects missing invitation', async () => {
    const x = setup({ missingInvitation: true });

    expect(
      await x.worker.authorizeDelivery('job-b2', 1),
    ).toBe(false);
  });

  it('C06 rejects invalid claim attempt', async () => {
    const x = setup();

    expect(
      await x.worker.authorizeDelivery('job-b2', 0),
    ).toBe(false);

    expect(x.ds.transaction).not.toHaveBeenCalled();
  });

  it('C07 propagates database failure', async () => {
    const x = setup({ fail: true });

    await expect(
      x.worker.authorizeDelivery('job-b2', 1),
    ).rejects.toThrow('synthetic database failure');

    expect(x.adapter.deliver).not.toHaveBeenCalled();
  });


  it('D01 verifies lock order', async () => {
    const x = setup();

    expect(
      await x.worker.authorizeDelivery('job-b2', 1),
    ).toBe(true);

    const locks = x.calls.filter(sql =>
      sql.includes('FOR UPDATE')
    );

    expect(locks).toHaveLength(3);

    expect(locks[0]).toContain('FROM tenants');
    expect(locks[1]).toContain('FROM tenant_invitations');
    expect(locks[2]).toContain(
      'FROM invitation_delivery_outbox'
    );

    expect(x.adapter.deliver).not.toHaveBeenCalled();
  });

  it('D02 rejects unsuccessful authorization UPDATE', async () => {
    const x = setup();

    const original = x.manager.query.getMockImplementation()!;

    x.manager.query.mockImplementation(
      async (sql: string) => {
        if (sql.includes('UPDATE invitation_delivery_outbox')) {
          return [];
        }
        return original(sql);
      },
    );

    expect(
      await x.worker.authorizeDelivery('job-b2', 1),
    ).toBe(false);

    expect(x.adapter.deliver).not.toHaveBeenCalled();
    expect(x.crypto.unseal).not.toHaveBeenCalled();
  });

  it('D03 fences a stale claim before authorization', async () => {
    const x = setup({ stale: true });

    expect(
      await x.worker.authorizeDelivery('job-b2', 1),
    ).toBe(false);

    const updates = x.calls.filter(sql =>
      sql.includes('UPDATE invitation_delivery_outbox')
    );

    expect(updates).toHaveLength(0);
    expect(x.adapter.deliver).not.toHaveBeenCalled();
  });

  it('D04 rejects mismatched tenant ownership', async () => {
    const x = setup();

    const original = x.manager.query.getMockImplementation()!;

    x.manager.query.mockImplementation(
      async (sql: string) => {
        if (sql.includes('FROM tenant_invitations')) {
          return [{
            id: 'inv-b2',
            tenant_id: 'different-tenant',
            used_at: null,
            revoked_at: null,
            expires_at: new Date(Date.now() + 3600000),
          }];
        }
        return original(sql);
      },
    );

    expect(
      await x.worker.authorizeDelivery('job-b2', 1),
    ).toBe(false);

    expect(x.adapter.deliver).not.toHaveBeenCalled();
  });

});
