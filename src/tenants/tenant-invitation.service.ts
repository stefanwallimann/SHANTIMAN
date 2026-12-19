import {
  BadRequestException,
  NotFoundException,
  ConflictException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, IsNull } from 'typeorm';
import { createHash, randomBytes } from 'node:crypto';
import { CreateTenantInvitationDto } from './dto/create-tenant-invitation.dto.js';
import { Tenant } from './entities/tenant.entity.js';
import { TenantSettings } from './entities/tenant-settings.entity.js';
import { TenantInvitation } from './entities/tenant-invitation.entity.js';
import { InvitationDeliveryOutbox } from './entities/invitation-delivery-outbox.entity.js';
import { InvitationCryptoService } from './invitation-crypto.service.js';
import { Role } from '../roles/entities/role.entity.js';
import { User } from '../users/entities/user.entity.js';

/** Internal staging-only operation. Never expose deliveryToken in an HTTP API. */
export class PendingInvitationDelivery {
  constructor(
    public readonly tenantId: string,
    public readonly invitationId: string,
    /** Secret: only a future encrypted outbox/delivery adapter may consume it. */
    // No secret leaves the persistence service.
  ) {}
}

@Injectable()
export class TenantInvitationService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly crypto: InvitationCryptoService,
  ) {}

  /** Rotate a pending studio invitation. No plaintext token leaves this service. */
  async renew(tenantId: string, createdBy: string, ownerEmail?: string): Promise<PendingInvitationDelivery> {
    const normalized = ownerEmail === undefined ? undefined : ownerEmail.trim().toLowerCase();
    if (normalized !== undefined && (!normalized || normalized.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized))) {
      throw new BadRequestException('Invalid owner email');
    }
    // Fail closed before changing any persisted state.
    const token = randomBytes(32).toString('hex');
    const tokenHash = createHash('sha256').update(token, 'utf8').digest('hex');
    const sealed = this.crypto.seal(token);
    return this.dataSource.transaction(async (manager) => {
      const admin = await manager.findOne(User, {
        where: { id: createdBy, isActive: true }, relations: { roles: { permissions: true } },
      });
      if (!admin?.roles?.some((role) => role.name === 'SUPER_ADMIN' &&
        role.permissions?.some((permission) => permission.name === 'settings.manage'))) {
        throw new ForbiddenException('Platform permission required');
      }
      const tenant = await manager.createQueryBuilder(Tenant, 't')
        .setLock('pessimistic_write').where('t.id = :tenantId', { tenantId }).getOne();
      if (!tenant) throw new NotFoundException('Tenant not found');
      if (tenant.onboardingStatus !== 'INVITED' || tenant.isActive) {
        throw new ConflictException('Tenant is not eligible for renewal');
      }
      const current = await manager.createQueryBuilder(TenantInvitation, 'i')
        .setLock('pessimistic_write')
        .where('i.tenantId = :tenantId AND i.usedAt IS NULL AND i.revokedAt IS NULL', { tenantId })
        .getOne();
      if (!current) throw new ConflictException('No open invitation');
      const email = normalized ?? current.email;
      if (await manager.findOne(User, { where: { email } })) {
        throw new ConflictException('Owner email already registered');
      }
      const other = await manager.findOne(TenantInvitation, {
        where: { email, usedAt: IsNull(), revokedAt: IsNull() },
      });
      if (other && other.tenantId !== tenantId) throw new ConflictException('Owner email already invited');
      // B3-B: Lock delivery rows after Tenant and Invitation.
      // Shared lock order: Tenant -> Invitation -> Outbox.
      const jobs = await manager
        .createQueryBuilder(InvitationDeliveryOutbox, 'o')
        .setLock('pessimistic_write')
        .where('o.invitationId = :invitationId', {
          invitationId: current.id,
        })
        .orderBy('o.id', 'ASC')
        .getMany();
      const deliveryBlocked = jobs.some((job) =>
        job.status === 'PROCESSING' ||
        job.status === 'DELIVERY_AUTHORIZED' ||
        job.status === 'SENT' ||
        job.authorizedAt != null ||
        job.authorizationAttempt != null
      );

      if (deliveryBlocked) {
        throw new ConflictException(
          'Invitation delivery cannot be rotated',
        );
      }
      current.revokedAt = new Date();
      await manager.save(current);
      for (const job of jobs) {
        if (job.status === 'PENDING' || job.status === 'FAILED') {
          job.status = 'CANCELLED';
          await manager.save(job);
        }
      }
      const invitation = await manager.save(manager.create(TenantInvitation, {
        tenantId, email, roleId: current.roleId, tokenHash,
        expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000),
        usedAt: null, revokedAt: null, createdBy,
      }));
      await manager.save(manager.create(InvitationDeliveryOutbox, {
        tenantId, invitationId: invitation.id, deliveryType: 'TENANT_INVITATION',
        recipientEmail: email, ...sealed, status: 'PENDING',
      }));
      return new PendingInvitationDelivery(tenantId, invitation.id);
    });
  }

  async create(
    dto: CreateTenantInvitationDto,
    createdBy: string,
  ): Promise<PendingInvitationDelivery> {
    const name = dto.studioName?.trim().replace(/\s+/g, ' ');
    const email = dto.ownerEmail?.trim().toLowerCase();
    if (!name || name.length > 255 || !email || email.length > 255 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new ConflictException('Invalid invitation data');
    }

    // Token is not logged or serialized by any controller. No email is sent.
    const deliveryToken = randomBytes(32).toString('hex');
    const tokenHash = createHash('sha256')
      .update(deliveryToken, 'utf8').digest('hex');
    const slug = 'studio-' + randomBytes(16).toString('hex');
    // Fail closed before opening a transaction if encryption is not configured.
    const sealed = this.crypto.seal(deliveryToken);

    return this.dataSource.transaction(async (manager) => {
      const admin = await manager.findOne(User, {
        where: { id: createdBy, isActive: true },
        relations: { roles: { permissions: true } },
      });
      const approved = admin?.roles?.some((role) =>
        role.name === 'SUPER_ADMIN' &&
        role.permissions?.some((p) => p.name === 'settings.manage'));
      if (!approved) {
        throw new ForbiddenException('Platform permission required');
      }

      const existingUser = await manager.findOne(User, { where: { email } });
      if (existingUser) {
        // Linking an existing account requires a separate verified flow.
        throw new ConflictException('Owner email already registered');
      }
      const openInvitation = await manager.findOne(TenantInvitation, {
        where: { email, usedAt: IsNull(), revokedAt: IsNull() },
      });
      if (openInvitation) {
        throw new ConflictException('An open invitation already exists for this email');
      }
      const role = await manager.findOne(Role, {
        where: { name: 'BUSINESS_OWNER' },
      });
      if (!role) {
        throw new InternalServerErrorException('BUSINESS_OWNER role missing');
      }

      const tenant = await manager.save(manager.create(Tenant, {
        name,
        slug,
        isActive: false,
        onboardingStatus: 'INVITED',
      }));
      await manager.save(manager.create(TenantSettings, { tenantId: tenant.id }));
      const invitation = await manager.save(manager.create(TenantInvitation, {
        tenantId: tenant.id,
        email,
        roleId: role.id,
        tokenHash,
        expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000),
        usedAt: null,
        revokedAt: null,
        createdBy,
      }));
      await manager.save(manager.create(InvitationDeliveryOutbox, {
        tenantId: tenant.id,
        invitationId: invitation.id,
        deliveryType: 'TENANT_INVITATION',
        recipientEmail: email,
        ...sealed,
        status: 'PENDING',
      }));
      return new PendingInvitationDelivery(tenant.id, invitation.id);
    });
  }
}
