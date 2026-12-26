import type { Key } from './fixture.js';

type Pick = (key: Key) => string;

/** A route that works on the data of the studio in the session. */
export interface StudioRoute {
  route: string;
  actor: 'owner' | 'member';
  params: Record<string, Key>;
  body?: (pick: Pick) => object;
  /** Foreign ids give an empty success instead of an error. */
  emptyForForeign?: boolean;
  /** Does not work with own ids either, and answers with this status. */
  broken?: { status: number; reason: string };
  /** SQL that prepares the seeded data of both studios. */
  prepare?: string;
}

const studio = (
  actor: StudioRoute['actor'], route: string,
  params: StudioRoute['params'] = {}, body?: StudioRoute['body'],
  options: Partial<StudioRoute> = {},
): StudioRoute => ({ actor, route, params, body, ...options });

const owner = studio.bind(null, 'owner');
const member = studio.bind(null, 'member');

const startsAt = '2035-01-01T10:00:00.000Z';
const course = { courseId: 'course' } as const;
const lesson = { ...course, lessonId: 'lesson' } as const;
const past = { ...course, lessonId: 'pastLesson' } as const;
const series = { ...course, groupId: 'series' } as const;
const message = { subject: 'New', body: 'New' };
const person = {
  firstName: 'New', lastName: 'Person', email: 'new@example.invalid',
  phone: '041 000 00 00', street: 'Weg 1', zipCode: '6460', city: 'Altdorf',
};
const empty = { emptyForForeign: true };
const billing = {
  broken: { status: 500, reason: 'billing entities are not in AppModule' },
};
const noValidation = {
  broken: { status: 400, reason: 'the DTO has no validation decorators' },
};
const noSecondary =
  `DELETE FROM tenant_user_roles WHERE owner_rank = 'SECONDARY'`;
const plainIsSecondary = `${noSecondary};
  INSERT INTO tenant_user_roles (tenant_id, user_id, role_id, owner_rank)
  SELECT tu.tenant_id, tu.user_id, r.id, 'SECONDARY'
  FROM tenant_users tu
  INNER JOIN users u ON u.id = tu.user_id AND u."firstName" = 'plain'
  INNER JOIN roles r ON r.name = 'BUSINESS_OWNER' AND r.is_system_role`;

