import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import {
  InjectRepository,
} from '@nestjs/typeorm';

import {
  Repository,
} from 'typeorm';

import {
  Membership,
} from './entities/membership.entity.js';

import {
  MembershipProduct,
} from './entities/membership-product.entity.js';

import {
  MembershipTransaction,
} from './entities/membership-transaction.entity.js';

import {
  CreateMembershipDto,
} from './dto/create-membership.dto.js';

import {
  MembershipProductType,
} from './enums/membership-product-type.enum.js';

import {
  MembershipStatus,
} from './enums/membership-status.enum.js';

@Injectable()
export class MembershipsService {
  constructor(
    @InjectRepository(
      Membership,
    )
    private readonly membershipsRepository:
      Repository<Membership>,

    @InjectRepository(
      MembershipProduct,
    )
    private readonly productsRepository:
      Repository<MembershipProduct>,

    @InjectRepository(
      MembershipTransaction,
    )
    private readonly transactionsRepository:
      Repository<MembershipTransaction>,
  ) {}

  async findByTenant(
    tenantId: string,
  ) {
    return this.membershipsRepository.find({
      where: {
        tenantId,
      },
      order: {
        createdAt: 'DESC',
      },
    });
  }



  async findByUser(
    tenantId: string,
    userId: string,
  ) {

    return this.membershipsRepository.find({
      where: {
        tenantId,
        userId,
      },

      relations: {
        product: true,
      },

      order: {
        createdAt: 'DESC',
      },
    });
  }


  async findTransactions(
    membershipId: string,
    tenantId: string,
  ) {

    const membership =
      await this.membershipsRepository.findOne({
        where: {
          id: membershipId,
          tenantId,
        },
      });

    if (!membership) {
      throw new NotFoundException(
        'Membership not found',
      );
    }

    return this.transactionsRepository.find({
      where: {
        membershipId,
        tenantId,
      },

      order: {
        createdAt: 'DESC',
      },
    });
  }


  async findOne(
    id: string,
    tenantId: string,
  ) {
    return this.membershipsRepository.findOne({
      where: {
        id,
        tenantId,
      },
    });
  }


  async rebuildMembershipBalance(
    membershipId: string,
    tenantId: string,
  ) {

    const membership =
      await this.membershipsRepository.findOne({
        where: {
          id: membershipId,
          tenantId,
        },
      });

    if (!membership) {
      throw new NotFoundException(
        'Membership not found',
      );
    }

    const transactions =
      await this.transactionsRepository.find({
        where: {
          membershipId,
          tenantId,
        },
      });

    const balance =
      transactions.reduce(
        (sum, tx) =>
          sum + tx.creditsChange,
        0,
      );

    membership.remainingCredits =
      balance;

    await this.membershipsRepository.save(
      membership,
    );

    return {
      membershipId,
      balance,
    };
  }

  async rebuildAllMembershipBalances(
    tenantId: string,
  ) {

    const memberships =
      await this.membershipsRepository.find({
        where: {
          tenantId,
        },
      });

    const results = [];

    for (
      const membership
      of memberships
    ) {

      results.push(
        await this.rebuildMembershipBalance(
          membership.id,
          tenantId,
        ),
      );
    }

    return results;
  }


  async adjustCredits(
    membershipId: string,
    tenantId: string,
    creditsChange: number,
    reason: string,
  ) {

    const membership =
      await this.membershipsRepository.findOne({
        where: {
          id: membershipId,
          tenantId,
        },
      });

    if (!membership) {
      throw new NotFoundException(
        'Membership not found',
      );
    }

    await this.transactionsRepository.save(
      this.transactionsRepository.create({
        tenantId,

        membershipId:
          membership.id,

        creditsChange,

        description:
          `MANUAL_ADJUSTMENT: ${reason}`,
      }),
    );

    const rebuilt =
      await this.rebuildMembershipBalance(
        membership.id,
        tenantId,
      );

    return {
      membershipId:
        membership.id,

      creditsChange,

      reason,

      balance:
        rebuilt.balance,
    };
  }

  async create(
    dto: CreateMembershipDto,
    tenantId: string,
  ) {
    const product =
      await this.productsRepository.findOne({
        where: {
          id: dto.membershipProductId,
          tenantId,
        },
      });

    if (!product) {
      throw new NotFoundException(
        'Membership product not found',
      );
    }

    await this.assertActiveStudioMember(
      tenantId,
      dto.userId,
    );

    const startsAt =
      new Date(dto.startsAt);

    let expiresAt:
      Date | undefined;

    let remainingCredits:
      number | undefined;

    switch (product.type) {
      case MembershipProductType.CREDIT_PACK:
        remainingCredits =
          product.credits ?? 0;

        break;

      case MembershipProductType.PERIOD_MEMBERSHIP:
      case MembershipProductType.FLEX_MEMBERSHIP:
      case MembershipProductType.UNLIMITED_MEMBERSHIP:
        break;
    }

    if (product.validityDays) {
      expiresAt =
        new Date(startsAt);

      expiresAt.setDate(
        expiresAt.getDate()
        + product.validityDays,
      );
    }

    const membership =
      await this.membershipsRepository.save(
        this.membershipsRepository.create({
          tenantId,

          userId:
            dto.userId,

          membershipProductId:
            dto.membershipProductId,

          startsAt,

          expiresAt,

          remainingCredits,

          status:
            MembershipStatus.ACTIVE,
        }),
      );

    if (
      product.type ===
      MembershipProductType.CREDIT_PACK
    ) {
      await this.transactionsRepository.save(
        this.transactionsRepository.create({
          tenantId,

          membershipId:
            membership.id,

          creditsChange:
            remainingCredits ?? 0,

          description:
            'Initial credit allocation',
        }),
      );
    }

    return membership;
  }

  /** Ended studio memberships stay in tenant_users, so check the status. */
  private async assertActiveStudioMember(
    tenantId: string,
    userId: string,
  ) {
    const members: unknown[] =
      await this.membershipsRepository.manager.query(
        `SELECT 1 FROM tenant_users
         WHERE tenant_id = $1 AND user_id = $2 AND status = 'ACTIVE'`,
        [tenantId, userId],
      );

    if (members.length === 0) {
      throw new BadRequestException(
        'User is not an active member of this studio',
      );
    }
  }
}
