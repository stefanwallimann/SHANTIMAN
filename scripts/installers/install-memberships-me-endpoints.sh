#!/bin/bash
set -e

echo ""
echo "========================================"
echo "INSTALL MEMBERSHIPS ME ENDPOINTS"
echo "========================================"

CONTROLLER="src/memberships/memberships.controller.ts"
SERVICE_SPEC="src/memberships/memberships.service.spec.ts"

cp "$CONTROLLER" "${CONTROLLER}.bak"
cp "$SERVICE_SPEC" "${SERVICE_SPEC}.bak"

python3 << 'PY'
from pathlib import Path

controller = Path(
    "src/memberships/memberships.controller.ts"
)

text = controller.read_text()

if "@Req()" not in text:
    text = text.replace(
"""  Body,
  Controller,
  Get,
  Param,
  Post,
  UseGuards,
  ValidationPipe,""",
"""  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
  ValidationPipe,"""
    )

marker = """  @Permissions('settings.manage')
  @Get(':id/transactions')
"""

insert = """
  @Get('me')
  async findMyMemberships(
    @Req() req: any,
  ) {
    return this.service.findByUser(
      req.user.tenantId,
      req.user.userId,
    );
  }

  @Get('me/transactions')
  async findMyTransactions(
    @Req() req: any,
  ) {

    const memberships =
      await this.service.findByUser(
        req.user.tenantId,
        req.user.userId,
      );

    if (!memberships.length) {
      return [];
    }

    return this.service.findTransactions(
      memberships[0].id,
      req.user.tenantId,
    );
  }

""" + marker

text = text.replace(marker, insert)

controller.write_text(text)
PY

python3 << 'PY'
from pathlib import Path

spec = Path(
    "src/memberships/memberships.service.spec.ts"
)

text = spec.read_text()

if "findByUser returns memberships" not in text:

    marker = """    it(
      'create creates period membership',
"""

    insertion = """
    it(
      'findByUser returns memberships',
      async () => {

        membershipsRepository.find
          .mockResolvedValue([
            {
              id: 'm1',
            },
          ]);

        const result =
          await service.findByUser(
            'tenant-1',
            'user-1',
          );

        expect(
          membershipsRepository.find,
        ).toHaveBeenCalled();

        expect(
          result.length,
        ).toBe(1);
      },
    );

""" + marker

    text = text.replace(marker, insertion)

spec.write_text(text)
PY

echo ""
echo "========================================"
echo "PATCHED"
echo "========================================"

echo "$CONTROLLER"
echo "$SERVICE_SPEC"

echo ""
echo "Run:"
echo ""
echo "npm run test"

