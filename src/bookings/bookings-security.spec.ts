import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
} from 'vitest';

import {
  BookingsService,
} from './bookings.service.js';

describe('BookingsService Security', () => {
  let service: BookingsService;
  let bookingsRepository: any;
  let waitlistRepository: any;
  let notificationsService: any;

  const tenantA = 'tenant-a';
  const tenantB = 'tenant-b';
  const userA = 'user-a';
  const userB = 'user-b';

  const originalBooking = {
    id: 'booking-1',
    tenantId: tenantA,
    userId: userA,
    sessionId: 'session-1',
    status: 'BOOKED',
  };

  beforeEach(() => {
    bookingsRepository = {
      findOne: vi.fn(),
      save: vi.fn(async value => value),
      create: vi.fn(value => value),
    };

    waitlistRepository = {
      findOne: vi.fn().mockResolvedValue(null),
      find: vi.fn().mockResolvedValue([]),
      delete: vi.fn(),
      save: vi.fn(),
    };

    notificationsService = {
      createNotification: vi.fn(),
    };

    service = new BookingsService(
      bookingsRepository,
      waitlistRepository,
      notificationsService,
    );

    bookingsRepository.findOne.mockImplementation(
      async ({ where }: any) => {
        const matches =
          Object.entries(where).every(
            ([key, value]) =>
              (originalBooking as any)[key] === value,
          );

        return matches
          ? { ...originalBooking }
          : null;
      },
    );
  });

  it('allows owner to cancel own booking', async () => {
    const result = await service.cancelOwn(
      'booking-1',
      tenantA,
      userA,
    );

    expect(result?.status).toBe('CANCELLED');

    expect(
      bookingsRepository.findOne,
    ).toHaveBeenCalledWith({
      where: {
        id: 'booking-1',
        tenantId: tenantA,
        userId: userA,
      },
    });

    expect(
      bookingsRepository.save,
    ).toHaveBeenCalledTimes(1);
  });

  it('blocks cancellation by another user', async () => {
    const result = await service.cancelOwn(
      'booking-1',
      tenantA,
      userB,
    );

    expect(result).toBeNull();

    expect(
      bookingsRepository.findOne,
    ).toHaveBeenCalledWith({
      where: {
        id: 'booking-1',
        tenantId: tenantA,
        userId: userB,
      },
    });

    expect(
      bookingsRepository.save,
    ).not.toHaveBeenCalled();
  });

  it('blocks cancellation across tenants', async () => {
    const result = await service.cancelOwn(
      'booking-1',
      tenantB,
      userA,
    );

    expect(result).toBeNull();

    expect(
      bookingsRepository.findOne,
    ).toHaveBeenCalledWith({
      where: {
        id: 'booking-1',
        tenantId: tenantB,
        userId: userA,
      },
    });

    expect(
      bookingsRepository.save,
    ).not.toHaveBeenCalled();
  });

  it('preserves administrative cancellation', async () => {
    const result = await service.cancel(
      'booking-1',
      tenantA,
    );

    expect(result?.status).toBe('CANCELLED');

    expect(
      bookingsRepository.findOne,
    ).toHaveBeenCalledWith({
      where: {
        id: 'booking-1',
        tenantId: tenantA,
      },
    });

    expect(
      bookingsRepository.save,
    ).toHaveBeenCalledTimes(1);
  });

  it('rejects missing authenticated user', async () => {
    await expect(
      service.cancelOwn(
        'booking-1',
        tenantA,
        '',
      ),
    ).rejects.toThrow(
      'Missing authenticated context',
    );

    expect(
      bookingsRepository.findOne,
    ).not.toHaveBeenCalled();
  });

  it('rejects missing tenant context', async () => {
    await expect(
      service.cancelOwn(
        'booking-1',
        '',
        userA,
      ),
    ).rejects.toThrow(
      'Missing authenticated context',
    );

    expect(
      bookingsRepository.findOne,
    ).not.toHaveBeenCalled();
  });
});
