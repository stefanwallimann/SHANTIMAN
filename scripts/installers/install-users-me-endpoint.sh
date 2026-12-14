#!/bin/bash
set -e

echo ""
echo "========================================"
echo "INSTALL USERS ME ENDPOINT"
echo "========================================"

CONTROLLER="src/users/users.controller.ts"
SPEC="src/users/users.controller.spec.ts"

cp "$CONTROLLER" "${CONTROLLER}.bak"
cp "$SPEC" "${SPEC}.bak"

python3 << 'PY'
from pathlib import Path

controller = Path("src/users/users.controller.ts")

text = controller.read_text()

text = text.replace(
"""import {
  Body,
  Controller,
  Get,
  Post,
  UseGuards,
} from '@nestjs/common';""",
"""import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';"""
)

marker = """  @UseGuards(
    JwtAuthGuard,
    PermissionsGuard,
  )
  @Permissions('users.read')
  @Get()
  async findAll() {
    return this.usersService.findAll();
  }
"""

replacement = marker + """

  @UseGuards(
    JwtAuthGuard,
  )
  @Get('me')
  async me(
    @Req() req: any,
  ) {
    return this.usersService.findById(
      req.user.userId,
    );
  }
"""

text = text.replace(marker, replacement)

controller.write_text(text)
PY

cat > "$SPEC" <<'EOF'
import { Test } from '@nestjs/testing';
import { vi } from 'vitest';

import { UsersController }
  from './users.controller.js';

import { UsersService }
  from './users.service.js';

describe('UsersController', () => {
  let controller: UsersController;

  let usersService: any;

  beforeEach(async () => {
    usersService = {
      findById: vi.fn(),
    };

    const module =
      await Test.createTestingModule({
        controllers: [
          UsersController,
        ],

        providers: [
          {
            provide: UsersService,
            useValue: usersService,
          },
        ],
      }).compile();

    controller =
      module.get(UsersController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it(
    'should return current user',
    async () => {

      usersService.findById
        .mockResolvedValue({
          id: 'user-1',
          email: 'user@test.ch',
        });

      const result =
        await controller.me({
          user: {
            userId: 'user-1',
          },
        });

      expect(
        usersService.findById,
      ).toHaveBeenCalledWith(
        'user-1',
      );

      expect(
        result.id,
      ).toBe('user-1');
    },
  );
});
EOF

echo ""
echo "========================================"
echo "FILES PATCHED"
echo "========================================"

echo "$CONTROLLER"
echo "$SPEC"

echo ""
echo "Run:"
echo ""
echo "npm run test"

