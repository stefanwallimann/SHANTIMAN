import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';

import * as bcrypt from 'bcrypt';
import { IsNull, Raw, Repository } from 'typeorm';

import { User } from './entities/user.entity.js';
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

  async create(createUserDto: CreateUserDto) {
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
      await this.usersRepository.save(
        user,
      );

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

  async updateMyProfile(userId: string, dto: UpdateProfileDto) {
    const user = await this.usersRepository.findOne({ where: { id: userId, isActive: true } });
    if (!user) throw new NotFoundException('User not found');
    if (dto.firstName !== undefined) user.firstName = dto.firstName.trim();
    if (dto.lastName !== undefined) user.lastName = dto.lastName.trim();
    if (dto.language !== undefined) user.language = dto.language;
    if (!user.firstName || !user.lastName) throw new BadRequestException('Name required');
    const saved = await this.usersRepository.save(user);
    const { passwordHash: _passwordHash, ...result } = saved;
    return result;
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
