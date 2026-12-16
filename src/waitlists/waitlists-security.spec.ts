import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
} from 'vitest';

import {
  WaitlistsService,
} from './waitlists.service.js';

describe('WaitlistsService Security', () => {
  let service: WaitlistsService;
  let repository: any;

  const entry = {
    id: 'entry-1',
    tenantId: 'tenant-a',
    userId: 'user-a',
    sessionId: 'session-1',
    position: 1,
  };

  beforeEach(() => {
    repository = {
      delete: vi.fn(async (criteria: any) => {
        if (typeof criteria === 'string') {
          return {
            affected: criteria === entry.id ? 1 : 0,
          };
        }

        const matches = Object.entries(criteria).every(
          ([key, value]) =>
            (entry as any)[key] === value,
        );

        return { affected: matches ? 1 : 0 };
      }),

      findOne: vi.fn().mockResolvedValue({
        ...entry,
      }),
    };

    service = new WaitlistsService(repository);
  });

  it('allows owner to remove own entry', async () => {
    const result = await service.removeOwn(
      'entry-1',
      'tenant-a',
      'user-a',
    );

    expect(result).toEqual({
      deleted: true,
    });

    expect(repository.delete).toHaveBeenCalledWith({
      id: 'entry-1',
      tenantId: 'tenant-a',
      userId: 'user-a',
    });
  });

  it('blocks removal by another user', async () => {
    const result = await service.removeOwn(
      'entry-1',
      'tenant-a',
      'user-b',
    );

    expect(result).toBeNull();

    expect(repository.delete).toHaveBeenCalledWith({
      id: 'entry-1',
      tenantId: 'tenant-a',
      userId: 'user-b',
    });
  });

  it('blocks removal across tenants', async () => {
    const result = await service.removeOwn(
      'entry-1',
      'tenant-b',
      'user-a',
    );

    expect(result).toBeNull();

    expect(repository.delete).toHaveBeenCalledWith({
      id: 'entry-1',
      tenantId: 'tenant-b',
      userId: 'user-a',
    });
  });

  it('returns null for missing entry', async () => {
    const result = await service.removeOwn(
      'missing-entry',
      'tenant-a',
      'user-a',
    );

    expect(result).toBeNull();
  });

  it('rejects missing authenticated context', async () => {
    await expect(
      service.removeOwn(
        'entry-1',
        'tenant-a',
        '',
      ),
    ).rejects.toThrow(
      'Missing authenticated context',
    );

    expect(repository.delete).not.toHaveBeenCalled();
  });

  it('preserves administrative removal', async () => {
    const result = await service.remove(
      'entry-1',
      'tenant-a',
    );

    expect(result).toEqual({
      deleted: true,
    });

    expect(repository.findOne).toHaveBeenCalledWith({
      where: {
        id: 'entry-1',
        tenantId: 'tenant-a',
      },
    });

    expect(repository.delete).toHaveBeenCalledWith(
      'entry-1',
    );
  });

  // AUTH-001E CREATE OWN SECURITY

  it('uses authenticated user for waitlist join', async () => {
    repository.count = vi.fn().mockResolvedValue(2);
    repository.create = vi.fn(value => value);
    repository.save = vi.fn(async value => value);

    const result = await service.createOwn(
      'session-1',
      'tenant-a',
      'user-a',
    );

    expect(repository.count).toHaveBeenCalledWith({
      where: {
        tenantId: 'tenant-a',
        sessionId: 'session-1',
      },
    });

    expect(repository.create).toHaveBeenCalledWith({
      tenantId: 'tenant-a',
      sessionId: 'session-1',
      userId: 'user-a',
      position: 3,
    });

    expect(result.userId).toBe('user-a');
  });

  it('rejects join without authenticated user', async () => {
    await expect(
      service.createOwn(
        'session-1',
        'tenant-a',
        '',
      ),
    ).rejects.toThrow(
      'Missing authenticated context',
    );

    expect(repository.delete).not.toHaveBeenCalled();
  });

  it('rejects join without tenant context', async () => {
    await expect(
      service.createOwn(
        'session-1',
        '',
        'user-a',
      ),
    ).rejects.toThrow(
      'Missing authenticated context',
    );
  });

});
