import { describe, it, expect, vi } from 'vitest';
import { CourseMessagesController } from './course-messages.controller.js';
import { LessonMessagesController } from './lesson-messages.controller.js';

describe('I3-B REST controller forwarding', () => {
  const dto = { subject: 'Hello', body: 'World' };

  function setup() {
    const service = {
      list: vi.fn(), create: vi.fn(), get: vi.fn(),
      update: vi.fn(), remove: vi.fn(),
      publish: vi.fn(), withdrawPublication: vi.fn(),
    };
    return {
      service,
      course: new CourseMessagesController(service as any),
      lesson: new LessonMessagesController(service as any),
    };
  }

  it('forwards all course routes with null scope', () => {
    const x = setup();
    x.course.list('t','c','u');
    x.course.create('t','c','u',dto);
    x.course.get('t','c','m','u');
    x.course.update('t','c','m','u',dto);
    x.course.remove('t','c','m','u');
    x.course.publish('t','c','m','u');
    x.course.withdraw('t','c','m','u');

    expect(x.service.list).toHaveBeenCalledWith('t','c',null,'u');
    expect(x.service.create).toHaveBeenCalledWith('t','c',null,'u',dto);
    expect(x.service.get).toHaveBeenCalledWith('t','c','m','u',null);
    expect(x.service.update).toHaveBeenCalledWith('t','c','m','u',dto,null);
    expect(x.service.remove).toHaveBeenCalledWith('t','c','m','u',null);
    expect(x.service.publish).toHaveBeenCalledWith('t','c','m','u',null);
    expect(x.service.withdrawPublication).toHaveBeenCalledWith('t','c','m','u',null);
  });

  it('forwards all lesson routes with lesson scope', () => {
    const x = setup();
    x.lesson.list('t','c','l','u');
    x.lesson.create('t','c','l','u',dto);
    x.lesson.get('t','c','l','m','u');
    x.lesson.update('t','c','l','m','u',dto);
    x.lesson.remove('t','c','l','m','u');
    x.lesson.publish('t','c','l','m','u');
    x.lesson.withdraw('t','c','l','m','u');

    expect(x.service.list).toHaveBeenCalledWith('t','c','l','u');
    expect(x.service.create).toHaveBeenCalledWith('t','c','l','u',dto);
    expect(x.service.get).toHaveBeenCalledWith('t','c','m','u','l');
    expect(x.service.update).toHaveBeenCalledWith('t','c','m','u',dto,'l');
    expect(x.service.remove).toHaveBeenCalledWith('t','c','m','u','l');
    expect(x.service.publish).toHaveBeenCalledWith('t','c','m','u','l');
    expect(x.service.withdrawPublication).toHaveBeenCalledWith('t','c','m','u','l');
  });
});
