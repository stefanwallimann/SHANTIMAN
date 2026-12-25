import { describe, expect, it, vi } from 'vitest';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { TenantRegistrationService } from './tenant-registration.service.js';

const dto = () => ({
  token: 'x'.repeat(64), firstName: 'Ada', lastName: 'Beispiel',
  password: 'safe-password-example-12', passwordConfirmation: 'safe-password-example-12',
  studioEmail: 'studio@example.test', street: 'Musterstrasse 2',
  zipCode: '6460', city: 'Altdorf', country: 'CH', phone: '+41000000000',
});

function fixture(rows: unknown[] = [{ id: 'invite', tenant_id: 'tenant', role_id: 'owner-role', email: 'owner@example.test' }], collision = false) {
  const written: Array<{ entity: string; operation: string; args: unknown[] }> = [];
  const query = vi.fn().mockResolvedValue(rows);
  const findOne = vi.fn().mockResolvedValue(collision ? { id: 'exists' } : null);
  const repo = (entity: { name?: string }) => ({
    findOne,
    create: (object: unknown) => object,
    save: vi.fn(async (object: object) => { written.push({ entity: entity.name ?? '?', operation: 'save', args: [object] }); return { id: 'user-new', ...object }; }),
    update: vi.fn(async (...args: unknown[]) => { written.push({ entity: entity.name ?? '?', operation: 'update', args }); return { affected: 1 }; }),
  });
  const manager = { query, getRepository: vi.fn(repo) };
  const transaction = vi.fn(async (_level: string, fn: (m: typeof manager) => Promise<unknown>) => fn(manager));
  const dataSource = { transaction, query: vi.fn().mockResolvedValue([{ name: 'Teststudio' }]) };
  return { service: new TenantRegistrationService(dataSource as never), query, transaction, written, findOne };
}

describe('TenantRegistrationService Paket B', () => {
  it('validiert per SHA-256 ohne DB-Schreibzugriff', async () => {
    const f = fixture();
    await expect(f.service.validate({ token: 'a'.repeat(64) })).resolves.toEqual({ valid: true, studioName: 'Teststudio' });
    expect(f.transaction).not.toHaveBeenCalled();
  });
  it('schliesst alle Schreibschritte in einer Transaktion ab und aktiviert den Tenant nicht', async () => {
    const f = fixture();
    await expect(f.service.complete(dto())).resolves.toEqual({ status: 'WAITING_FOR_APPROVAL' });
    expect(f.transaction).toHaveBeenCalledOnce();
    expect(f.query.mock.calls[0][0]).toContain('FOR UPDATE OF i, t');
    expect(f.query.mock.calls[0][1][0]).toMatch(/^[0-9a-f]{64}$/);
    const tenant = f.written.find(row => row.entity === 'Tenant');
    expect(tenant?.args[1]).toMatchObject({ onboardingStatus: 'WAITING_FOR_APPROVAL', isActive: false });
    expect(f.written.map(x => x.entity)).toEqual(['User', 'TenantUser', 'TenantUserRole', 'Tenant', 'TenantInvitation']);
    expect(f.written[2].args[0]).toMatchObject({ ownerRank: 'PRIMARY' });
    expect(JSON.stringify(f.written)).not.toContain(dto().password);
  });
  it('verweigert verwendete, abgelaufene oder widerrufene Einladungen ohne Schreibzugriff', async () => {
    const f = fixture([]);
    await expect(f.service.complete(dto())).rejects.toBeInstanceOf(NotFoundException);
    expect(f.written).toHaveLength(0);
  });
  it('verweigert bereits existierende Benutzer statt sie still zu verknuepfen', async () => {
    const f = fixture(undefined, true);
    await expect(f.service.complete(dto())).rejects.toBeInstanceOf(ConflictException);
    expect(f.written).toHaveLength(0);
  });
  it('verweigert Passwortabweichungen vor jeder Transaktion', async () => {
    const f = fixture();
    await expect(f.service.complete({ ...dto(), passwordConfirmation: 'mismatch' })).rejects.toBeInstanceOf(BadRequestException);
    expect(f.transaction).not.toHaveBeenCalled();
  });
  it('laesst Fehler in der Transaktion nicht als Erfolg erscheinen', async () => {
    const f = fixture();
    f.transaction.mockRejectedValueOnce(new Error('simulated DB rollback'));
    await expect(f.service.complete(dto())).rejects.toThrow('simulated DB rollback');
  });
});
