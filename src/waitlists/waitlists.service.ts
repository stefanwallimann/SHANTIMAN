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
