import { createHash } from 'node:crypto';
import * as bcrypt from 'bcrypt';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { User } from '../users/entities/user.entity.js';
import { Tenant } from '../tenants/entities/tenant.entity.js';
import { TenantUser } from '../tenants/entities/tenant-user.entity.js';
import { TenantUserRole } from '../tenants/entities/tenant-user-role.entity.js';
import { TenantInvitation } from '../tenants/entities/tenant-invitation.entity.js';
import { ValidateTenantInvitationDto } from './dto/validate-tenant-invitation.dto.js';
import { CompleteTenantRegistrationDto } from './dto/complete-tenant-registration.dto.js';

type LockedInvitation = {
  id: string;
  tenant_id: string;
  email: string;
  role_id: string;
};

@Injectable()
export class TenantRegistrationService {
  constructor(private readonly db: DataSource) {}

  async validate(dto: ValidateTenantInvitationDto): Promise<{ valid: true; studioName: string }> {
    const digest = createHash('sha256').update(dto.token, 'utf8').digest('hex');
    const rows: Array<{ name: string }> = await this.db.query(
      `SELECT t.name FROM tenant_invitations i
        JOIN tenants t ON t.id = i.tenant_id
        JOIN roles r ON r.id = i.role_id AND r.name = 'BUSINESS_OWNER'
       WHERE i.token_hash = $1 AND i.used_at IS NULL
         AND i.revoked_at IS NULL AND i.expires_at > NOW()
         AND t.onboarding_status IN ('INVITED', 'REGISTRATION_IN_PROGRESS')
         AND t.is_active = FALSE LIMIT 1`, [digest],
    );
    if (rows.length !== 1) throw new NotFoundException('Einladung nicht verfuegbar');
    return { valid: true, studioName: rows[0].name };
  }

  async complete(dto: CompleteTenantRegistrationDto): Promise<{ status: 'WAITING_FOR_APPROVAL' }> {
    if (dto.password !== dto.passwordConfirmation) {
      throw new BadRequestException('Passwortbestaetigung stimmt nicht ueberein');
    }
    const required = [dto.firstName, dto.lastName, dto.studioEmail, dto.street,
      dto.zipCode, dto.city, dto.country, dto.phone];
    if (required.some(v => typeof v !== 'string' || !v.trim())) {
      throw new BadRequestException('Pflichtangaben fehlen');
    }
    const digest = createHash('sha256').update(dto.token, 'utf8').digest('hex');
    // Hash before DB locks. Never print the password or token.
    const passwordHash = await bcrypt.hash(dto.password, 12);
    try {
      await this.db.transaction('READ COMMITTED', async manager => {
        // Lock both invitation and tenant. Contending submissions serialize here.
        const invitations: LockedInvitation[] = await manager.query(
          `SELECT i.id, i.tenant_id, i.email, i.role_id
             FROM tenant_invitations i
             JOIN tenants t ON t.id = i.tenant_id
             JOIN roles r ON r.id = i.role_id AND r.name = 'BUSINESS_OWNER'
            WHERE i.token_hash = $1
              AND i.used_at IS NULL AND i.revoked_at IS NULL
              AND i.expires_at > NOW()
              AND t.onboarding_status IN ('INVITED', 'REGISTRATION_IN_PROGRESS')
              AND t.is_active = FALSE
            FOR UPDATE OF i, t`,
          [digest],
        );
        if (invitations.length !== 1) throw new NotFoundException('Einladung nicht verfuegbar');
        const invitation = invitations[0];
        const email = invitation.email.trim().toLowerCase();
        // Explicitly reject existing accounts. Account linking requires its own authenticated flow.
        const users = manager.getRepository(User);
        if (await users.findOne({ where: { email } })) {
          throw new ConflictException('Registrierung nicht moeglich');
        }
        const user = await users.save(users.create({
          email,
          passwordHash,
          firstName: dto.firstName.trim(),
          lastName: dto.lastName.trim(),
          isActive: true, // Tenant JWT/login guard blocks access until approval.
          emailVerified: false,
        }));
        await manager.getRepository(TenantUser).save({ tenantId: invitation.tenant_id, userId: user.id });
        await manager.getRepository(TenantUserRole).save({
          tenantId: invitation.tenant_id, userId: user.id, roleId: invitation.role_id,
          ownerRank: 'PRIMARY',
        });
        await manager.getRepository(Tenant).update({ id: invitation.tenant_id }, {
          email: dto.studioEmail.trim().toLowerCase(),
          street: dto.street.trim(), zipCode: dto.zipCode.trim(),
          city: dto.city.trim(), country: dto.country.trim(),
          phone: dto.phone.trim(), website: dto.website?.trim() || undefined,
          onboardingStatus: 'WAITING_FOR_APPROVAL', isActive: false,
        });
        await manager.getRepository(TenantInvitation).update({ id: invitation.id }, { usedAt: new Date() });
      });
    } catch (err: unknown) {
      // Unique email or other constraints: never return database details to the caller.
      const e = err as { code?: string; driverError?: { code?: string } };
      if (e.code === '23505' || e.driverError?.code === '23505') {
        throw new ConflictException('Registrierung nicht moeglich');
      }
      throw err;
    }
    return { status: 'WAITING_FOR_APPROVAL' };
  }
}
