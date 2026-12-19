import { describe, expect, it, vi } from 'vitest';
import { validate } from 'class-validator';
import { UpdateTenantDto } from './dto/update-tenant.dto';
import { TenantsService } from './tenants.service';

const validatePayload = async (payload: Record<string, unknown>) => {
  const dto = Object.assign(new UpdateTenantDto(), payload);
  return validate(dto);
};

function fixture() {
  const tenant: Record<string, unknown> = {
    id: 'synthetic', name: 'Existing studio', onboardingStatus: 'INVITED',
    isActive: false, description: null, activeParticipantsCount: null,
    activeTrainersCount: null, healthInsuranceRecognized: null,
    healthInsuranceDetails: null, googleMapsUrl: null,
  };
  const repo = { findOne: vi.fn().mockResolvedValue(tenant), save: vi.fn(async x => x) };
  const service = Object.create(TenantsService.prototype) as TenantsService;
  (service as any).tenantsRepository = repo;
  return { service, tenant, repo };
}

describe('D.4 Studio profile DTO', () => {
  it.each([0, 1, 1000])('accepts description length %i', async n => {
    expect(await validatePayload({ description: 'x'.repeat(n) })).toHaveLength(0);
  });
  it('rejects description >1000', async () => {
    expect((await validatePayload({ description: 'x'.repeat(1001) })).length).toBeGreaterThan(0);
  });
  it.each(['activeParticipantsCount', 'activeTrainersCount'])('%s accepts null and zero, rejects negatives, decimals and strings', async key => {
    for (const value of [null, 0, 5]) expect(await validatePayload({ [key]: value })).toHaveLength(0);
    for (const value of [-1, 1.5, '5']) expect((await validatePayload({ [key]: value })).length).toBeGreaterThan(0);
  });
  it('validates boolean and optional insurance details', async () => {
    for (const value of [null, true, false]) expect(await validatePayload({ healthInsuranceRecognized: value })).toHaveLength(0);
    expect((await validatePayload({ healthInsuranceRecognized: 'true' })).length).toBeGreaterThan(0);
    expect((await validatePayload({ healthInsuranceDetails: 'x'.repeat(1001) })).length).toBeGreaterThan(0);
  });
  it('rejects overlong maps URL', async () => {
    expect((await validatePayload({ googleMapsUrl: 'x'.repeat(2049) })).length).toBeGreaterThan(0);
  });
});

describe('D.4 Tenant service PATCH', () => {
  it('changes only supplied profile field, not status or identity', async () => {
    const { service, tenant, repo } = fixture();
    await service.update('synthetic', { activeParticipantsCount: 0 });
    expect(repo.save).toHaveBeenCalledOnce();
    expect(tenant).toMatchObject({ name: 'Existing studio', onboardingStatus: 'INVITED', isActive: false, activeParticipantsCount: 0 });
  });
  it('clears optional value using null', async () => {
    const { service, tenant } = fixture();
    tenant.description = 'old';
    await service.update('synthetic', { description: null });
    expect(tenant.description).toBeNull();
  });
  it('requires details for insurance recognition', async () => {
    const { service, repo } = fixture();
    await expect(service.update('synthetic', { healthInsuranceRecognized: true })).rejects.toThrow();
    expect(repo.save).not.toHaveBeenCalled();
  });
  it('accepts recognition with details and clears them when set false', async () => {
    const { service, tenant } = fixture();
    await service.update('synthetic', { healthInsuranceRecognized: true, healthInsuranceDetails: 'Kasse A' });
    expect(tenant.healthInsuranceDetails).toBe('Kasse A');
    await service.update('synthetic', { healthInsuranceRecognized: false });
    expect(tenant.healthInsuranceDetails).toBeNull();
  });
  it('rejects details without recognition', async () => {
    const { service, repo } = fixture();
    await expect(service.update('synthetic', { healthInsuranceDetails: 'Kasse A' })).rejects.toThrow();
    expect(repo.save).not.toHaveBeenCalled();
  });
  it.each(['http://maps.google.com/a', 'https://maps.google.com.evil.test/a', 'https://evil.test/?q=google.com', 'https://user:pass@maps.google.com/a'])('rejects unsafe maps URL %s', async url => {
    const { service, repo } = fixture();
    await expect(service.update('synthetic', { googleMapsUrl: url })).rejects.toThrow();
    expect(repo.save).not.toHaveBeenCalled();
  });
  it.each(['https://maps.google.com/?q=Uri', 'https://maps.app.goo.gl/abc'])('accepts allowed maps URL %s', async url => {
    const { service, tenant } = fixture();
    await service.update('synthetic', { googleMapsUrl: url });
    expect(tenant.googleMapsUrl).toBe(url);
  });
});
