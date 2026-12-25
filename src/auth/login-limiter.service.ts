import { HttpException, HttpStatus, Injectable } from '@nestjs/common';

const MAX_ATTEMPTS = 5;
const LOCK_MS = 15 * 60 * 1000;
const MAX_ENTRIES = 20_000;

/**
 * Locks an email address for 15 minutes after 5 failed logins. Counts unknown
 * addresses too, so a lock does not reveal whether an account exists.
 *
 * Kept in memory: a restart clears the locks, and several backend instances
 * would each count on their own.
 */
@Injectable()
export class LoginLimiter {
  private readonly attempts = new Map<string, { count: number; until: number }>();

  /**
   * Call before the password check: counting first keeps parallel requests
   * from testing more passwords than allowed.
   */
  consume(email: string): void {
    const key = this.key(email);
    const now = Date.now();
    let current = this.attempts.get(key);
    if (current && current.until <= now) current = undefined;

    if (current && current.count >= MAX_ATTEMPTS) this.reject(current.until, now);

    // Re-insert to keep the map ordered by the latest attempt.
    this.attempts.delete(key);
    this.evict(now);
    this.attempts.set(key, {
      count: (current?.count ?? 0) + 1,
      until: now + LOCK_MS,
    });
  }

  /** Call after a wrong password. Reports the lock with the last attempt. */
  fail(email: string): void {
    const current = this.attempts.get(this.key(email));
    if (current && current.count >= MAX_ATTEMPTS) {
      this.reject(current.until, Date.now());
    }
  }

  clear(email: string): void {
    this.attempts.delete(this.key(email));
  }

  private key(email: string): string {
    return email.trim().toLowerCase().slice(0, 320);
  }

  private evict(now: number): void {
    for (const [key, { until }] of this.attempts) {
      if (until > now && this.attempts.size < MAX_ENTRIES) return;
      this.attempts.delete(key);
    }
  }

  private reject(until: number, now: number): never {
    throw new HttpException(
      {
        statusCode: HttpStatus.TOO_MANY_REQUESTS,
        message: 'Too many login attempts',
        retryAfterSeconds: Math.ceil((until - now) / 1000),
      },
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}
