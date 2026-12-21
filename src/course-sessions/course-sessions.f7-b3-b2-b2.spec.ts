import { describe, expect, it, vi } from 'vitest';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { CourseSessionsService } from './course-sessions.service.js';

const tenantId = '11111111-1111-4111-8111-111111111111';
const courseId = '22222222-2222-4222-8222-222222222222';
const staffId = '33333333-3333-4333-8333-333333333333';
const locationId = '44444444-4444-4444-8444-444444444444';
const creatorId = '55555555-5555-4555-8555-555555555555';

function fixture(options: {
  course?: boolean;
  staff?: boolean;
  location?: boolean;
  creator?: string | null;
} = {}) {
  const course = options.course === false ? null : {
    id: courseId, tenantId, createdByUserId: options.creator === undefined ? creatorId : options.creator,
  };
  const staff = options.staff === false ? null : { id: staffId, tenantId, isActive: true };
  const location = options.location === false ? null : { id: locationId, tenantId, isActive: true };
  const sessionsRepository = { create: vi.fn((value: unknown) => value), save: vi.fn(async (value: unknown) => value) };
  const coursesRepository = { findOne: vi.fn(async () => course) };
  const staffRepository = { findOne: vi.fn(async () => staff) };
  const locationsRepository = { findOne: vi.fn(async () => location) };
  const service = new CourseSessionsService(
    sessionsRepository as any,
    coursesRepository as any,
    staffRepository as any,
    locationsRepository as any,
  );
  const dto = {
    courseId, staffId, locationId,
    startAt: '2026-12-22T09:00:00', endAt: '2026-12-22T10:00:00',
    maxParticipants: 12, notes: 'Test',
  };
  return { service, dto, sessionsRepository, coursesRepository, staffRepository, locationsRepository };
}

describe('F7-B3-B2-B2 session creation security', () => {
  it('creates a session with server tenant and validated resources', async () => {
    const f = fixture();
    const result = await f.service.create(f.dto, tenantId);
    expect(result).toMatchObject({ tenantId, courseId, staffId, locationId, createdByUserId: creatorId });
    expect(f.coursesRepository.findOne).toHaveBeenCalledWith({ where: { id: courseId, tenantId } });
    expect(f.staffRepository.findOne).toHaveBeenCalledWith({ where: { id: staffId, tenantId, isActive: true } });
    expect(f.locationsRepository.findOne).toHaveBeenCalledWith({ where: { id: locationId, tenantId, isActive: true } });
    expect(f.sessionsRepository.save).toHaveBeenCalledTimes(1);
  });

  it('rejects an unavailable or foreign-tenant course', async () => {
    const f = fixture({ course: false });
    await expect(f.service.create(f.dto, tenantId)).rejects.toBeInstanceOf(NotFoundException);
    expect(f.sessionsRepository.save).not.toHaveBeenCalled();
  });

  it('rejects an unavailable or foreign-tenant staff record', async () => {
    const f = fixture({ staff: false });
    await expect(f.service.create(f.dto, tenantId)).rejects.toBeInstanceOf(BadRequestException);
    expect(f.sessionsRepository.save).not.toHaveBeenCalled();
  });

  it('rejects an unavailable or foreign-tenant location', async () => {
    const f = fixture({ location: false });
    await expect(f.service.create(f.dto, tenantId)).rejects.toBeInstanceOf(BadRequestException);
    expect(f.sessionsRepository.save).not.toHaveBeenCalled();
  });

  it('rejects inactive staff', async () => {
    const f = fixture();
    f.staffRepository.findOne.mockResolvedValueOnce(null);
    await expect(f.service.create(f.dto, tenantId)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects inactive location', async () => {
    const f = fixture();
    f.locationsRepository.findOne.mockResolvedValueOnce(null);
    await expect(f.service.create(f.dto, tenantId)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('inherits creator from the course and ignores a forged client creator', async () => {
    const f = fixture();
    const forged = { ...f.dto, createdByUserId: '66666666-6666-4666-8666-666666666666', tenantId: 'foreign' };
    const result = await f.service.create(forged, tenantId);
    expect(result).toMatchObject({ createdByUserId: creatorId, tenantId });
    expect(result.createdByUserId).not.toBe(forged.createdByUserId);
  });

  it('preserves legacy null creator', async () => {
    const f = fixture({ creator: null });
    const result = await f.service.create(f.dto, tenantId);
    expect(result.createdByUserId).toBeNull();
  });

  it('rejects an end time not later than the start time', async () => {
    const f = fixture();
    await expect(f.service.create({ ...f.dto, endAt: f.dto.startAt }, tenantId))
      .rejects.toBeInstanceOf(BadRequestException);
    expect(f.sessionsRepository.save).not.toHaveBeenCalled();
  });
});
