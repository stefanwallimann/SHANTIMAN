import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as bcrypt from 'bcrypt';

import { AuthService } from './auth.service.js';
import { LoginLimiter } from './login-limiter.service.js';

const email = 'anna@example.invalid';
const locked = 'Too many login attempts';

function wrongLogin(limiter: LoginLimiter, address = email) {
  limiter.consume(address);
  limiter.fail(address);
}

describe('LoginLimiter', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('locks with the fifth failure for 15 minutes', () => {
    const limiter = new LoginLimiter();
    for (let i = 0; i < 4; i++) wrongLogin(limiter);
    expect(() => wrongLogin(limiter)).toThrow(locked);

    vi.advanceTimersByTime(15 * 60 * 1000 - 1);
    expect(() => limiter.consume(email)).toThrow(locked);
    vi.advanceTimersByTime(1);
    expect(() => limiter.consume(email)).not.toThrow();
  });

  it('reports the remaining time', () => {
    const limiter = new LoginLimiter();
    for (let i = 0; i < 5; i++) limiter.consume(email);
    vi.advanceTimersByTime(60_000);
    try {
      limiter.consume(email);
      expect.unreachable();
    } catch (error: any) {
      expect(error.getStatus()).toBe(429);
      expect(error.getResponse().retryAfterSeconds).toBe(14 * 60);
    }
  });

  it('counts per address, ignoring case', () => {
    const limiter = new LoginLimiter();
    for (let i = 0; i < 5; i++) limiter.consume(email.toUpperCase());
    expect(() => limiter.consume(email)).toThrow(locked);
    expect(() => limiter.consume('ben@example.invalid')).not.toThrow();
  });

  it('starts over after a successful login', () => {
    const limiter = new LoginLimiter();
    for (let i = 0; i < 4; i++) wrongLogin(limiter);
    limiter.clear(email);
    for (let i = 0; i < 4; i++) wrongLogin(limiter);
  });

  it('drops the oldest entries instead of growing without limit', () => {
    const limiter = new LoginLimiter();
    for (let i = 0; i < 20_005; i++) limiter.consume(`u${i}@example.invalid`);
    expect((limiter as any).attempts.size).toBe(20_000);
    expect((limiter as any).attempts.has('u20004@example.invalid')).toBe(true);
  });
});

describe('Login with limiter', () => {
  async function setup(known = true) {
    const passwordHash = await bcrypt.hash('right', 4);
    const users = { findByEmail: vi.fn().mockResolvedValue(known
      ? { id: 'u', email, passwordHash, isActive: false, roles: [] }
      : null) };
    return new AuthService(
      users as any, {} as any, {} as any, {} as any, {} as any,
      new LoginLimiter(),
    );
  }

  it.each([true, false])(
    'behaves the same for known (%s) and unknown addresses', async known => {
      const service = await setup(known);
      for (let i = 0; i < 4; i++) {
        expect(await service.login(email, 'wrong'))
          .toEqual({ success: false, message: 'Invalid credentials' });
      }
      await expect(service.login(email, 'wrong')).rejects.toThrow(locked);
      await expect(service.login(email, 'right')).rejects.toThrow(locked);
    },
  );

  it('checks at most five passwords of parallel requests', async () => {
    const service = await setup();
    const results = await Promise.allSettled(
      Array.from({ length: 20 }, () => service.login(email, 'right')),
    );
    const messages = results.map(result =>
      result.status === 'rejected' ? result.reason.message : 'ok');
    expect(messages.filter(message => message === 'User inactive')).toHaveLength(5);
    expect(messages.filter(message => message === locked)).toHaveLength(15);
  });

  it('does not lock an inactive account after correct passwords', async () => {
    const service = await setup();
    for (let i = 0; i < 6; i++) {
      await expect(service.login(email, 'right')).rejects.toThrow('User inactive');
    }
  });
});
