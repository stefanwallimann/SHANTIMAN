import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { NestFactory } from '@nestjs/core';
import { DataSource } from 'typeorm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import {
  findLeaks, findSecretLeaks, id, type Key, PEOPLE, secret, seed, snapshot,
  type Studio,
} from './fixture.js';
import {
  CROSS_STUDIO_ROUTES, PLATFORM_ROUTES, PUBLIC_ROUTES, STUDIO_ROUTES,
  type StudioRoute,
} from './routes.js';

/**
 * Keeps two studios apart, over HTTP against the whole application.
 *
 * Every route must be listed in routes.ts, so a new endpoint fails this test
 * until it is covered. Runs only with SHANTIMAN_ISOLATION_DB, a database of
 * its own that holds the schema, system roles and permissions. The test
 * deletes everything else in it. create-db.sh creates one and prints how to
 * run the test.
 */
const database = process.env.SHANTIMAN_ISOLATION_DB;
const SAFE_NAME = /^shantiman_isolation_it_[0-9]{8}_[0-9]{6}$/;

interface Response { status: number; text: string }

describe.skipIf(!database)('tenant isolation', () => {
  let app: INestApplication;
  let db: DataSource;
  let jwt: JwtService;
  let base: string;

  beforeAll(async () => {
    if (!SAFE_NAME.test(database!)) throw new Error('Untrusted test database');
    // Set before AppModule is loaded; .env does not override it.
    process.env.DB_NAME = database;
    const { AppModule } = await import('../../src/app.module.js');
    app = await NestFactory.create(AppModule, { logger: false });
    db = app.get(DataSource);
    const [{ name }] = await db.query('SELECT current_database() AS name');
    if (name !== database) throw new Error('Connected to the wrong database');

    app.useGlobalPipes(new ValidationPipe({
      whitelist: true, transform: true, forbidNonWhitelisted: true,
    }));
    await app.listen(0, '127.0.0.1');
    base = await app.getUrl();
    jwt = app.get(JwtService, { strict: false });
  }, 60_000);

  afterAll(async () => { await app?.close(); });

  beforeEach(async () => { await seed(db); });

  async function call(
    route: string, session: { sub: string; tenantId: string | null },
    params: Record<string, string> = {}, body?: object,
  ): Promise<Response> {
    const [method, pattern] = route.split(' ');
    const path = pattern.replace(/:(\w+)/g, (_, name: string) => params[name]);
    const response = await fetch(base + path, {
      method,
      headers: {
        authorization: `Bearer ${await jwt.signAsync(session)}`,
        ...(body && { 'content-type': 'application/json' }),
      },
      body: body && JSON.stringify(body),
    });
    return { status: response.status, text: await response.text() };
  }

  const NAMED_ROUTES = STUDIO_ROUTES.map(item => [item.route, item] as const);

  const inStudio = (sub: string, studio: Studio = 'A') =>
    ({ sub, tenantId: id(studio, 'tenant') });

  /** Calls a studio route; `foreign` names the ids to take from studio B. */
  async function callStudioRoute(
    { route, params, body }: StudioRoute,
    session: { sub: string; tenantId: string | null }, foreign: Key[] = [],
  ) {
    const pick = (key: Key) => {
      // The withdrawn request must belong to the person who calls.
      const actual = key === 'ownPending' && session.sub === PEOPLE.bothMember
        ? 'bothPending' : key;
      return id(foreign.includes(key) ? 'B' : 'A', actual);
    };
    return call(
      route, session,
      Object.fromEntries(
        Object.entries(params).map(([name, key]) => [name, pick(key)]),
      ),
      body?.(pick),
    );
  }

  function keysOf({ params, body }: StudioRoute): Key[] {
    const keys = new Set(Object.values(params));
    body?.(key => { keys.add(key); return key; });
    return [...keys];
  }

  it('covers every route of the application', () => {
    const router = app.getHttpAdapter().getInstance().router as {
      stack: Array<{ route?: { path: string; methods: Record<string, boolean> } }>;
    };
    const actual = router.stack.flatMap(({ route }) => route
      ? Object.keys(route.methods).map(m => `${m.toUpperCase()} ${route.path}`)
      : []);
    const listed = [
      ...STUDIO_ROUTES.map(({ route }) => route),
      ...PLATFORM_ROUTES, ...CROSS_STUDIO_ROUTES, ...PUBLIC_ROUTES,
    ];
    expect(actual.length).toBeGreaterThan(100);
    expect([...listed].sort()).toEqual([...actual].sort());
  });

  describe('with own ids', () => {
    it.each(NAMED_ROUTES)('%s shows nothing of the other studio', async (_, item) => {
      if (item.prepare) await db.query(item.prepare);
      const before = await snapshot(db);
      const { status, text } =
        await callStudioRoute(item, inStudio(id('A', item.actor)));

      if (item.broken) {
        // Remove `broken` in routes.ts as soon as the route works.
        expect(status, text).toBe(item.broken.status);
      } else {
        expect(status, text).toBeLessThan(300);
      }
      expect(findLeaks(text, 'B')).toEqual([]);
      expect(rowsOf('B', await snapshot(db))).toEqual(rowsOf('B', before));
    });

    it.each(NAMED_ROUTES)(
      '%s stays in the studio of the session for a person in both',
      async (_, item) => {
        const person =
          item.actor === 'owner' ? PEOPLE.bothOwner : PEOPLE.bothMember;
        const before = await snapshot(db);
        const { text } = await callStudioRoute(item, inStudio(person));
        expect(findLeaks(text, 'B')).toEqual([]);
        expect(rowsOf('B', await snapshot(db))).toEqual(rowsOf('B', before));
      },
    );
  });

  describe('with ids of the other studio', () => {
    const cases = STUDIO_ROUTES.flatMap(item => {
      const keys = keysOf(item);
      const variants = keys.map(key => [key]);
      if (keys.length > 1) variants.push(keys);
      return variants.flatMap(foreign => (['single', 'both'] as const).map(
        person => [
          `${item.route} [${foreign.join(', ')}] as ${item.actor}, ${person}`,
          { item, foreign, person },
        ] as const,
      ));
    });

    it.each(cases)('%s', async (_, { item, foreign, person }) => {
      if (item.prepare) await db.query(item.prepare);
      const both = item.actor === 'owner' ? PEOPLE.bothOwner : PEOPLE.bothMember;
      const session =
        inStudio(person === 'both' ? both : id('A', item.actor));
      const before = await snapshot(db);
      const { status, text } = await callStudioRoute(item, session, foreign);

      expect(findLeaks(text, 'B')).toEqual([]);
      expect(await snapshot(db)).toEqual(before);
      if (item.broken) return;
      if (item.emptyForForeign && status < 300) {
        expect(['', '0', '[]', 'null']).toContain(text);
      } else {
        expect(status, text).toBeGreaterThanOrEqual(400);
        expect(status, text).toBeLessThan(500);
      }
    });
  });

  describe('without a studio in the session', () => {
    it.each(NAMED_ROUTES)('%s rejects everyone', async (_, item) => {
      const before = await snapshot(db);
      for (const sub of [PEOPLE.admin, PEOPLE.nobody, id('A', item.actor)]) {
        const { status, text } =
          await callStudioRoute(item, { sub, tenantId: null });
        expect(findLeaks(text, 'A')).toEqual([]);
        expect(findLeaks(text, 'B')).toEqual([]);
        expect([401, 403], `${sub}: ${status} ${text}`).toContain(status);
      }
      expect(await snapshot(db)).toEqual(before);
    });
  });

  it.each(NAMED_ROUTES.filter(([route]) => !route.startsWith('GET')))(
    '%s changes nothing in an inactive studio', async (_, item) => {
      await db.query('UPDATE tenants SET is_active = false');
      const before = await snapshot(db);
      const { status, text } =
        await callStudioRoute(item, inStudio(id('A', item.actor)));
      expect(status, text).toBe(403);
      expect(await snapshot(db)).toEqual(before);
    },
  );

  it.each(PLATFORM_ROUTES)('%s rejects studio sessions', async route => {
    const before = await snapshot(db);
    for (const studio of ['A', 'B'] as const) {
      const { status, text } = await call(
        route, inStudio(id('A', 'owner')), { id: id(studio, 'tenant') },
        route.startsWith('GET') ? undefined : {},
      );
      expect(status, text).toBe(403);
      expect(findLeaks(text, studio)).toEqual([]);
    }
    expect(await snapshot(db)).toEqual(before);
  });

  describe('people without login', () => {
    const owner = inStudio(id('A', 'owner'));
    const managed = { userId: id('A', 'managed') };
    const inCourse = { courseId: id('A', 'course') };

    it('records, shows and changes a person', async () => {
      const values = {
        firstName: ' Lea ', lastName: 'Muster', email: 'lea@example.invalid',
        phone: '+41 41 000 00 00', street: 'Weg 1', zipCode: '6460',
        city: 'Altdorf', ahvNumber: '756.9217.0769.85', remarks: ' ',
      };
      const created =
        await call('POST /studio-members/persons', owner, {}, values);
      expect(created.status, created.text).toBe(201);
      const { userId } = JSON.parse(created.text) as { userId: string };
      const show = async () => JSON.parse((await call(
        'GET /studio-members/persons/:userId', owner, { userId },
      )).text) as object;
      expect(await show()).toMatchObject({
        userId, firstName: 'Lea', ahvNumber: '7569217076985', remarks: null,
        healthInsurer: null,
      });

      const { ahvNumber: _ahvNumber, ...rest } = values;
      const changed = await call(
        'PUT /studio-members/persons/:userId', owner, { userId },
        { ...rest, city: 'Zug', healthInsurer: 'Kasse' },
      );
      expect(changed.status, changed.text).toBe(204);
      expect(await show()).toMatchObject({
        city: 'Zug', healthInsurer: 'Kasse', ahvNumber: null,
      });

      const list = (await call('GET /studio-members', owner)).text;
      expect(JSON.parse(list)).toContainEqual(expect.objectContaining({
        userId, email: 'lea@example.invalid', hasLogin: false, hasDetails: true,
      }));
      // Insurance data only in the record itself.
      expect(list).not.toContain('Kasse');
    });

    it('takes part in courses, without notifications', async () => {
      const added = await call(
        'POST /courses/:courseId/enrollments/manual', owner, inCourse, managed,
      );
      expect(added.status, added.text).toBe(201);
      const present = await call(
        'POST /courses/:courseId/lessons/:lessonId/attendance/:userId', owner,
        { ...inCourse, lessonId: id('A', 'pastLesson'), ...managed },
        { status: 'PRESENT' },
      );
      expect(present.status, present.text).toBe(201);
      const ended =
        await call('DELETE /studio-members/:userId', owner, managed);
      expect(ended.status, ended.text).toBe(204);
      expect(await db.query(
        'SELECT 1 FROM notifications WHERE user_id = $1', [managed.userId],
      )).toEqual([]);
      expect((await call(
        'GET /studio-members/persons/:userId', owner, managed,
      )).status).toBe(404);
    });

    it('cannot get a role that needs a login', async () => {
      expect((await call('GET /users', owner)).text)
        .not.toContain(managed.userId);
      const staff = await call('POST /studio-staff', owner, {}, managed);
      expect(staff.status, staff.text).toBe(409);
      await db.query(
        `DELETE FROM tenant_user_roles WHERE owner_rank = 'SECONDARY'`,
      );
      const secondary =
        await call('POST /studio-owners/secondary', owner, {}, managed);
      expect(secondary.status, secondary.text).toBe(409);
    });

    it('is closed to everyone but owners, and to owners and staff as members', async () => {
      for (const key of ['staff', 'member'] as const) {
        expect((await call('GET /studio-members/persons/:userId',
          inStudio(id('A', key)), managed)).status).toBe(403);
      }
      for (const key of ['owner', 'staff'] as const) {
        expect((await call('GET /studio-members/persons/:userId', owner,
          { userId: id('A', key) })).status).toBe(404);
      }
    });

    it('shows the details of a member with a login, but not to change', async () => {
      const userId = PEOPLE.bothMember;
      const person = 'studio-members/persons/:userId';
      const show = async (studio: Studio) => JSON.parse((await call(
        `GET /${person}`, inStudio(id(studio, 'owner'), studio), { userId },
      )).text) as Record<string, unknown>;
      const listed = async () => (JSON.parse(
        (await call('GET /studio-members', owner)).text,
      ) as Array<{ userId: string }>).find(member => member.userId === userId);
      const me = inStudio(userId);
      const [account] = await db.query(
        'SELECT * FROM users WHERE id = $1', [userId],
      );
      const empty = {
        hasLogin: true, firstName: account.firstName, email: account.email,
        phone: null, street: null, zipCode: null, city: null, remarks: null,
      };
      expect(await show('A')).toMatchObject(empty);
      expect(await listed()).toMatchObject({ hasDetails: false });

      // The profile needs every required field.
      const profile = {
        firstName: 'Kim', lastName: 'Muster', phone: '041 000 00 00',
        street: 'Weg 1', zipCode: '6460', city: 'Altdorf',
        healthInsurer: 'Kasse', ahvNumber: '756.9217.0769.85',
      };
      for (const key of ['firstName', 'phone', 'street', 'zipCode', 'city']) {
        const { status } =
          await call('PATCH /users/me', me, {}, { ...profile, [key]: '' });
        expect(status, key).toBe(400);
      }
      expect(await show('A')).toMatchObject(empty);
      const saved = await call('PATCH /users/me', me, {}, profile);
      expect(saved.status, saved.text).toBe(200);
      const stored = { ...profile, ahvNumber: '7569217076985' };
      expect(JSON.parse((await call('GET /users/me', me)).text))
        .toMatchObject({ ...stored, email: account.email });
      expect(await show('A')).toMatchObject(stored);
      expect(await show('B')).toMatchObject(stored);
      expect(await listed()).toMatchObject({ hasDetails: true });

      // An owner changes only the remarks, and only those of the own studio.
      const changed = await call(`PUT /${person}`, owner, { userId },
        { ...profile, email: 'fremd@example.invalid', city: 'Zug' });
      expect(changed.status).toBe(403);
      for (const remarks of ['Erste Notiz', 'Notiz']) {
        const noted = await call('PUT /studio-members/:userId/remarks', owner,
          { userId }, { remarks });
        expect(noted.status, noted.text).toBe(204);
      }
      expect(await show('A')).toMatchObject({ ...stored, remarks: 'Notiz' });
      expect(await show('B')).toMatchObject({ ...stored, remarks: null });
      expect((await call('GET /users/me', me)).text).not.toContain('Notiz');

      // Without an active membership the studio sees nothing anymore.
      await call('DELETE /studio-members/:userId', owner, { userId });
      expect((await call(`GET /${person}`, owner, { userId })).status).toBe(404);
      expect(await show('B')).toMatchObject(stored);
    });

    it('changes only the remarks of a person without login', async () => {
      const noted = await call('PUT /studio-members/:userId/remarks', owner,
        managed, { remarks: 'Notiz' });
      expect(noted.status, noted.text).toBe(204);
      expect(JSON.parse((await call('GET /studio-members/persons/:userId',
        owner, managed)).text)).toMatchObject({
        remarks: 'Notiz', city: secret('A'), hasLogin: false,
      });
    });

    it('registers an account together with its details', async () => {
      const email = 'registered@example.invalid';
      const body = {
        email, password: 'twelve-chars-long', firstName: 'Kim',
        lastName: 'Muster', phone: '041 000 00 00', street: 'Weg 1',
        zipCode: '6460', city: 'Altdorf',
      };
      const incomplete = await call('POST /registration', owner, {},
        { ...body, city: ' ' });
      expect(incomplete.status).toBe(400);
      const { status, text } =
        await call('POST /registration', owner, {}, body);
      expect(status, text).toBe(201);
      expect(await db.query(
        `SELECT d.city FROM user_details d
         INNER JOIN users u ON u.id = d.user_id WHERE u.email = $1`, [email],
      )).toEqual([{ city: 'Altdorf' }]);
    });

    it('deletes the details together with the account', async () => {
      const userId = id('A', 'member');
      const { status, text } = await call('DELETE /me/account', inStudio(userId));
      expect(status, text).toBe(200);
      expect(await db.query(
        'SELECT 1 FROM user_details WHERE user_id = $1', [userId],
      )).toEqual([]);
    });

    it('has no email or password in users', async () => {
      await expect(db.query(
        `UPDATE users SET email = 'x@example.invalid' WHERE id = $1`,
        [managed.userId],
      )).rejects.toThrow('ck_users_login');
      await expect(db.query(
        'UPDATE users SET email = NULL WHERE id = $1', [id('A', 'member')],
      )).rejects.toThrow('ck_users_login');
    });
  });

  describe('registration of studios', () => {
    const admin = { sub: PEOPLE.admin, tenantId: null };
    const nobody = { sub: PEOPLE.nobody, tenantId: null };
    const details = {
      name: ' Neu ', street: 'Weg 1', zipCode: '6460', city: 'Altdorf',
      country: 'Schweiz', phone: '041 000 00 00', email: 'Neu@example.invalid',
    };
    const register = (session = nobody, body: object = details) =>
      call('POST /studio-registration', session, {}, body);
    const allow = async (studioRegistrationEnabled = true) => {
      const { status, text } = await call(
        'PATCH /platform-settings', admin, {}, { studioRegistrationEnabled },
      );
      expect(status, text).toBe(200);
      expect(JSON.parse(text)).toEqual({ studioRegistrationEnabled });
    };
    const state = async (session = nobody) => JSON.parse(
      (await call('GET /studio-registration', session)).text,
    ) as object;
    const registered = async () => {
      const { status, text } = await register();
      expect(status, text).toBe(201);
      return (JSON.parse(text) as { tenantId: string }).tenantId;
    };
    const decide = (tenantId: string, approved: boolean) => call(
      'PATCH /tenants/:id/approval', admin, { id: tenantId }, { approved },
    );
    const profile = (tenantId: string) =>
      call('GET /auth/profile', { sub: PEOPLE.nobody, tenantId });

    it('is off until a SUPER_ADMIN turns it on', async () => {
      expect(await state()).toEqual({ enabled: false, waitingStudio: null });
      const before = await snapshot(db);
      expect((await register()).status).toBe(403);
      expect(await snapshot(db)).toEqual(before);
      await allow();
      await allow(false);
      expect((await register()).status).toBe(403);
    });

    it('waits for the approval, then belongs to its owner', async () => {
      await allow();
      const before = await snapshot(db);
      const tenantId = await registered();
      const after = await snapshot(db);
      for (const studio of ['A', 'B'] as const) {
        expect(rowsOf(studio, after)).toEqual(rowsOf(studio, before));
      }
      expect(await state()).toEqual({ enabled: true, waitingStudio: 'Neu' });
      expect(await db.query(
        `SELECT name, email, website, is_active, onboarding_status
         FROM tenants WHERE id = $1`, [tenantId],
      )).toEqual([{
        name: 'Neu', email: 'neu@example.invalid', website: null,
        is_active: false, onboarding_status: 'WAITING_FOR_APPROVAL',
      }]);
      expect(JSON.parse((await call('GET /auth/studios', nobody)).text))
        .toEqual([expect.objectContaining({
          tenantId, isActive: false, waitingForApproval: true,
        })]);
      expect((await call('GET /studios', inStudio(id('A', 'member')))).text)
        .not.toContain(tenantId);
      expect(JSON.parse((await profile(tenantId)).text))
        .toMatchObject({ roles: ['MEMBER'] });

      expect((await decide(tenantId, true)).status).toBe(200);
      expect(JSON.parse((await profile(tenantId)).text))
        .toMatchObject({ roles: ['BUSINESS_OWNER'] });
      expect((await call(
        'GET /studio-members', { sub: PEOPLE.nobody, tenantId },
      )).status).toBe(200);
      expect((await call('GET /notifications/mine', nobody)).text)
        .toContain('STUDIO_APPROVED');
      expect(await state()).toEqual({ enabled: true, waitingStudio: null });
      // An approved studio is deactivated, not rejected.
      expect((await decide(tenantId, false)).status).toBe(409);
      expect((await decide(tenantId, true)).status).toBe(409);
    });

    it('accepts one waiting studio per account', async () => {
      await allow();
      const results = await Promise.all([register(), register(), register()]);
      expect(results.map(({ status }) => status).sort((a, b) => a - b))
        .toEqual([201, 409, 409]);
    });

    it('closes a rejected studio, which can still be approved', async () => {
      await allow();
      const tenantId = await registered();
      expect((await decide(tenantId, false)).status).toBe(200);
      expect((await profile(tenantId)).status).toBe(401);
      expect((await call('GET /auth/studios', nobody)).text).toBe('[]');
      expect((await call('GET /notifications/mine', nobody)).text)
        .toContain('STUDIO_REJECTED');
      expect((await decide(tenantId, false)).status).toBe(409);
      await registered();
      expect((await decide(tenantId, true)).status).toBe(200);
      expect((await profile(tenantId)).status).toBe(200);
    });

    it('rejects incomplete data and fields of the approval', async () => {
      await allow();
      const before = await snapshot(db);
      for (const change of [
        { name: ' ' }, { street: '' }, { zipCode: 'x'.repeat(21) },
        { city: undefined }, { country: 'C' }, { phone: 'keine' },
        { email: 'keine' }, { website: 'keine' },
        { isActive: true }, { onboardingStatus: 'APPROVED' },
      ]) {
        const { status, text } =
          await register(nobody, { ...details, ...change });
        expect(status, text).toBe(400);
      }
      expect(await snapshot(db)).toEqual(before);
    });

    it('keeps the platform and the studios apart', async () => {
      await allow();
      const before = await snapshot(db);
      for (const route of [
        'GET /studio-registration', 'POST /studio-registration',
      ]) {
        const { status } = await call(
          route, admin, {}, route.startsWith('POST') ? details : undefined,
        );
        expect(status).toBe(403);
      }
      for (const [route, body] of [
        ['GET /platform-settings', undefined],
        ['PATCH /platform-settings', { studioRegistrationEnabled: false }],
        ['PATCH /tenants/:id/approval', { approved: true }],
      ] as const) {
        const { status } =
          await call(route, nobody, { id: id('A', 'tenant') }, body);
        expect(status).toBe(403);
      }
      expect((await decide(PEOPLE.nobody, true)).status).toBe(404);
      expect(await snapshot(db)).toEqual(before);
    });
  });

  describe('studio dashboard', () => {
    const owner = inStudio(id('A', 'owner'));
    const get = async <T>(name: string, session = owner): Promise<T> => {
      const { status, text } =
        await call(`GET /studio-dashboard/${name}`, session);
      expect(status, text).toBe(200);
      expect(findLeaks(text, 'B')).toEqual([]);
      return JSON.parse(text) as T;
    };
    type Figures = {
      lessonsThisWeek: number; requests: number; previousRequests: number;
      freePlaces: number;
      courses: Array<{ courseId: string; participants: number }>;
    };
    /** Moves lessons to noon of a day of the current week in the studio. */
    const move = (day: string, ...keys: Key[]) => db.query(
      `UPDATE lessons l SET starts_at = ((${day}) + interval '12 hours')
         AT TIME ZONE t.timezone
       FROM tenants t WHERE t.id = l.tenant_id AND l.id = ANY($1::uuid[])`,
      [keys.flatMap(key => [id('A', key), id('B', key)])],
    );
    const TODAY = `date_trunc('day', now() AT TIME ZONE t.timezone)`;
    const MONDAY = `date_trunc('week', now() AT TIME ZONE t.timezone)`;

    it('counts the lessons from Monday to Sunday', async () => {
      const all = ['lesson', 'pastLesson', 'cancelledLesson', 'seriesLesson'] as const;
      await move(`${MONDAY} - interval '1 day'`, ...all);
      expect((await get<Figures>('figures')).lessonsThisWeek).toBe(0);
      await move(`${MONDAY} + interval '7 days'`, ...all);
      expect((await get<Figures>('figures')).lessonsThisWeek).toBe(0);
      // Neither the cancelled lesson nor the draft counts.
      await move(MONDAY, 'pastLesson', 'cancelledLesson');
      await move(`${MONDAY} + interval '6 days'`, 'lesson', 'seriesLesson');
      expect((await get<Figures>('figures')).lessonsThisWeek).toBe(2);
    });

    it('counts requests but no direct admissions, and free places', async () => {
      const before = await get<Figures>('figures');
      expect(before).toMatchObject({ requests: 5, previousRequests: 0 });
      // Three published courses with 10 places, two participants.
      expect(before.freePlaces).toBe(28);
      expect(before.courses).toHaveLength(3);

      const admitted = await call(
        'POST /courses/:courseId/enrollments/manual', owner,
        { courseId: id('A', 'course') }, { userId: id('A', 'plain') },
      );
      expect(admitted.status, admitted.text).toBe(201);
      const after = await get<Figures>('figures');
      expect(after).toMatchObject({ requests: 5, freePlaces: 27 });
      expect(after.courses).toContainEqual(expect.objectContaining({
        courseId: id('A', 'course'), participants: 3,
      }));

      // An approved request remains a request.
      const approved = await call(
        'PATCH /courses/:courseId/enrollments/:id/approve', owner,
        { courseId: id('A', 'course'), id: id('A', 'pending') },
      );
      expect(approved.status, approved.text).toBe(200);
      await db.query(
        `UPDATE course_enrollments SET requested_at = now() - interval '8 days'
         WHERE id = $1`, [id('A', 'ownPending')],
      );
      expect(await get<Figures>('figures')).toMatchObject({
        requests: 4, previousRequests: 1, freePlaces: 26,
      });
    });

    it('does not offset an overbooked course against free places', async () => {
      await db.query(
        'UPDATE courses SET default_capacity = 1 WHERE id = $1',
        [id('A', 'course')],
      );
      expect((await get<Figures>('figures')).freePlaces).toBe(20);
    });

    it('lists the lessons of today, without drafts', async () => {
      await move(TODAY, 'lesson', 'cancelledLesson', 'seriesLesson');
      await move(`${TODAY} + interval '1 day'`, 'pastLesson');
      const lessons = await get<Array<Record<string, unknown>>>('today');
      expect(new Set(lessons.map(({ lessonId }) => lessonId)))
        .toEqual(new Set([id('A', 'lesson'), id('A', 'cancelledLesson')]));
      expect(lessons).toContainEqual(expect.objectContaining({
        lessonId: id('A', 'lesson'), status: 'SCHEDULED', capacity: 10,
        durationMinutes: 60, participants: 2, trainers: [`staff ${secret('A')}`],
      }));
    });

    it('shows staff only what concerns their courses', async () => {
      await move(TODAY, 'lesson');
      const staff = (key: Key) => inStudio(id('A', key));
      expect((await call('GET /studio-dashboard/figures', staff('staff'))).status)
        .toBe(403);
      for (const [key, lessons, requests] of [
        ['staff', 1, 3], ['secondTrainer', 1, 0], ['freeStaff', 0, 0],
      ] as const) {
        expect(await get('today', staff(key)), key).toHaveLength(lessons);
        expect(await get('requests', staff(key)), key).toHaveLength(requests);
      }
      expect(await get('requests')).toContainEqual(expect.objectContaining({
        id: id('A', 'pending'), firstName: 'applicant', isStudioMember: false,
        freePlaces: 8,
      }));
      for (const name of ['figures', 'today', 'requests']) {
        expect((await call(
          `GET /studio-dashboard/${name}`, staff('member'),
        )).status).toBe(403);
      }
    });
  });

  describe('without self-service', () => {
    const admin = { sub: PEOPLE.admin, tenantId: null };
    const account = { sub: id('A', 'member'), tenantId: null };
    const studioA = { studioId: id('A', 'tenant') };
    const set = async (enabled: boolean) => {
      const { status, text } = await call(
        'PATCH /tenants/:id/self-service', admin,
        { id: id('A', 'tenant') }, { enabled },
      );
      expect(status, text).toBe(200);
    };

    beforeEach(() => set(false));

    it.each(NAMED_ROUTES.filter(([, { actor }]) => actor === 'member'))(
      '%s rejects members', async (_, item) => {
        const before = await snapshot(db);
        const { status, text } =
          await callStudioRoute(item, inStudio(id('A', 'member')));
        expect(status, text).toBe(401);
        expect(await snapshot(db)).toEqual(before);
      },
    );

    it.each(NAMED_ROUTES.filter(
      ([, { actor, broken }]) => actor === 'owner' && !broken,
    ))('%s still works for owners', async (_, item) => {
      if (item.prepare) await db.query(item.prepare);
      const { status, text } =
        await callStudioRoute(item, inStudio(id('A', 'owner')));
      expect(status, text).toBeLessThan(300);
    });

    it('takes no check-in from staff who also participate', async () => {
      await db.query(
        `INSERT INTO course_enrollments (tenant_id, course_id, user_id, status)
         VALUES ($1, $2, $3, 'APPROVED')`,
        [id('A', 'tenant'), id('A', 'course'), id('A', 'staff')],
      );
      const checkIn = () => call(
        'POST /courses/:courseId/lessons/:lessonId/checkin',
        inStudio(id('A', 'staff')),
        { courseId: id('A', 'course'), lessonId: id('A', 'lesson') },
      );
      expect((await checkIn()).status).toBe(403);
      await set(true);
      expect((await checkIn()).status).toBe(201);
    });

    it.each([
      'GET /studios', 'GET /auth/studios', 'GET /account/enrollments',
      'GET /notifications/mine',
    ])('%s hides the studio from members', async route => {
      const { status, text } = await call(route, account);
      expect(status, text).toBe(200);
      expect(findLeaks(text, 'A')).toEqual([]);
      await set(true);
      expect((await call(route, account)).text).toContain(id('A', 'tenant'));
    });

    it('is closed under its address too', async () => {
      const course = { ...studioA, courseId: id('A', 'freeCourse') };
      const before = await snapshot(db);
      for (const [route, params, expected] of [
        ['GET /studios/:studioId', studioA, 404],
        ['GET /studios/:studioId/courses/:courseId', course, 404],
        ['POST /studios/:studioId/courses/:courseId/enrollments', course, 403],
        ['PATCH /studios/:studioId/courses/:courseId/enrollments/:id/withdraw',
          { ...studioA, courseId: id('A', 'otherCourse'), id: id('A', 'ownPending') },
          403],
        ['GET /account/memberships/:studioId', studioA, 404],
        ['DELETE /account/memberships/:studioId', studioA, 404],
        ['PATCH /notifications/:id/read',
          { id: id('A', 'memberNotification') }, 404],
      ] as const) {
        const { status, text } = await call(route, account, params);
        expect(status, `${route}: ${text}`).toBe(expected);
        expect(findLeaks(text, 'A')).toEqual([]);
      }
      const enter = await call(
        'POST /auth/studio', account, {}, { tenantId: id('A', 'tenant') },
      );
      expect(enter.status).toBe(403);
      expect(await snapshot(db)).toEqual(before);
    });

    it('counts and marks no hidden notifications', async () => {
      const unread = () =>
        call('GET /notifications/mine/unread-count', account);
      expect((await unread()).text).toBe('{"count":0}');
      await call('PATCH /notifications/mine/read', account);
      await set(true);
      expect((await unread()).text).toBe('{"count":2}');
    });

    it('keeps notifications of owners and leaves other studios alone', async () => {
      const own = await call(
        'GET /notifications/mine', inStudio(id('A', 'owner')),
      );
      expect(own.text).toContain(id('A', 'ownerNotification'));
      expect((await call('GET /courses', inStudio(id('B', 'member'), 'B'))).status)
        .toBe(200);
      const both = { sub: PEOPLE.bothMember, tenantId: null };
      const studios = (await call('GET /auth/studios', both)).text;
      expect(studios).toContain(id('B', 'tenant'));
      expect(studios).not.toContain(id('A', 'tenant'));
    });
  });

  it('rejects a token for a studio the user does not belong to', async () => {
    for (const key of ['owner', 'staff', 'member', 'applicant'] as const) {
      const { status } =
        await call('GET /courses', inStudio(id('A', key), 'B'));
      expect(status).toBe(401);
    }
    expect((await call('GET /courses', inStudio(PEOPLE.admin))).status).toBe(401);
  });

  describe('across studios', () => {
    const memberA = inStudio(id('A', 'member'));
    const studioB = { studioId: id('B', 'tenant') };

    it('enters only studios with a membership', async () => {
      const list = await call('GET /auth/studios', memberA);
      expect(list.status).toBe(200);
      expect(findLeaks(list.text, 'B')).toEqual([]);

      const enter = await call(
        'POST /auth/studio', memberA, {}, { tenantId: id('B', 'tenant') },
      );
      expect(enter.status).toBeGreaterThanOrEqual(400);
      expect(enter.text).not.toContain('accessToken');
    });

    it('shows only public data in the studio directory', async () => {
      const courseB = { ...studioB, courseId: id('B', 'course') };
      for (const [route, params] of [
        ['GET /studios', {}],
        ['GET /studios/:studioId', studioB],
        ['GET /studios/:studioId/courses/:courseId', courseB],
      ] as const) {
        for (const session of [memberA, inStudio(id('A', 'owner'))]) {
          const { status, text } = await call(route, session, params);
          expect(status, text).toBe(200);
          expect(text).toContain(
            id('B', 'courseId' in params ? 'course' : 'tenant'),
          );
          expect(findSecretLeaks(text, 'B')).toEqual([]);
        }
      }
      for (const params of [
        { ...studioB, courseId: id('B', 'draftCourse') },
        { ...studioB, courseId: id('A', 'course') },
      ]) {
        const { status } = await call(
          'GET /studios/:studioId/courses/:courseId', memberA, params,
        );
        expect(status).toBe(404);
      }
    });

    it('requests an enrollment without becoming a member', async () => {
      const request = 'POST /studios/:studioId/courses/:courseId/enrollments';
      const { status, text } = await call(
        request, memberA, { ...studioB, courseId: id('B', 'course') },
      );
      expect(status, text).toBe(201);
      expect(findSecretLeaks(text, 'B')).toEqual([]);
      const memberships = await db.query(
        'SELECT 1 FROM tenant_users WHERE tenant_id = $1 AND user_id = $2',
        [id('B', 'tenant'), id('A', 'member')],
      );
      expect(memberships).toEqual([]);

      const mixed = await call(
        request, memberA, { ...studioB, courseId: id('A', 'freeCourse') },
      );
      expect(mixed.status).toBe(404);
    });

    it('withdraws only own requests', async () => {
      const route =
        'PATCH /studios/:studioId/courses/:courseId/enrollments/:id/withdraw';
      const before = await snapshot(db);
      const { status, text } = await call(route, memberA, {
        ...studioB, courseId: id('B', 'otherCourse'), id: id('B', 'ownPending'),
      });
      expect(status, text).toBeGreaterThanOrEqual(400);
      expect(status, text).toBeLessThan(500);
      expect(await snapshot(db)).toEqual(before);

      const own = await call(route, inStudio(PEOPLE.bothMember), {
        ...studioB, courseId: id('B', 'otherCourse'), id: id('B', 'bothPending'),
      });
      expect(own.status, own.text).toBe(200);
    });

    it('ends only own memberships', async () => {
      const before = await snapshot(db);
      for (const route of [
        'GET /account/memberships/:studioId',
        'DELETE /account/memberships/:studioId',
      ]) {
        const { status, text } = await call(route, memberA, studioB);
        expect(status).toBe(404);
        expect(findLeaks(text, 'B')).toEqual([]);
      }
      expect(await snapshot(db)).toEqual(before);
    });

    it.each([
      'GET /account/enrollments', 'GET /notifications/mine',
      'GET /notifications/mine/unread-count', 'GET /me/export',
      'GET /users/me', 'GET /auth/profile',
    ])('%s returns only own data', async route => {
      const { status, text } = await call(route, memberA);
      expect(status, text).toBe(200);
      expect(findLeaks(text, 'B')).toEqual([]);
      for (const key of ['owner', 'plain', 'ownerNotification'] as const) {
        expect(text).not.toContain(id('A', key));
      }
      expect(text).not.toContain('passwordHash');
    });

    it.each([
      ['PATCH /notifications/mine/read', undefined],
      ['PATCH /users/me', {
        firstName: 'New', lastName: 'Name', phone: '041 000 00 00',
        street: 'Weg 1', zipCode: '6460', city: 'Altdorf',
      }],
      ['DELETE /me/account', undefined],
    ] as const)('%s changes only own data', async (route, body) => {
      const before = await snapshot(db);
      const { status, text } = await call(route, memberA, {}, body);
      expect(status, text).toBeLessThan(300);
      expect(rowsOf('B', await snapshot(db))).toEqual(rowsOf('B', before));
    });

    it('reads only own notifications', async () => {
      const before = await snapshot(db);
      for (const foreign of [
        id('B', 'memberNotification'), id('A', 'ownerNotification'),
      ]) {
        const { status } = await call(
          'PATCH /notifications/:id/read', memberA, { id: foreign },
        );
        expect(status).toBe(404);
      }
      expect(await snapshot(db)).toEqual(before);
      const own = await call('PATCH /notifications/:id/read', memberA,
        { id: id('A', 'memberNotification') });
      expect(own.status).toBe(200);
      expect(own.text).toContain(secret('A'));
    });
  });
});

/** All rows that mention the studio by id, by person or by text. */
function rowsOf(studio: Studio, content: Record<string, string>) {
  return Object.fromEntries(Object.entries(content).map(([table, rows]) => [
    table,
    (JSON.parse(rows) as unknown[]).filter(
      row => findLeaks(JSON.stringify(row), studio).length > 0,
    ),
  ]));
}
