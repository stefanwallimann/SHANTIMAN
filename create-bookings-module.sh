mkdir -p src/bookings/entities
mkdir -p src/bookings/dto

cat > src/bookings/entities/booking.entity.ts <<'EOF'
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('bookings')
export class Booking {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    name: 'session_id',
    type: 'uuid',
  })
  sessionId!: string;

  @Column({
    name: 'user_id',
    type: 'uuid',
  })
  userId!: string;

  @Column({
    name: 'status',
    default: 'BOOKED',
  })
  status!: string;

  @Column({
    name: 'booked_at',
    type: 'timestamp',
  })
  bookedAt!: Date;

  @Column({
    name: 'cancelled_at',
    type: 'timestamp',
    nullable: true,
  })
  cancelledAt?: Date;

  @Column({
    name: 'notes',
    type: 'text',
    nullable: true,
  })
  notes?: string;

  @CreateDateColumn({
    name: 'created_at',
  })
  createdAt!: Date;

  @UpdateDateColumn({
    name: 'updated_at',
  })
  updatedAt!: Date;
}
EOF

cat > src/bookings/dto/create-booking.dto.ts <<'EOF'
export class CreateBookingDto {
  tenantId!: string;

  sessionId!: string;

  userId!: string;

  notes?: string;
}
EOF

cat > src/bookings/bookings.service.ts <<'EOF'
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';

import { Repository } from 'typeorm';

import { Booking }
  from './entities/booking.entity.js';

import { CreateBookingDto }
  from './dto/create-booking.dto.js';

@Injectable()
export class BookingsService {
  constructor(
    @InjectRepository(Booking)
    private readonly bookingsRepository:
      Repository<Booking>,
  ) {}

  async findAll() {
    return this.bookingsRepository.find({
      order: {
        bookedAt: 'DESC',
      },
    });
  }

  async findOne(id: string) {
    return this.bookingsRepository.findOne({
      where: {
        id,
      },
    });
  }

  async create(
    createBookingDto: CreateBookingDto,
  ) {
    const booking =
      this.bookingsRepository.create({
        ...createBookingDto,
        status: 'BOOKED',
        bookedAt: new Date(),
      });

    return this.bookingsRepository.save(
      booking,
    );
  }

  async cancel(id: string) {
    const booking =
      await this.bookingsRepository.findOne({
        where: { id },
      });

    if (!booking) {
      return null;
    }

    booking.status = 'CANCELLED';
    booking.cancelledAt = new Date();

    return this.bookingsRepository.save(
      booking,
    );
  }
}
EOF

cat > src/bookings/bookings.controller.ts <<'EOF'
import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';

import { BookingsService }
  from './bookings.service.js';

import { CreateBookingDto }
  from './dto/create-booking.dto.js';

import { JwtAuthGuard }
  from '../auth/guards/jwt-auth.guard.js';

import { PermissionsGuard }
  from '../auth/guards/permissions.guard.js';

import { Permissions }
  from '../auth/decorators/permissions.decorator.js';

@Controller('bookings')
@UseGuards(
  JwtAuthGuard,
  PermissionsGuard,
)
export class BookingsController {
  constructor(
    private readonly bookingsService:
      BookingsService,
  ) {}

  @Permissions('bookings.read')
  @Get()
  async findAll() {
    return this.bookingsService.findAll();
  }

  @Permissions('bookings.read')
  @Get(':id')
  async findOne(
    @Param('id') id: string,
  ) {
    return this.bookingsService.findOne(id);
  }

  @Permissions('bookings.create')
  @Post()
  async create(
    @Body()
    createBookingDto: CreateBookingDto,
  ) {
    return this.bookingsService.create(
      createBookingDto,
    );
  }

  @Permissions('bookings.cancel')
  @Patch(':id/cancel')
  async cancel(
    @Param('id') id: string,
  ) {
    return this.bookingsService.cancel(id);
  }
}
EOF

cat > src/bookings/bookings.module.ts <<'EOF'
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Booking }
  from './entities/booking.entity.js';

import { BookingsController }
  from './bookings.controller.js';

import { BookingsService }
  from './bookings.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Booking,
    ]),
  ],

  controllers: [
    BookingsController,
  ],

  providers: [
    BookingsService,
  ],

  exports: [
    BookingsService,
  ],
})
export class BookingsModule {}
EOF

echo ""
echo "✅ Bookings module created"
echo ""
echo "Next:"
echo "1. Register Booking entity in app.module.ts"
echo "2. Register BookingsModule in app.module.ts"
echo ""
