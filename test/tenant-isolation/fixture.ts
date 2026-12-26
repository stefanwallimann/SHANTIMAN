import type { DataSource, EntityManager } from 'typeorm';

/**
 * Two studios with the same records. Every id is fixed, and every text of a
 * studio carries its marker, so that a leak shows up in any response.
 */
export type Studio = 'A' | 'B';

const KEYS = [
  'tenant', 'owner', 'staff', 'member', 'plain', 'applicant',
  'course', 'otherCourse', 'draftCourse',
  'lesson', 'pastLesson', 'cancelledLesson', 'seriesLesson', 'series',
  'approved', 'pending', 'ownPending', 'bothPending',
  'courseDraft', 'coursePublished', 'lessonDraft', 'lessonPublished',
  'product', 'membership', 'transaction',
  'role', 'freeRole', 'location', 'staffProfile', 'invitation',
  'ownerNotification', 'memberNotification', 'failedNotification', 'audit',
  'billingProduct', 'billingPurchase',
  'freeCourse', 'freeStaff', 'secondTrainer', 'managed',
] as const;
export type Key = (typeof KEYS)[number];

const uuid = (prefix: string, n: number) =>
  `${prefix}0000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

export const id = (studio: Studio, key: Key) =>
  uuid(studio === 'A' ? 'a' : 'b', KEYS.indexOf(key) + 1);

/** People without a studio of their own, or with the same role in both. */
export const PEOPLE = {
  bothOwner: uuid('c', 1),
  bothMember: uuid('c', 2),
  admin: uuid('c', 3),
  nobody: uuid('c', 4),
};

export const secret = (studio: Studio) => `SECRET-${studio}`;
/** Shown to every signed-in user through /studios. */
export const open = (studio: Studio) => `OPEN-${studio}`;

const ownIds = (studio: Studio) => KEYS.map(key => id(studio, key));

/** Everything of the studio that a session of another one must not see. */
export function findLeaks(text: string, studio: Studio): string[] {
  return [secret(studio), open(studio), ...ownIds(studio)]
    .filter(value => text.includes(value));
}

/** As above, for /studios: public texts and ids are allowed there. */
export function findSecretLeaks(text: string, studio: Studio): string[] {
  const publicKeys: Key[] = [
    'tenant', 'course', 'otherCourse', 'freeCourse', 'lesson', 'bothPending',
  ];
  const allowed = publicKeys.map(key => id(studio, key));
  return findLeaks(text, studio)
    .filter(value => value !== open(studio) && !allowed.includes(value));
}

const SYSTEM_DATA = new Set(['permissions', 'roles', 'role_permissions']);

async function insert(
  manager: EntityManager, table: string, row: Record<string, unknown>,
): Promise<void> {
  const columns = Object.keys(row);
  await manager.query(
    `INSERT INTO ${table} (${columns.map(name => `"${name}"`).join(', ')})
     VALUES (${columns.map((_, index) => `$${index + 1}`).join(', ')})`,
    Object.values(row),
  );
}

async function tableNames(source: DataSource | EntityManager) {
  const rows: Array<{ name: string }> = await source.query(
    `SELECT tablename AS name FROM pg_tables
     WHERE schemaname = 'public' ORDER BY tablename`,
  );
  return rows.map(({ name }) => name);
}

/** The content of all tables, to show that a request changed nothing. */
export async function snapshot(source: DataSource) {
  const content: Record<string, string> = {};
  for (const table of await tableNames(source)) {
    const [{ rows }] = await source.query(
      `SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text), '[]')
         ::text AS rows
       FROM "${table}" t`,
    );
    content[table] = rows;
  }
  return content;
}

/** Replaces all data except system roles and permissions. */
export async function seed(source: DataSource): Promise<void> {
  await source.transaction(async manager => {
    // Foreign keys are off for the cleanup only.
    await manager.query(`SET LOCAL session_replication_role = 'replica'`);
    for (const table of await tableNames(manager)) {
      if (!SYSTEM_DATA.has(table)) await manager.query(`DELETE FROM "${table}"`);
    }
    await manager.query(
      `DELETE FROM role_permissions
       WHERE role_id IN (SELECT id FROM roles WHERE tenant_id IS NOT NULL)`,
    );
    await manager.query('DELETE FROM roles WHERE tenant_id IS NOT NULL');
    await manager.query(`SET LOCAL session_replication_role = 'origin'`);

    const roles: Array<{ id: string; name: string }> = await manager.query(
      'SELECT id, name FROM roles',
    );
    const systemRole = new Map(roles.map(role => [role.name, role.id]));

    for (const [name, userId] of Object.entries(PEOPLE)) {
      await seedUser(manager, userId, name, 'Shared');
    }
    await insert(manager, 'user_roles', {
      usersId: PEOPLE.admin, rolesId: systemRole.get('SUPER_ADMIN'),
    });
    await seedStudio(manager, 'A', systemRole);
    await seedStudio(manager, 'B', systemRole);
  });
}

async function seedUser(
  manager: EntityManager, userId: string, name: string, lastName: string,
) {
  await insert(manager, 'users', {
    id: userId, email: `${name}-${lastName}@example.invalid`.toLowerCase(),
    passwordHash: 'not-a-real-login', firstName: name, lastName,
  });
}

async function seedStudio(
  manager: EntityManager, s: Studio, systemRole: Map<string, string>,
) {
  const own = (key: Key) => id(s, key);
  const tenant_id = own('tenant');
  const text = secret(s);
  const hours = (n: number) => new Date(Date.now() + n * 3_600_000);
  const add = (table: string, row: Record<string, unknown>) =>
    insert(manager, table, row);

  await add('tenants', {
    id: tenant_id, slug: `studio-${s.toLowerCase()}`, name: open(s),
    city: open(s), email: `${text}@example.invalid`, phone: text,
    is_active: true, onboarding_status: 'APPROVED',
  });
  await add('tenant_settings', { tenant_id });
  await add('tenant_locations', { id: own('location'), tenant_id, name: text });

  for (const key of [
    'owner', 'staff', 'freeStaff', 'secondTrainer', 'member', 'plain', 'applicant',
  ] as const) {
    await seedUser(manager, own(key), key, text);
  }
  const people: Array<[string, string, string | null]> = [
    [own('owner'), 'BUSINESS_OWNER', 'PRIMARY'],
    [PEOPLE.bothOwner, 'BUSINESS_OWNER', 'SECONDARY'],
    [own('staff'), 'STAFF_MEMBER', null],
    [own('freeStaff'), 'STAFF_MEMBER', null],
    [own('secondTrainer'), 'STAFF_MEMBER', null],
    [own('member'), 'MEMBER', null],
    [own('plain'), 'MEMBER', null],
    [PEOPLE.bothMember, 'MEMBER', null],
  ];
  for (const [user_id, role, owner_rank] of people) {
    await add('tenant_users', { tenant_id, user_id });
    await add('tenant_user_roles', {
      tenant_id, user_id, role_id: systemRole.get(role), owner_rank,
    });
  }
  // A person without login.
  await add('users', {
    id: own('managed'), firstName: 'managed', lastName: text,
    managed_by_tenant_id: tenant_id,
  });
  await add('tenant_users', { tenant_id, user_id: own('managed') });
  await add('tenant_user_roles', {
    tenant_id, user_id: own('managed'), role_id: systemRole.get('MEMBER'),
  });
  await add('studio_persons', {
    user_id: own('managed'), tenant_id, email: `${text}@example.invalid`,
    phone: text, street: text, zip_code: '6460', city: text, remarks: text,
    ahv_number: '7569217076985', health_insurer: text, insurance_number: text,
  });
  await add('user_details', {
    user_id: own('member'), phone: text, street: text, zip_code: '6460',
    city: text, ahv_number: '7569217076985', health_insurer: text,
    insurance_number: text,
  });
  await add('studio_persons', {
    user_id: own('member'), tenant_id, remarks: `${text} remarks`,
  });
  for (const key of ['role', 'freeRole'] as const) {
    await add('roles', {
      id: own(key), tenant_id, name: `${text} ${key}`, is_system_role: false,
    });
  }
  await add('tenant_user_roles', {
    tenant_id, user_id: own('staff'), role_id: own('role'),
  });
  await add('tenant_staff', {
    id: own('staffProfile'), tenant_id, user_id: own('staff'), display_name: text,
  });
  await add('tenant_invitations', {
    id: own('invitation'), tenant_id, email: `${text}@example.invalid`,
    role_id: systemRole.get('BUSINESS_OWNER'), token_hash: text,
    expires_at: hours(24), created_by: PEOPLE.admin,
  });

  for (const [key, status] of [
    ['course', 'PUBLISHED'], ['otherCourse', 'PUBLISHED'],
    ['freeCourse', 'PUBLISHED'], ['draftCourse', 'DRAFT'],
  ] as const) {
    await add('courses', {
      id: own(key), tenant_id, original_creator_id: own('owner'),
      responsible_trainer_id: own('staff'), status, remarks: text,
      title: status === 'DRAFT' ? text : open(s),
      default_location: status === 'DRAFT' ? text : open(s),
      default_duration_minutes: 60, default_capacity: 10,
      lesson_checkin_enabled: true,
    });
    await add('course_trainers', {
      tenant_id, course_id: own(key), user_id: own('staff'),
    });
  }
  const course_id = own('course');
  await add('course_trainers', {
    tenant_id, course_id, user_id: own('secondTrainer'),
  });

  for (const [key, status, startsIn] of [
    ['lesson', 'SCHEDULED', 48], ['pastLesson', 'SCHEDULED', -48],
    ['cancelledLesson', 'CANCELLED', 72], ['seriesLesson', 'DRAFT', 96],
  ] as const) {
    await add('lessons', {
      id: own(key), tenant_id, course_id, status, starts_at: hours(startsIn),
      recurrence_group_id: key === 'seriesLesson' ? own('series') : null,
      location_override: key === 'lesson' ? open(s) : text,
    });
    await add('lesson_trainers', {
      tenant_id, course_id, lesson_id: own(key), user_id: own('staff'),
    });
  }

  for (const [enrollmentId, course, user_id, status] of [
    [own('approved'), course_id, own('member'), 'APPROVED'],
    [undefined, course_id, PEOPLE.bothMember, 'APPROVED'],
    [own('pending'), course_id, own('applicant'), 'PENDING'],
    [own('ownPending'), own('otherCourse'), own('member'), 'PENDING'],
    [own('bothPending'), own('otherCourse'), PEOPLE.bothMember, 'PENDING'],
  ] as const) {
    await add('course_enrollments', {
      ...(enrollmentId && { id: enrollmentId }),
      tenant_id, course_id: course, user_id, status, decision_reason: text,
    });
  }
  for (const user_id of [own('member'), PEOPLE.bothMember]) {
    await add('lesson_checkins', {
      tenant_id, course_id, lesson_id: own('lesson'), user_id,
    });
  }
  await add('lesson_attendances', {
    tenant_id, course_id, lesson_id: own('pastLesson'),
    user_id: own('plain'), status: 'PRESENT',
  });
  await add('lesson_trainer_attendances', {
    tenant_id, lesson_id: own('pastLesson'), user_id: own('staff'),
  });

  for (const [key, lesson_id, status] of [
    ['courseDraft', null, 'DRAFT'], ['coursePublished', null, 'PUBLISHED'],
    ['lessonDraft', own('lesson'), 'DRAFT'],
    ['lessonPublished', own('lesson'), 'PUBLISHED'],
  ] as const) {
    await add('course_messages', {
      id: own(key), tenant_id, course_id, lesson_id, status,
      author_user_id: own('owner'), subject: text, body: text,
      published_at: status === 'PUBLISHED' ? new Date() : null,
    });
  }

  await add('membership_products', {
    id: own('product'), tenant_id, name: text, type: 'CREDIT_PACK', credits: 5,
  });
  await add('memberships', {
    id: own('membership'), tenant_id, user_id: own('member'), status: 'ACTIVE',
    membership_product_id: own('product'), starts_at: hours(-24),
    expires_at: hours(24), remaining_credits: 2,
  });
  await add('membership_transactions', {
    id: own('transaction'), tenant_id, membership_id: own('membership'),
    credits_change: 2, description: text,
  });
  for (const [key, user, status] of [
    ['ownerNotification', 'owner', 'PENDING'],
    ['memberNotification', 'member', 'SENT'],
    ['failedNotification', 'member', 'FAILED'],
  ] as const) {
    await add('notifications', {
      id: own(key), tenant_id, user_id: own(user), status,
      type: 'LOW_CREDITS', title: text, message: text,
    });
  }
  await add('audit_logs', {
    id: own('audit'), tenant_id, user_id: own('member'), action: text,
  });
  await add('billing_products', {
    id: own('billingProduct'), tenant_id, name: text, price_amount: 10,
    type: 'MEMBERSHIP', membership_product_id: own('product'),
  });
  await add('billing_purchases', {
    id: own('billingPurchase'), tenant_id, user_id: own('member'),
    billing_product_id: own('billingProduct'), status: 'PENDING',
    purchase_date: new Date(),
  });
}
