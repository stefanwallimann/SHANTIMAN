#!/bin/bash

python3 << 'PY'
from pathlib import Path

file = Path("src/attendances/attendances.service.ts")

content = file.read_text()

old = """
  async complete(
    attendanceId: string,
    tenantId: string,
  ) {
    throw new Error(
      'Not implemented yet',
    );
  }
"""

new = """
  async complete(
    attendanceId: string,
    tenantId: string,
  ) {
    const attendance =
      await this.attendancesRepository.findOne({
        where: {
          id: attendanceId,
          tenantId,
        },
      });

    if (!attendance) {
      throw new NotFoundException(
        'Attendance not found',
      );
    }

    if (
      attendance.status ===
      AttendanceStatus.COMPLETED
    ) {
      throw new ConflictException(
        'Attendance already completed',
      );
    }

    if (
      attendance.status !==
      AttendanceStatus.CHECKED_IN
    ) {
      throw new BadRequestException(
        'Attendance must be checked in first',
      );
    }

    if (!attendance.membershipId) {
      throw new BadRequestException(
        'Membership required',
      );
    }

    const membership =
      await this.membershipsRepository.findOne({
        where: {
          id: attendance.membershipId,
          tenantId,
        },
      });

    if (!membership) {
      throw new NotFoundException(
        'Membership not found',
      );
    }

    if (
      membership.status !==
      MembershipStatus.ACTIVE
    ) {
      throw new BadRequestException(
        'Membership not active',
      );
    }

    if (
      membership.expiresAt &&
      membership.expiresAt < new Date()
    ) {
      throw new BadRequestException(
        'Membership expired',
      );
    }

    const product =
      await this.productsRepository.findOne({
        where: {
          id:
            membership.membershipProductId,
          tenantId,
        },
      });

    if (!product) {
      throw new NotFoundException(
        'Membership product not found',
      );
    }

    if (
      product.type ===
      MembershipProductType.FLEX_MEMBERSHIP
    ) {
      const usage =
        await this.getUsageCount(
          membership.id,
          tenantId,
          this.getCurrentMonthStart(),
        );

      if (
        usage >=
        (product.usageLimit ?? 0)
      ) {
        throw new BadRequestException(
          'Usage limit reached',
        );
      }
    }

    if (
      product.type ===
      MembershipProductType.CREDIT_PACK
    ) {
      if (
        !membership.remainingCredits ||
        membership.remainingCredits <= 0
      ) {
        throw new BadRequestException(
          'No credits remaining',
        );
      }

      membership.remainingCredits -= 1;

      await this.membershipsRepository.save(
        membership,
      );

      await this.transactionsRepository.save(
        this.transactionsRepository.create({
          tenantId,

          membershipId:
            membership.id,

          attendanceId:
            attendance.id,

          creditsChange: -1,

          description:
            'Attendance completed',
        }),
      );
    }

    attendance.status =
      AttendanceStatus.COMPLETED;

    attendance.completedAt =
      new Date();

    return this.attendancesRepository.save(
      attendance,
    );
  }
"""

if old not in content:
    raise SystemExit(
        "Stub complete() not found."
    )

content = content.replace(old, new)

file.write_text(content)

print("✅ complete() patched")
PY

