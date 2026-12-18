import { describe, expect, it } from 'vitest';
import { TenantRegistrationLimiter } from './tenant-registration-limiter.service.js';

describe('TenantRegistrationLimiter', () => {
  it('rejects request 11 for the same address', () => {
    const limiter = new TenantRegistrationLimiter();
    for (let i = 0; i < 10; i++) expect(() => limiter.consume('127.0.0.11')).not.toThrow();
    expect(() => limiter.consume('127.0.0.11')).toThrow();
  });
  it('counts different addresses separately', () => {
    const limiter = new TenantRegistrationLimiter();
    for (let i = 0; i < 10; i++) limiter.consume('127.0.0.11');
    expect(() => limiter.consume('127.0.0.12')).not.toThrow();
  });
});
