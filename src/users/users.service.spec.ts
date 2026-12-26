import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
} from 'vitest';

import {
  UsersService,
} from './users.service.js';

import { UserDetails } from './entities/user-details.entity.js';

const details = {
  phone: '041 000 00 00', street: 'Weg 1', zipCode: '6460', city: 'Altdorf',
};

describe(
  'UsersService',
  () => {

    let service: UsersService;
    let repository: any;

    beforeEach(() => {

      repository = {
        find: vi.fn(),
        findOne: vi.fn(),
        create: vi.fn(v => v),
        save: vi.fn(v => v),
        manager: {
          save: vi.fn((_entity, v) => repository.save(v)),
          insert: vi.fn(),
          delete: vi.fn(),
          transaction: vi.fn(work => work(repository.manager)),
        },
      };

      service =
        new UsersService(
          repository,
        );
    });

    it(
      'findAll removes password hashes',
      async () => {

        repository.find.mockResolvedValue([
          {
            id: '1',
            email: 'test@test.ch',
            passwordHash: 'secret',
          },
        ]);

        const users =
          await service.findAll('tenant-1');

        expect(
          users[0].passwordHash,
        ).toBeUndefined();
      },
    );

    it(
      'findAll limits a studio session to its members',
      async () => {
        repository.find.mockResolvedValue([]);

        await service.findAll('tenant-1');

        const { id } = repository.find.mock.calls[0][0].where;
        expect(id.getSql('u.id')).toContain('tenant_users');
        expect(id.objectLiteralParameters).toEqual({ tenantId: 'tenant-1' });
      },
    );

    it(
      'findById returns null when missing',
      async () => {

        repository.findOne
          .mockResolvedValue(null);

        const result =
          await service.findById(
            'missing',
          );

        expect(result)
          .toBeNull();
      },
    );

    it(
      'findById removes password hash',
      async () => {

        repository.findOne
          .mockResolvedValue({
            id: '1',
            passwordHash: 'secret',
          });

        const result =
          await service.findById('1');

        expect(
          result?.passwordHash,
        ).toBeUndefined();
      },
    );

    it(
      'findByEmail delegates to repository',
      async () => {

        repository.findOne
          .mockResolvedValue({
            email: 'test@test.ch',
          });

        const result =
          await service.findByEmail(
            'test@test.ch',
          );

        expect(
          result.email,
        ).toBe(
          'test@test.ch',
        );
      },
    );

    it(
      'softDelete returns null when missing',
      async () => {

        repository.findOne
          .mockResolvedValue(null);

        const result =
          await service.softDelete(
            'missing',
          );

        expect(result)
          .toBeNull();
      },
    );

    it(
      'softDelete sets deletedAt',
      async () => {

        const user: any = {
          id: '1',
        };

        repository.findOne
          .mockResolvedValue(user);

        await service.softDelete('1');

        expect(
          user.deletedAt,
        ).toBeInstanceOf(Date);

        expect(repository.manager.delete)
          .toHaveBeenCalledWith(UserDetails, { userId: '1' });
      },
    );

    it(
      'markEmailVerified returns null when missing',
      async () => {

        repository.findOne
          .mockResolvedValue(null);

        const result =
          await service.markEmailVerified(
            'missing',
          );

        expect(result)
          .toBeNull();
      },
    );

    it(
      'markEmailVerified sets flag',
      async () => {

        const user: any = {
          emailVerified: false,
        };

        repository.findOne
          .mockResolvedValue(user);

        await service.markEmailVerified(
          '1',
        );

        expect(
          user.emailVerified,
        ).toBe(true);
      },
    );

    it(
      'updatePassword returns null when missing',
      async () => {

        repository.findOne
          .mockResolvedValue(null);

        const result =
          await service.updatePassword(
            '1',
            'secret',
          );

        expect(result)
          .toBeNull();
      },
    );

    it(
      'create stores hashed password',
      async () => {

        let savedUser: any;

        repository.save
          .mockImplementation(v => {
            savedUser = v;

            return {
              ...v,
              id: '1',
            };
          });

        await service.create({
          email: 'test@test.ch',
          password: 'secret123',
          firstName: 'Test',
          lastName: 'User',
          ...details,
        });

        expect(
          savedUser.passwordHash,
        ).toBeDefined();

        expect(
          savedUser.passwordHash,
        ).not.toBe(
          'secret123',
        );
      },
    );

    it('stores and looks up addresses in one spelling', async () => {
      repository.create.mockImplementation((v: unknown) => v);
      repository.save.mockImplementation((v: unknown) => v);
      const { email } = await service.create({
        email: ' Anna@Example.invalid ',
        password: 'twelve-chars-long',
        firstName: 'Anna',
        lastName: 'Muster',
        ...details,
      });
      expect(email).toBe('anna@example.invalid');

      await service.findByEmail('ANNA@example.invalid ');
      expect(repository.findOne).toHaveBeenCalledWith(
        expect.objectContaining({ where: { email: 'anna@example.invalid' } }),
      );
    });
  },
);
