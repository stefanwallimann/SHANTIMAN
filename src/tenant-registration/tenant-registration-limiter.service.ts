import { HttpException, HttpStatus, Injectable } from '@nestjs/common';

@Injectable()
export class TenantRegistrationLimiter {
  private readonly attempts = new Map<string, { count: number; reset: number }>();

  consume(ip: string): void {
    const now = Date.now();
    if (this.attempts.size > 20000) {
      for (const [key, item] of this.attempts) {
        if (item.reset <= now) this.attempts.delete(key);
      }
      if (this.attempts.size > 20000) {
        // Fail closed rather than discard all limits under memory pressure.
        throw new HttpException('Zu viele Anfragen', HttpStatus.TOO_MANY_REQUESTS);
      }
    }
    const key = ip.slice(0, 128) || 'unknown';
    const current = this.attempts.get(key);
    const next = !current || current.reset <= now
      ? { count: 1, reset: now + 60000 }
      : { count: current.count + 1, reset: current.reset };
    this.attempts.set(key, next);
    if (next.count > 10) throw new HttpException('Zu viele Anfragen', HttpStatus.TOO_MANY_REQUESTS);
  }
}
