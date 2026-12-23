import { describe, it, expect, vi } from 'vitest';
import { CoursesController } from './courses.controller.js';
import { CoursesService } from './courses.service.js';

describe('CoursesController status endpoint', () => {
  it('delegates status change with tenant context', async () => {
    const service = {
      changeStatus: vi.fn().mockResolvedValue({ status: 'PUBLISHED' }),
    };

    const controller = new CoursesController(
      service as unknown as CoursesService,
    );

    await controller.changeStatus(
      'tenant-1',
      'course-1',
      'user-1',
      { status: 'PUBLISHED' },
    );

    expect(service.changeStatus).toHaveBeenCalledWith(
      'tenant-1',
      'course-1',
      'user-1',
      'PUBLISHED',
    );
  });
});