export const STUDIO_ROUTES: StudioRoute[] = [
  owner('GET /studio-roles'),
  owner('POST /studio-roles', {}, () => ({ name: 'New role' })),
  owner('GET /studio-roles/:roleId', { roleId: 'role' }),
  owner('PATCH /studio-roles/:roleId', { roleId: 'role' }, () => ({ name: 'New' })),
  owner('DELETE /studio-roles/:roleId', { roleId: 'freeRole' }),
  owner('GET /studio-roles/:roleId/permissions', { roleId: 'role' }),
  owner('PUT /studio-roles/:roleId/permissions', { roleId: 'role' },
    () => ({ permissionIds: [] })),
  owner('GET /studio-roles/users/:userId', { userId: 'staff' }, undefined, empty),
  owner('POST /studio-roles/users/:userId/:roleId',
    { userId: 'staff', roleId: 'freeRole' }),
  owner('DELETE /studio-roles/users/:userId/:roleId',
    { userId: 'staff', roleId: 'role' }),

  owner('POST /courses', {},
    () => ({ title: 'New', defaultDurationMinutes: 60, defaultCapacity: 5 })),
  owner('GET /courses'),
  owner('GET /courses/managed'),
  owner('GET /courses/:courseId', course),
  owner('PATCH /courses/:courseId', course, () => ({ title: 'New' })),
  owner('PATCH /courses/:courseId/status', course, () => ({ status: 'CANCELLED' })),
  owner('GET /courses/:courseId/enrollments', course),
  owner('GET /courses/:courseId/enrollments/candidates', course),
  member('POST /courses/:courseId/enrollments', { courseId: 'freeCourse' }),
  member('PATCH /courses/:courseId/enrollments/:id/withdraw',
    { courseId: 'otherCourse', id: 'ownPending' }),
  owner('PATCH /courses/:courseId/enrollments/:id/approve',
    { ...course, id: 'pending' }),
  owner('PATCH /courses/:courseId/enrollments/:id/reject',
    { ...course, id: 'pending' }, () => ({ reason: 'No' })),
  owner('POST /courses/:courseId/enrollments/manual', course,
    pick => ({ userId: pick('plain') })),
  owner('PATCH /courses/:courseId/enrollments/:id/end',
    { ...course, id: 'approved' }),
  owner('GET /courses/:courseId/trainers', course),
  owner('GET /courses/:courseId/trainers/candidates', course),
  owner('POST /courses/:courseId/trainers', course,
    pick => ({ userId: pick('freeStaff') })),
  owner('DELETE /courses/:courseId/trainers/:userId',
    { ...course, userId: 'secondTrainer' }),
  owner('PATCH /courses/:courseId/responsibility', course,
    pick => ({ userId: pick('owner') })),

  owner('GET /studio-dashboard/figures'),
  owner('GET /studio-dashboard/today'),
  owner('GET /studio-dashboard/requests'),

  owner('GET /studio-owners'),
  owner('POST /studio-owners/secondary', {}, pick => ({ userId: pick('plain') }),
    { prepare: noSecondary }),
  owner('DELETE /studio-owners/secondary'),
  owner('PATCH /studio-owners/primary', {}, pick => ({ userId: pick('plain') }),
    { prepare: plainIsSecondary }),
  owner('GET /studio-staff'),
  owner('POST /studio-staff', {}, pick => ({ userId: pick('plain') })),
  owner('DELETE /studio-staff/:userId', { userId: 'staff' }),
  owner('GET /studio-members'),
  owner('DELETE /studio-members/:userId', { userId: 'member' }),
  owner('POST /studio-members/persons', {}, () => person),
  owner('GET /studio-members/persons/:userId', { userId: 'managed' }),
  owner('PUT /studio-members/persons/:userId', { userId: 'managed' }, () => person),
  owner('PUT /studio-members/:userId/remarks', { userId: 'member' },
    () => ({ remarks: 'New' })),
  owner('GET /users'),

  owner('POST /courses/:courseId/lessons', course, () => ({ startsAt })),
  owner('GET /courses/:courseId/lessons', course),
  owner('GET /courses/:courseId/lessons/:lessonId', lesson),
  owner('PATCH /courses/:courseId/lessons/:lessonId', lesson,
    () => ({ locationOverride: 'New' })),
  owner('PATCH /courses/:courseId/lessons/:lessonId/status', lesson,
    () => ({ status: 'CANCELLED' })),
  owner('POST /courses/:courseId/lessons/series', course,
    () => ({ startsAt, count: 2 })),
  owner('PATCH /courses/:courseId/lessons/series/:groupId', series,
    () => ({ locationOverride: 'New' }), empty),
  owner('PATCH /courses/:courseId/lessons/series/:groupId/release', series,
    undefined, empty),
  owner('PATCH /courses/:courseId/lessons/series/:groupId/selected', series,
    pick => ({ lessonIds: [pick('seriesLesson')], locationOverride: 'New' }), empty),
  owner('GET /courses/:courseId/lessons/:lessonId/checkins', lesson),
  member('POST /courses/:courseId/lessons/:lessonId/checkin', lesson),
  member('POST /courses/:courseId/lessons/:lessonId/checkin/withdraw', lesson),
  owner('GET /courses/:courseId/lessons/:lessonId/attendances', past),
  owner('POST /courses/:courseId/lessons/:lessonId/attendance/:userId',
    { ...past, userId: 'member' }, () => ({ status: 'PRESENT' })),
  owner('PATCH /courses/:courseId/lessons/:lessonId/attendance/:userId',
    { ...past, userId: 'plain' }, () => ({ status: 'ABSENT' })),
  owner('POST /courses/:courseId/lessons/:lessonId/replacement',
    { ...course, lessonId: 'cancelledLesson' }, () => ({ startsAt })),
  owner('GET /courses/:courseId/lesson-trainers', course),
  owner('PUT /courses/:courseId/lesson-trainers', course,
    pick => ({ lessonIds: [pick('lesson')], userIds: [pick('staff')] })),
  owner('POST /courses/:courseId/lesson-conflicts', course,
    pick => ({ lessonIds: [pick('lesson')], trainerIds: [pick('staff')] }), empty),
  owner('GET /courses/:courseId/lessons/:lessonId/trainer-attendances', past),
  owner('PUT /courses/:courseId/lessons/:lessonId/trainer-attendances/:userId',
    { ...lesson, userId: 'staff' }),
  owner('DELETE /courses/:courseId/lessons/:lessonId/trainer-attendances/:userId',
    { ...past, userId: 'staff' }, undefined, empty),

  owner('GET /courses/:courseId/messages', course),
  owner('GET /courses/:courseId/messages/all', course),
  owner('POST /courses/:courseId/messages', course, () => message),
  owner('GET /courses/:courseId/messages/:messageId',
    { ...course, messageId: 'courseDraft' }),
  owner('PATCH /courses/:courseId/messages/:messageId',
    { ...course, messageId: 'courseDraft' }, () => message),
  owner('DELETE /courses/:courseId/messages/:messageId',
    { ...course, messageId: 'courseDraft' }),
  owner('PATCH /courses/:courseId/messages/:messageId/publish',
    { ...course, messageId: 'courseDraft' }),
  owner('PATCH /courses/:courseId/messages/:messageId/withdraw',
    { ...course, messageId: 'coursePublished' }),
  owner('GET /courses/:courseId/lessons/:lessonId/messages', lesson),
  owner('POST /courses/:courseId/lessons/:lessonId/messages', lesson, () => message),
  owner('GET /courses/:courseId/lessons/:lessonId/messages/:messageId',
    { ...lesson, messageId: 'lessonDraft' }),
  owner('PATCH /courses/:courseId/lessons/:lessonId/messages/:messageId',
    { ...lesson, messageId: 'lessonDraft' }, () => message),
  owner('DELETE /courses/:courseId/lessons/:lessonId/messages/:messageId',
    { ...lesson, messageId: 'lessonDraft' }),
  owner('PATCH /courses/:courseId/lessons/:lessonId/messages/:messageId/publish',
    { ...lesson, messageId: 'lessonDraft' }),
  owner('PATCH /courses/:courseId/lessons/:lessonId/messages/:messageId/withdraw',
    { ...lesson, messageId: 'lessonPublished' }),

  owner('GET /tenants/me'),
  owner('PATCH /tenants/me', {}, () => ({ city: 'New' })),

  owner('GET /membership-products'),
  owner('GET /membership-products/:id', { id: 'product' }, undefined, empty),
  owner('POST /membership-products', {},
    () => ({ name: 'New', type: 'CREDIT_PACK', price: 1, currency: 'CHF' }), noValidation),
  owner('GET /memberships'),
  member('GET /memberships/me'),
  member('GET /memberships/me/transactions'),
  owner('GET /memberships/:id/transactions', { id: 'membership' }),
  owner('GET /memberships/:id', { id: 'membership' }, undefined, empty),
  owner('POST /memberships/:id/adjust-credits', { id: 'membership' },
    () => ({ creditsChange: 1, reason: 'Test' })),
  owner('POST /memberships', {}, pick => ({
    userId: pick('plain'), membershipProductId: pick('product'), startsAt,
  })),

  owner('GET /notifications/stats'),
  owner('GET /notifications/recent'),
  owner('GET /notifications/pending'),
  owner('GET /notifications/failed'),
  owner('GET /notifications/by-type'),
  owner('PATCH /notifications/process'),

  owner('POST /billing/purchases', {}, pick => ({
    billingProductId: pick('billingProduct'), userId: pick('member'),
  }), billing),
  owner('PATCH /billing/purchases/:id/complete-and-process',
    { id: 'billingPurchase' }, undefined, billing),
  owner('PATCH /billing/purchases/:id/complete',
    { id: 'billingPurchase' }, undefined, billing),
  owner('POST /billing/products', {}, () => ({}), noValidation),
  owner('GET /billing/products', {}, undefined, billing),
  owner('GET /billing/products/active', {}, undefined, billing),
  owner('GET /billing/products/:id', { id: 'billingProduct' }, undefined, billing),
  owner('PATCH /billing/products/:id', { id: 'billingProduct' }, () => ({}),
    noValidation),
  owner('GET /billing/purchases', {}, undefined, billing),
  owner('GET /billing/purchases/:id/details',
    { id: 'billingPurchase' }, undefined, billing),
  owner('GET /billing/purchases/:id', { id: 'billingPurchase' }, undefined, billing),
  owner('PATCH /billing/products/:id/deactivate',
    { id: 'billingProduct' }, undefined, billing),

  member('GET /me/studio'),
  member('GET /me/profile'),
  member('GET /me/memberships'),
  member('GET /me/course-enrollments'),
  member('GET /me/lesson-checkins'),
  member('GET /me/lesson-attendances'),
  member('GET /me/notifications'),
];

