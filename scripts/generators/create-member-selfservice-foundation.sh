#!/bin/bash

set -e

python3 << 'PY'
from pathlib import Path

#
# UsersService
#

users = Path(
    "src/users/users.service.ts"
)

content = users.read_text()

if "async findById(" not in content:

    insert = """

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

"""

    content = content.replace(
        "  async findByEmail(",
        insert + "  async findByEmail("
    )

users.write_text(content)

#
# MembershipsService
#

memberships = Path(
    "src/memberships/memberships.service.ts"
)

content = memberships.read_text()

if "async findByUser(" not in content:

    insert = """

  async findByUser(
    tenantId: string,
    userId: string,
  ) {

    return this.membershipsRepository.find({
      where: {
        tenantId,
        userId,
      },

      order: {
        createdAt: 'DESC',
      },
    });
  }

"""

    content = content.replace(
        "  async findOne(",
        insert + "  async findOne("
    )

memberships.write_text(content)

#
# BookingsService
#

bookings = Path(
    "src/bookings/bookings.service.ts"
)

content = bookings.read_text()

if "async findByUser(" not in content:

    insert = """

  async findByUser(
    tenantId: string,
    userId: string,
  ) {

    return this.bookingsRepository.find({
      where: {
        tenantId,
        userId,
      },

      order: {
        bookedAt: 'DESC',
      },
    });
  }

"""

    content = content.replace(
        "  async findOne(",
        insert + "  async findOne("
    )

bookings.write_text(content)

print(
    "✅ Member self-service foundation created"
)
PY

