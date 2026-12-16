import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
} from 'vitest';

import {
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';

import {
  MemberPortalService,
} from './member-portal.service.js';

describe('MemberPortal Session Security', () => {
  let service: MemberPortalService;

  let bookingsService: any;
  let waitlistsService: any;
  let courseSessionsService: any;

  const tenantId = 'tenant-a';
  const userId = 'user-a';
  const sessionId = 'session-1';

  beforeEach(() => {
    bookingsService = {
      create: vi.fn().mockResolvedValue({
        id: 'booking-1',
      }),
    };

    waitlistsService = {
      createOwn: vi.fn().mockResolvedValue({
        id: 'waitlist-1',
      }),
    };

    courseSessionsService = {
      findOne: vi.fn().mockResolvedValue({
        id: sessionId,
        tenantId,
      }),
    };

    service = new MemberPortalService(
      {} as any,
      {} as any,
      bookingsService,
      {} as any,
      {} as any,
      waitlistsService,
      courseSessionsService,
    );
  });

  it('allows booking for valid tenant session', async () => {
    await service.createBooking(
      { sessionId },
      tenantId,
      userId,
    );

    expect(
      courseSessionsService.findOne,
    ).toHaveBeenCalledWith(
      sessionId,
      tenantId,
    );

    expect(
      bookingsService.create,
    ).toHaveBeenCalledTimes(1);
  });

  it('blocks booking for foreign session', async () => {
    courseSessionsService.findOne
      .mockResolvedValue(null);

    await expect(
      service.createBooking(
        { sessionId },
        tenantId,
        userId,
      ),
    ).rejects.toThrow(
      NotFoundException,
    );

    expect(
      bookingsService.create,
    ).not.toHaveBeenCalled();
  });

  it('allows waitlist join for valid session', async () => {
    await service.joinWaitlist(
      { sessionId },
      tenantId,
      userId,
    );

    expect(
      courseSessionsService.findOne,
    ).toHaveBeenCalledWith(
      sessionId,
      tenantId,
    );

    expect(
      waitlistsService.createOwn,
    ).toHaveBeenCalledWith(
      sessionId,
      tenantId,
      userId,
    );
  });

  it('blocks waitlist join for foreign session', async () => {
    courseSessionsService.findOne
      .mockResolvedValue(null);

    await expect(
      service.joinWaitlist(
        { sessionId },
        tenantId,
        userId,
      ),
    ).rejects.toThrow(
      NotFoundException,
    );

    expect(
      waitlistsService.createOwn,
    ).not.toHaveBeenCalled();
  });

  it('rejects booking without session ID', async () => {
    await expect(
      service.createBooking(
        { sessionId: '' },
        tenantId,
        userId,
      ),
    ).rejects.toThrow(
      BadRequestException,
    );

    expect(
      courseSessionsService.findOne,
    ).not.toHaveBeenCalled();

    expect(
      bookingsService.create,
    ).not.toHaveBeenCalled();
  });

  it('rejects waitlist join without session ID', async () => {
    await expect(
      service.joinWaitlist(
        { sessionId: '' },
        tenantId,
        userId,
      ),
    ).rejects.toThrow(
      BadRequestException,
    );

    expect(
      courseSessionsService.findOne,
    ).not.toHaveBeenCalled();

    expect(
      waitlistsService.createOwn,
    ).not.toHaveBeenCalled();
  });
});
