import { describe, expect, it, vi } from 'vitest';
import { InvitationDeliveryWorker } from './invitation-delivery.worker.js';

type CompletionAccess = {
  completeAuthorizedDelivery(
    jobId: string,
    claimAttempt: number,
  ): Promise<boolean>;
};

function setup(options: {
  status?: string;
  attempts?: number;
  authorizationAttempt?: number | null;
  authorizedAt?: Date | null;
  fail?: boolean;
} = {}) {
  const state = {
    status: options.status ?? 'DELIVERY_AUTHORIZED',
    attempts: options.attempts ?? 1,
    authorizationAttempt:
      options.authorizationAttempt === undefined
        ? 1
        : options.authorizationAttempt,
    authorizedAt:
      options.authorizedAt === undefined
        ? new Date()
        : options.authorizedAt,
  };

  const query = vi.fn(async (
    sql: string,
    params: unknown[] = [],
  ): Promise<Array<{ id: string }>> => {
    if (options.fail) {
      throw new Error('synthetic database failure');
    }

    if (!sql.includes('UPDATE invitation_delivery_outbox')) {
      return [];
    }

    const [jobId, claimAttempt] = params;

    if (
      jobId !== 'job-b4' ||
      state.status !== 'DELIVERY_AUTHORIZED' ||
      state.attempts !== claimAttempt ||
      state.authorizationAttempt !== claimAttempt ||
      state.authorizedAt === null
    ) {
      return [[], 0];
    }

    state.status = 'SENT';

    return [[{ id: 'job-b4' }], 1];
  });

  const ds = { query };

  const crypto = {
    unseal: vi.fn(),
  };

  const adapter = {
    deliver: vi.fn(),
  };

  const worker = new InvitationDeliveryWorker(
    ds as any,
    crypto as any,
    adapter as any,
  ) as unknown as CompletionAccess;

  return { worker, query, state, crypto, adapter };
}

describe('B4-A.2 Authorized Delivery Completion', () => {
  it('B4-01 completes an authorized claim', async () => {
    const x = setup();

    await expect(
      x.worker.completeAuthorizedDelivery('job-b4', 1),
    ).resolves.toBe(true);

    expect(x.state.status).toBe('SENT');
    expect(x.query).toHaveBeenCalledOnce();

    const [sql, params] = x.query.mock.calls[0];

    expect(sql).toContain("status = 'SENT'");
    expect(sql).toContain("status = 'DELIVERY_AUTHORIZED'");
    expect(sql).toContain('attempts = $2');
    expect(sql).toContain('authorization_attempt = $2');
    expect(sql).toContain('authorized_at IS NOT NULL');
    expect(sql).toContain('RETURNING id');
    expect(params).toEqual(['job-b4', 1]);

    expect(x.adapter.deliver).not.toHaveBeenCalled();
    expect(x.crypto.unseal).not.toHaveBeenCalled();
  });

  it('B4-02 rejects a stale claim', async () => {
    const x = setup({ attempts: 2 });

    expect(
      await x.worker.completeAuthorizedDelivery('job-b4', 1),
    ).toBe(false);

    expect(x.state.status).toBe('DELIVERY_AUTHORIZED');
  });

  it('B4-03 rejects PROCESSING status', async () => {
    const x = setup({ status: 'PROCESSING' });

    expect(
      await x.worker.completeAuthorizedDelivery('job-b4', 1),
    ).toBe(false);

    expect(x.state.status).toBe('PROCESSING');
  });

  it('B4-04 rejects an already SENT job', async () => {
    const x = setup({ status: 'SENT' });

    expect(
      await x.worker.completeAuthorizedDelivery('job-b4', 1),
    ).toBe(false);

    expect(x.state.status).toBe('SENT');
  });

  it('B4-05 rejects missing or mismatched authorization metadata', async () => {
    for (const options of [
      { authorizedAt: null },
      { authorizationAttempt: null },
      { authorizationAttempt: 2 },
    ]) {
      const x = setup(options);

      expect(
        await x.worker.completeAuthorizedDelivery('job-b4', 1),
      ).toBe(false);

      expect(x.state.status).toBe('DELIVERY_AUTHORIZED');
    }
  });

  it('B4-06 propagates database failure without adapter access', async () => {
    const x = setup({ fail: true });

    await expect(
      x.worker.completeAuthorizedDelivery('job-b4', 1),
    ).rejects.toThrow('synthetic database failure');

    expect(x.adapter.deliver).not.toHaveBeenCalled();
    expect(x.crypto.unseal).not.toHaveBeenCalled();
  });

  it('B4-07 rejects invalid claim attempts before database access', async () => {
    const x = setup();

    for (const attempt of [0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
      expect(
        await x.worker.completeAuthorizedDelivery('job-b4', attempt),
      ).toBe(false);
    }

    expect(
      await x.worker.completeAuthorizedDelivery('', 1),
    ).toBe(false);

    expect(x.query).not.toHaveBeenCalled();
  });
});
