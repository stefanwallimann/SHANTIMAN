import {
  Injectable,
} from '@nestjs/common';

import {
  InjectRepository,
} from '@nestjs/typeorm';

import {
  Repository,
} from 'typeorm';

import {
  Waitlist,
} from './entities/waitlist.entity.js';

import {
  CreateWaitlistDto,
} from './dto/create-waitlist.dto.js';

@Injectable()
export class WaitlistsService {

  constructor(
    @InjectRepository(
      Waitlist,
    )
    private readonly repository:
      Repository<Waitlist>,
  ) {}

  async findBySession(
    sessionId: string,
    tenantId: string,
  ) {
    return this.repository.find({
      where: {
        sessionId,
        tenantId,
      },

      order: {
        position: 'ASC',
      },
    });
  }




  async findByUser(
    tenantId: string,
    userId: string,
  ) {
    return this.repository.find({
      where: {
        tenantId,
        userId,
      },

      order: {
        createdAt: 'DESC',
      },
    });
  }

  async removeOwn(
    id: string,
    tenantId: string,
    userId: string,
  ) {
    if (!id || !tenantId || !userId) {
      throw new Error('Missing authenticated context');
    }

    const result = await this.repository.delete({
      id,
      tenantId,
      userId,
    });

    if (!result.affected) {
      return null;
    }

    return {
      deleted: true,
    };
  }

  async remove(
    id: string,
    tenantId: string,
  ) {

    const entry =
      await this.repository.findOne({
        where: {
          id,
          tenantId,
        },
      });

    if (!entry) {
      return null;
    }

    await this.repository.delete(
      id,
    );

    return {
      deleted: true,
    };
  }

  async createOwn(
    sessionId: string,
    tenantId: string,
    userId: string,
  ) {
    if (!sessionId || !tenantId || !userId) {
      throw new Error('Missing authenticated context');
    }

    return this.create(
      {
        sessionId,
        userId,
      },
      tenantId,
    );
  }

  async create(
    dto: CreateWaitlistDto,
    tenantId: string,
  ) {

    const count =
      await this.repository.count({
        where: {
          tenantId,
          sessionId:
            dto.sessionId,
        },
      });

    const entry =
      this.repository.create({

        tenantId,

        sessionId:
          dto.sessionId,

        userId:
          dto.userId,

        position:
          count + 1,
      });

    return this.repository.save(
      entry,
    );
  }


}
