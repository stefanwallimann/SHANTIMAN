import { describe, it, expect, vi } from 'vitest';
import { StudioRolesController } from './studio-roles.controller.js';
import { StudioRolesService } from './studio-roles.service.js';

describe('StudioRolesController delegation', () => {
  it('forwards role assignment parameters', async () => {
    const assignRole = vi.fn().mockResolvedValue(undefined);
    const service = { assignRole } as unknown as StudioRolesService;
    const controller = new StudioRolesController(service);

    await controller.assignRole('tenant', 'owner', 'staff', 'role');

    expect(assignRole).toHaveBeenCalledWith(
      'tenant', 'owner', 'staff', 'role',
    );
  });

  it('forwards role revocation parameters', async () => {
    const revokeRole = vi.fn().mockResolvedValue(undefined);
    const service = { revokeRole } as unknown as StudioRolesService;
    const controller = new StudioRolesController(service);

    await controller.revokeRole('tenant', 'owner', 'staff', 'role');

    expect(revokeRole).toHaveBeenCalledWith(
      'tenant', 'owner', 'staff', 'role',
    );
  });
});
