import { describe, it, expect, vi } from 'vitest';
import { LessonsController } from './lessons.controller.js';
import { LessonsService } from './lessons.service.js';

describe('LessonsController status endpoint', () => {
  it('delegates status change with tenant context', async () => {
    const service = {
      changeStatus: vi.fn().mockResolvedValue({ status: 'SCHEDULED' }),
    };

    const controller = new LessonsController(
      service as unknown as LessonsService,
    );

    await controller.changeStatus(
      'tenant-1',
      'course-1',
      'lesson-1',
      'user-1',
      { status: 'SCHEDULED' },
    );

    expect(service.changeStatus).toHaveBeenCalledWith(
      'tenant-1',
      'course-1',
      'lesson-1',
      'user-1',
      'SCHEDULED',
    );
  });
});
