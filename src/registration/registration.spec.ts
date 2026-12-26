import { ConflictException, ValidationPipe } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { TenantRegistrationLimiter } from '../tenant-registration/tenant-registration-limiter.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { RegistrationController } from './registration.controller.js';
import { RegistrationService } from './registration.service.js';

const dto = {
  email: 'anna@example.invalid',
  firstName: 'Anna',
  lastName: 'Muster',
  password: 'twelve-chars-long',
  phone: '041 000 00 00',
  street: 'Weg 1',
  zipCode: '6460',
  city: 'Altdorf',
};

describe('registration', () => {
  let users: { findByEmail: ReturnType<typeof vi.fn>; create: ReturnType<typeof vi.fn> };
  let audit: { log: ReturnType<typeof vi.fn> };
  let service: RegistrationService;

  beforeEach(() => {
    users = {
      findByEmail: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue({ id: 'user-1' }),
    };
    audit = { log: vi.fn() };
    service = new RegistrationService(users as any, audit as any);
  });

  it('creates an account and returns no internal data', async () => {
    await expect(service.register(dto)).resolves.toEqual({ success: true });
    expect(users.create).toHaveBeenCalledWith(dto);
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'USER_REGISTERED', userId: 'user-1' }),
    );
    expect(JSON.stringify(audit.log.mock.calls)).not.toContain(dto.email);
  });

  it('rejects an existing address', async () => {
    users.findByEmail.mockResolvedValue({ id: 'user-0' });
    await expect(service.register(dto)).rejects.toThrow(ConflictException);
    expect(users.create).not.toHaveBeenCalled();
  });

  it('reports a simultaneous registration as an existing address', async () => {
    users.create.mockRejectedValue(new QueryFailedError(
      'INSERT', [], Object.assign(new Error('duplicate'), { code: '23505' }),
    ));
    await expect(service.register(dto)).rejects.toThrow(ConflictException);
    expect(audit.log).not.toHaveBeenCalled();
  });

  it('passes on other errors', async () => {
    users.create.mockRejectedValue(new Error('offline'));
    await expect(service.register(dto)).rejects.toThrow('offline');
  });

  it('limits attempts per address of the caller', () => {
    const controller = new RegistrationController(
      { register: vi.fn() } as any, new TenantRegistrationLimiter(),
    );
    const call = (ip: string) => controller.register(dto, { ip } as any);
    for (let i = 0; i < 10; i++) void call('192.0.2.1');
    expect(() => call('192.0.2.1')).toThrow('Zu viele Anfragen');
    expect(() => call('192.0.2.2')).not.toThrow();
  });

  describe('input', () => {
    const pipe = new ValidationPipe({
      whitelist: true, transform: true, forbidNonWhitelisted: true,
    });
    const validate = (value: object) =>
      pipe.transform(value, { type: 'body', metatype: RegisterDto });

    it('trims names and address but not the password', async () => {
      await expect(validate({
        ...dto,
        email: ' anna@example.invalid ',
        firstName: ' Anna ',
        lastName: ' Muster ',
        password: ' twelve-chars-long ',
      })).resolves.toMatchObject({ ...dto, password: ' twelve-chars-long ' });
    });

    it.each([
      ['a blank name', { firstName: '   ' }],
      ['an invalid address', { email: 'anna' }],
      ['a short password', { password: 'eleven-char' }],
      ['a missing address', { street: undefined }],
      ['an invalid phone number', { phone: 'abc' }],
      ['an invalid AHV number', { ahvNumber: '756.9217.0769.84' }],
      ['internal remarks', { remarks: 'x' }],
      ['a studio', { tenantId: 'tenant-1' }],
      ['a role', { roles: ['SUPER_ADMIN'] }],
      ['a confirmed address', { emailVerified: true }],
    ])('rejects %s', async (_name, change) => {
      await expect(validate({ ...dto, ...change })).rejects.toThrow();
    });
  });
});
