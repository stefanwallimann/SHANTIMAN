import { BadRequestException, ForbiddenException } from '@nestjs/common';
import {
  Injectable,
  ConflictException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';

import * as bcrypt from 'bcrypt';
import { InjectRepository } from '@nestjs/typeorm';

import { Repository, DataSource } from 'typeorm';

import { Tenant } from './entities/tenant.entity.js';
import { TenantSettings } from './entities/tenant-settings.entity.js';
import { TenantLocation } from './entities/tenant-location.entity.js';
import { TenantStaff } from './entities/tenant-staff.entity.js';
import { CreateTenantDto } from './dto/create-tenant.dto.js';

import { User }
  from '../users/entities/user.entity.js';

import { Role }
  from '../roles/entities/role.entity.js';

import { TenantUser }
  from './entities/tenant-user.entity.js';

import { TenantUserRole }
  from './entities/tenant-user-role.entity.js';


import { UpdateTenantDto } from './dto/update-tenant.dto.js';
import { notifyStudioDecision } from '../notifications/studio-notifications.js';

@Injectable()
export class TenantsService {
  constructor(
    @InjectRepository(Tenant)
    private readonly tenantsRepository: Repository<Tenant>,

    @InjectRepository(TenantSettings)
    private readonly settingsRepository:
      Repository<TenantSettings>,

    @InjectRepository(TenantLocation)
    private readonly locationsRepository:
      Repository<TenantLocation>,

    @InjectRepository(TenantStaff)
    private readonly staffRepository:
      Repository<TenantStaff>,
    private readonly dataSource: DataSource,
  ) {}

  async findAll() {
    const tenants = await this.tenantsRepository.find();

    if (tenants.length === 0) {
      return [];
    }

    const tenantIds = tenants.map(tenant => tenant.id);

    const owners: Array<{
      tenantId: string;
      id: string;
      username: string | null;
      email: string;
    }> = await this.dataSource.query(
      `
      SELECT DISTINCT
        tur.tenant_id AS "tenantId",
        u.id,
        u.username,
        u.email
      FROM tenant_user_roles tur
      INNER JOIN tenant_users tu
        ON tu.tenant_id = tur.tenant_id
       AND tu.user_id = tur.user_id
      INNER JOIN roles r
        ON r.id = tur.role_id
      INNER JOIN users u
        ON u.id = tur.user_id
      WHERE r.name = 'BUSINESS_OWNER'
        AND tur.tenant_id = ANY($1::uuid[])
      ORDER BY "tenantId", u.email
      `,
      [tenantIds],
    );

    const ownersByTenant = new Map<
      string,
      Array<{
        id: string;
        username: string | null;
        email: string;
      }>
    >();

    for (const owner of owners) {
      const list = ownersByTenant.get(owner.tenantId) ?? [];

      list.push({
        id: owner.id,
        username: owner.username,
        email: owner.email,
      });

      ownersByTenant.set(owner.tenantId, list);
    }

    return tenants.map(tenant => ({
      ...tenant,
      businessOwners: ownersByTenant.get(tenant.id) ?? [],
    }));
  }

  async create(dto: CreateTenantDto) {
    const queryRunner =
      this.dataSource.createQueryRunner();

    try {
      await queryRunner.connect();
      await queryRunner.startTransaction();

      const ownerRole =
        await queryRunner.manager.findOne(
          Role,
          {
            where: {
              name: 'BUSINESS_OWNER',
            },
          },
        );

      if (!ownerRole) {
        throw new InternalServerErrorException(
          'BUSINESS_OWNER role not found',
        );
      }

      const tenant =
        queryRunner.manager.create(
          Tenant,
          {
            name: dto.name,
            slug: dto.slug,
            email: dto.email,
            onboardingStatus: 'INVITED',
            isActive: false,
          },
        );

      await queryRunner.manager.save(tenant);

      const settings =
        queryRunner.manager.create(
          TenantSettings,
          {
            tenantId: tenant.id,
          },
        );

      await queryRunner.manager.save(settings);

      const passwordHash =
        await bcrypt.hash(
          dto.adminPassword,
          12,
        );

      const user =
        queryRunner.manager.create(
          User,
          {
            email: dto.adminEmail,
            firstName: dto.adminFirstName,
            lastName: dto.adminLastName,
            passwordHash,
            emailVerified: false,
          },
        );

      await queryRunner.manager.save(user);

      const tenantUser =
        queryRunner.manager.create(
          TenantUser,
          {
            tenantId: tenant.id,
            userId: user.id,
          },
        );

      await queryRunner.manager.save(
        tenantUser,
      );

      const tenantUserRole =
        queryRunner.manager.create(
          TenantUserRole,
          {
            tenantId: tenant.id,
            userId: user.id,
            roleId: ownerRole.id,
          },
        );

      await queryRunner.manager.save(
        tenantUserRole,
      );

      await queryRunner.commitTransaction();

      return tenant;

    } catch (error: unknown) {

      if (queryRunner.isTransactionActive) {
        await queryRunner.rollbackTransaction();
      }

      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === '23505'
      ) {
        throw new ConflictException(
          'Tenant slug or admin email already exists',
        );
      }

      throw error;

    } finally {
      await queryRunner.release();
    }
  }

  async update(id: string, dto: UpdateTenantDto) {
    const tenant = await this.tenantsRepository.findOne({
      where: { id },
    });

    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }

    const fields = [
      'name', 'email', 'phone', 'website',
      'street', 'zipCode', 'city', 'country',
    ] as const;

    for (const field of fields) {
      if (dto[field] !== undefined) {
        tenant[field] = dto[field]!;
      }
    }

    if (dto.description !== undefined) tenant.description = dto.description?.trim() || null;
    if (dto.activeParticipantsCount !== undefined) tenant.activeParticipantsCount = dto.activeParticipantsCount;
    if (dto.activeTrainersCount !== undefined) tenant.activeTrainersCount = dto.activeTrainersCount;
    if (dto.healthInsuranceRecognized !== undefined) tenant.healthInsuranceRecognized = dto.healthInsuranceRecognized;
    if (dto.healthInsuranceDetails !== undefined) tenant.healthInsuranceDetails = dto.healthInsuranceDetails?.trim() || null;
    if (dto.googleMapsUrl !== undefined) tenant.googleMapsUrl = dto.googleMapsUrl?.trim() || null;

    if (tenant.googleMapsUrl) {
      let url: URL;
      try { url = new URL(tenant.googleMapsUrl); }
      catch { throw new BadRequestException('Invalid Google Maps URL'); }
      if (url.protocol !== 'https:' || !['google.com', 'www.google.com', 'maps.google.com', 'maps.app.goo.gl'].includes(url.hostname.toLowerCase()) || url.username || url.password) {
        throw new BadRequestException('Invalid Google Maps URL');
      }
    }
    if (dto.healthInsuranceRecognized !== undefined || dto.healthInsuranceDetails !== undefined) {
      if (tenant.healthInsuranceRecognized !== true) {
        if (dto.healthInsuranceDetails != null && dto.healthInsuranceDetails.trim()) throw new BadRequestException('Insurance details require recognition');
        tenant.healthInsuranceDetails = null;
      } else if (!tenant.healthInsuranceDetails?.trim()) {
        throw new BadRequestException('Health insurance details required');
      }
    }
    return this.tenantsRepository.save(tenant);
  }

  async updateStatus(
    id: string,
    isActive: boolean,
  ) {
    const tenant =
      await this.tenantsRepository.findOne({
        where: { id },
      });

    if (!tenant) {
      throw new NotFoundException(
        'Tenant not found',
      );
    }

    if (
      isActive &&
      tenant.onboardingStatus !== 'APPROVED'
    ) {
      throw new ForbiddenException(
        'Tenant onboarding not approved',
      );
    }

    tenant.isActive = isActive;

    return this.tenantsRepository.save(tenant);
  }

  /** Decides about a registered studio. Approving it also activates it. */
  async decideApproval(id: string, approved: boolean, actorId: string) {
    return this.dataSource.transaction(async manager => {
      const tenant = await manager.findOne(Tenant, {
        where: { id }, lock: { mode: 'pessimistic_write' },
      });
      if (!tenant) throw new NotFoundException('Tenant not found');

      // A rejection can be corrected, an approval only be deactivated.
      const decidable = approved
        ? ['WAITING_FOR_APPROVAL', 'REJECTED'] : ['WAITING_FOR_APPROVAL'];
      if (!decidable.includes(tenant.onboardingStatus)) {
        throw new ConflictException('Not possible in the current status');
      }
      tenant.onboardingStatus = approved ? 'APPROVED' : 'REJECTED';
      tenant.isActive = approved;
      await manager.save(tenant);
      await notifyStudioDecision(manager, tenant, approved, actorId);
      return { onboardingStatus: tenant.onboardingStatus, isActive: approved };
    });
  }

  async updateSelfService(id: string, enabled: boolean) {
    if (!(await this.tenantsRepository.existsBy({ id }))) {
      throw new NotFoundException('Tenant not found');
    }
    await this.settingsRepository.upsert(
      { tenantId: id, publicRegistration: enabled }, ['tenantId'],
    );
    return { enabled };
  }

  async findOne(id: string) {
    return this.tenantsRepository.findOne({
      where: { id },
    });
  }

  async findSettings(
    tenantId: string,
  ) {
    return this.settingsRepository.findOne({
      where: {
        tenantId,
      },
    });
  }

  async findLocations(
    tenantId: string,
  ) {
    return this.locationsRepository.find({
      where: {
        tenantId,
      },
    });
  }

  async findStaff(
    tenantId: string,
  ) {
    return this.staffRepository.find({
      where: {
        tenantId,
      },
    });
  }
}