/** Platform routes: every studio session is rejected. */
export const PLATFORM_ROUTES = [
  'GET /auth/admin',
  'POST /tenants/invitations',
  'POST /tenants',
  'GET /tenants',
  'PATCH /tenants/:id/status',
  'PATCH /tenants/:id/self-service',
  'PATCH /tenants/:id/approval',
  'PATCH /tenants/:id',
  'GET /tenants/:id',
  'GET /tenants/:id/settings',
  'GET /tenants/:id/locations',
  'POST /reminders/run-expiring',
  'POST /reminders/run-low-credits',
  'GET /platform-settings',
  'PATCH /platform-settings',
];

/** Routes across studios that have their own tests in the spec. */
export const CROSS_STUDIO_ROUTES = [
  'GET /auth/studios',
  'POST /auth/studio',
  'GET /studios',
  'GET /studios/:studioId',
  'GET /studios/:studioId/courses/:courseId',
  'POST /studios/:studioId/courses/:courseId/enrollments',
  'PATCH /studios/:studioId/courses/:courseId/enrollments/:id/withdraw',
  'GET /account/enrollments',
  'GET /account/memberships/:studioId',
  'DELETE /account/memberships/:studioId',
  'GET /notifications/mine',
  'GET /notifications/mine/unread-count',
  'PATCH /notifications/mine/read',
  'PATCH /notifications/:id/read',
  'GET /me/export',
  'DELETE /me/account',
  'GET /users/me',
  'PATCH /users/me',
  'GET /auth/profile',
  'GET /studio-registration',
  'POST /studio-registration',
];

/** Public routes without studio data in the request or the response. */
export const PUBLIC_ROUTES = [
  'GET /',
  'POST /auth/login',
  'POST /registration',
  'GET /verify-email/:token',
  'POST /password-reset/request',
  'POST /password-reset/complete',
  'GET /tenant-registration/validate',
  'POST /tenant-registration/complete',
];
