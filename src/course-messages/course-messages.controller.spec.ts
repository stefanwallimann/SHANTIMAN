import { describe, it, expect, vi } from 'vitest';
import { CourseMessagesController } from './course-messages.controller.js';
import { LessonMessagesController } from './lesson-messages.controller.js';

describe('CourseMessages REST controller scopes', () => {
  it('passes null scope for course message', () => {
    const service = { get: vi.fn() };
    const controller = new CourseMessagesController(service as any);
    controller.get('tenant','course','message','user');
    expect(service.get).toHaveBeenCalledWith(
      'tenant','course','message','user',null,
    );
  });

  it('passes lesson scope for lesson message', () => {
    const service = { get: vi.fn() };
    const controller = new LessonMessagesController(service as any);
    controller.get('tenant','course','lesson','message','user');
    expect(service.get).toHaveBeenCalledWith(
      'tenant','course','message','user','lesson',
    );
  });
});
