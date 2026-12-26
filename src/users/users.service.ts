import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';

import * as bcrypt from 'bcrypt';
import { IsNull, Raw, Repository } from 'typeorm';

import { User } from './entities/user.entity.js';
import { UserDetails } from './entities/user-details.entity.js';
import { ContactDetailsDto, contactDetails } from './dto/contact-details.dto.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';

/** Addresses are stored in this form; the unique index relies on it. */
const normalizeEmail = (email: string) => email.trim().toLowerCase();

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
  ) {}

  /** Active members of the studio with a login, for roles in the studio. */
  async findAll(tenantId: string) {
    const users = await this.usersRepository.find({
      where: {
        id: Raw(
          (column) => `${column} IN (SELECT user_id FROM tenant_users WHERE tenant_id = :tenantId AND status = 'ACTIVE')`,
          { tenantId },
        ),
        managedByTenantId: IsNull(),
      },
      relations: {
        roles: {
          permissions: true,
        },
      },
    });

    return users.map(
      ({ passwordHash, ...user }) => user,
    );
  }

  /** Creates the account together with its details. */
  async create(createUserDto: CreateUserDto & ContactDetailsDto) {
    const passwordHash = await bcrypt.hash(
      createUserDto.password,
      12,
    );

    const user = this.usersRepository.create({
      email: normalizeEmail(createUserDto.email),
      firstName: createUserDto.firstName,
      lastName: createUserDto.lastName,
      passwordHash,

      // MVP 045B
      emailVerified: false,
    });

    const savedUser =
      await this.usersRepository.manager.transaction(async manager => {
        const saved = await manager.save(User, user);
        await manager.insert(UserDetails, {
          userId: saved.id, ...this.details(createUserDto),
        });
        return saved;
      });

    const {
      passwordHash: _passwordHash,
      ...result
    } = savedUser;

    return result;
  }



  async findById(
    id: string,
  ) {

    const user =
      await this.usersRepository.findOne({
        where: {
          id,
        },
      });

    if (!user) {
      return null;
    }

    const {
      passwordHash,
      ...result
    } = user;

    return result;
  }

  /** The user with the details; null as long as the user has not given them. */
  async findProfile(userId: string) {
    const user = await this.findById(userId);
    return user && { ...user, ...contactDetails(await this.findDetails(userId)) };
  }

  findDetails(userId: string) {
    return this.usersRepository.manager.findOneBy(UserDetails, { userId });
  }

  async updateMyProfile(userId: string, dto: UpdateProfileDto) {
    const { firstName, lastName, language } = dto;
    await this.usersRepository.manager.transaction(async manager => {
      const { affected } = await manager.update(
        User, { id: userId, isActive: true },
        { firstName, lastName, ...(language && { language }) },
      );
      if (!affected) throw new NotFoundException('User not found');
      await manager.upsert(
        UserDetails, { userId, ...this.details(dto) }, ['userId'],
      );
    });
    return this.findProfile(userId);
  }

  /** The required fields are never null here. */
  private details(dto: ContactDetailsDto) {
    const { phone, street, zipCode, city } = dto;
    return { ...contactDetails(dto), phone, street, zipCode, city };
  }

  async findByEmail(email: string) {
    return this.usersRepository.findOne({
      where: {
        email: normalizeEmail(email),
      },
      relations: {
        roles: {
          permissions: true,
        },
      },
    });
  }
  async softDelete(
    userId: string,
  ) {

    const user =
      await this.usersRepository.findOne({
        where: {
          id: userId,
        },
      });

    if (!user) {
      return null;
    }

    user.deletedAt =
      new Date();

    // The row of the user stays, address and insurance data do not.
    await this.usersRepository.manager.delete(UserDetails, { userId });

    return this.usersRepository.save(
      user,
    );
  }


  async updatePassword(
    userId: string,
    password: string,
  ) {

    const user =
      await this.usersRepository.findOne({
        where: {
          id: userId,
        },
      });

    if (!user) {
      return null;
    }

    user.passwordHash =
      await bcrypt.hash(
        password,
        12,
      );

    return this.usersRepository.save(
      user,
    );
  }


  async markEmailVerified(
    userId: string,
  ) {

    const user =
      await this.usersRepository.findOne({
        where: {
          id: userId,
        },
      });

    if (!user) {
      return null;
    }

    user.emailVerified = true;

    return this.usersRepository.save(
      user,
    );
  }

}
