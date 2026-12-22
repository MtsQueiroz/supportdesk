import 'reflect-metadata';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { Role } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import request, { type Response } from 'supertest';
import { AppModule } from '../../src/app.module';
import { hashPassword } from '../../src/auth/password';
import { configureApp } from '../../src/configure-app';
import { PrismaService } from '../../src/database/prisma.service';

const origin = 'http://localhost:3000';
const password = 'integration-test-password';
const namespace = randomUUID();
const email = (key: string) => key + '@' + namespace + '.test';
const payload = {
  title: 'Invoice does not open', description: 'The billing portal returns an error when opening the invoice.',
  category: 'BILLING', priority: 'HIGH',
};

function cookie(response: Response) {
  const cookies = ([] as string[]).concat(response.headers['set-cookie'] ?? []);
  const session = cookies.find((header) => header.startsWith('supportdesk_session='));
  if (!session) throw new Error('Expected a SupportDesk session cookie.');
  return session.split(';')[0];
}

describe('SupportDesk HTTP API with PostgreSQL', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let customer: string;
  let outsider: string;
  let agent: string;
  let admin: string;
  let agentId: string;
  const demoIds: string[] = [];

  const get = (path: string, session?: string) => request(app.getHttpServer()).get('/api' + path)
    .set('Cookie', session ?? '');
  const post = (path: string, input: object, session?: string) => request(app.getHttpServer())
    .post('/api' + path).set('Origin', origin).set('Cookie', session ?? '').send(input);
  const patch = (path: string, input: object, session: string) => request(app.getHttpServer())
    .patch('/api' + path).set('Origin', origin).set('Cookie', session).send(input);

  beforeAll(async () => {
    if (!process.env.TEST_DATABASE_URL || process.env.TEST_DATABASE_URL === process.env.DATABASE_URL) {
      throw new Error('Set TEST_DATABASE_URL to a separate migrated PostgreSQL database.');
    }
    process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication<NestExpressApplication>({ bodyParser: false });
    configureApp(app, origin);
    await app.init();

    prisma = app.get(PrismaService);
    const passwordHash = await hashPassword(password);
    const staff = await prisma.user.create({
      data: { name: 'Test Agent', email: email('agent'), role: Role.AGENT, passwordHash },
    });
    agentId = staff.id;
    await prisma.user.create({
      data: { name: 'Test Admin', email: email('admin'), role: Role.ADMIN, passwordHash },
    });

    customer = cookie(await post('/auth/register', { name: 'Test Customer', email: email('customer'), password }).expect(201));
    outsider = cookie(await post('/auth/register', { name: 'Other Customer', email: email('other'), password }).expect(201));
    agent = cookie(await post('/auth/login', { email: email('agent'), password }).expect(200));
    admin = cookie(await post('/auth/login', { email: email('admin'), password }).expect(200));
  });

  it('returns controlled errors for unreadable or oversized request bodies', async () => {
    const malformed = await request(app.getHttpServer()).post('/api/auth/login')
      .set('Origin', origin)
      .set('Content-Type', 'application/json')
      .send('{"email":"sample@example.test"')
      .expect(400);
    expect(malformed.body).toEqual({ statusCode: 400, message: 'Invalid request body.' });

    const oversized = await request(app.getHttpServer()).post('/api/auth/login')
      .set('Origin', origin)
      .send({ email: 'sample@example.test', password: 'x'.repeat(110_000) })
      .expect(413);
    expect(oversized.body).toEqual({ statusCode: 413, message: 'Request body is too large.' });
  });

  afterAll(async () => {
    try {
      if (prisma) {
        const users = await prisma.user.findMany({ where: { email: { endsWith: '@' + namespace + '.test' } } });
        const ids = [...users.map((user) => user.id), ...demoIds];
        await prisma.ticket.deleteMany({ where: { requesterId: { in: ids } } });
        await prisma.user.deleteMany({ where: { id: { in: ids } } });
      }
    } finally {
      await app?.close();
    }
  });

  it('rejects invalid login, privileged signup, and mutations without the expected origin', async () => {
    await get('/tickets').expect(401);
    await post('/auth/login', { email: email('customer'), password: 'wrong' }).expect(401);
    await post('/auth/register', {
      name: 'Elevated User', email: email('elevated'), password, role: Role.ADMIN,
    }).expect(400);
    await request(app.getHttpServer()).post('/api/tickets').set('Cookie', customer).send(payload).expect(403);
    const response = await get('/auth/me', customer).expect(200);
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.body.role).toBe(Role.CUSTOMER);
    expect(response.body).not.toHaveProperty('passwordHash');
  });

  it('replaces the supplied session on login and signup, while keeping other browsers signed in', async () => {
    const credentials = { email: email('customer'), password };
    const first = cookie(await post('/auth/login', credentials).expect(200));
    const response = await post('/auth/login', credentials, first).expect(200);
    expect(response.headers['set-cookie'][0]).toContain('HttpOnly');
    expect(response.headers['set-cookie'][0]).toContain('SameSite=Lax');
    const second = cookie(response);
    expect(second).not.toBe(first);
    await get('/auth/me', first).expect(401);
    await get('/auth/me', second).expect(200);
    await get('/auth/me', customer).expect(200);

    await post('/auth/register', {
      name: 'Patrícia Costa', email: email('replacement'), password,
    }, second).expect(201);
    await get('/auth/me', second).expect(401);
  });

  it('starts isolated guest sessions and removes expired demos', async () => {
    await request(app.getHttpServer()).post('/api/auth/demo').expect(403);
    const staffDashboard = await get('/dashboard', admin).expect(200);
    const first = await post('/auth/demo', {}).expect(201);
    demoIds.push(first.body.id);
    const second = await post('/auth/demo', {}).expect(201);
    demoIds.push(second.body.id);
    const visitor = cookie(first);
    const otherVisitor = cookie(second);

    expect(first.body).toMatchObject({ role: Role.CUSTOMER, demoExpiresAt: expect.any(String) });
    expect(first.body).not.toHaveProperty('passwordHash');
    expect(first.body.id).not.toBe(second.body.id);
    await post('/auth/login', { email: first.body.email, password }).expect(401);

    const seeded = await get('/tickets', visitor).expect(200);
    expect(seeded.body.total).toBe(3);
    const demoTicket = '/tickets/' + seeded.body.items[0].id;
    await get(demoTicket + '/activity', visitor).expect(200);
    await get(demoTicket, otherVisitor).expect(404);
    await get(demoTicket, agent).expect(404);
    await get(demoTicket, admin).expect(404);
    await get('/users', visitor).expect(403);
    await patch('/users/' + first.body.id, { role: Role.ADMIN }, admin).expect(404);
    const directory = await get('/users?search=' + first.body.email, admin).expect(200);
    expect(directory.body.total).toBe(0);

    const created = await post('/tickets', payload, visitor).expect(201);
    const path = '/tickets/' + created.body.id;
    await post(path + '/comments', { body: 'Demo follow-up.' }, visitor).expect(201);
    await get(path, otherVisitor).expect(404);
    const dashboard = await get('/dashboard', admin).expect(200);
    expect(dashboard.body).toMatchObject({
      status: staffDashboard.body.status,
      priority: staffDashboard.body.priority,
      recent: staffDashboard.body.recent,
      averageResolutionHours: staffDashboard.body.averageResolutionHours,
    });

    await prisma.user.update({ where: { id: first.body.id }, data: { demoExpiresAt: new Date(0) } });
    await get('/auth/me', visitor).expect(401);
    const next = await post('/auth/demo', {}).expect(201);
    demoIds.push(next.body.id);
    expect(await prisma.user.findUnique({ where: { id: first.body.id } })).toBeNull();
    expect(await prisma.ticket.count({ where: { requesterId: first.body.id } })).toBe(0);
    await get('/auth/me', otherVisitor).expect(200);
  });

  it('creates tickets and applies ownership to search, history, comments and dashboard counts', async () => {
    await post('/tickets', { ...payload, title: 'x' }, customer).expect(400);
    const created = await post('/tickets', payload, customer).expect(201);
    const path = '/tickets/' + created.body.id;
    await get(path, customer).expect(200);
    await get(path, outsider).expect(404);
    await get(path + '/activity', outsider).expect(404);
    await post(path + '/comments', { body: 'No access' }, outsider).expect(404);
    const byReference = await get('/tickets?search=SD-' + created.body.id, customer).expect(200);
    expect(byReference.body.items.map((ticket: { id: number }) => ticket.id)).toEqual([created.body.id]);
    const found = await get('/tickets?search=invoice&category=BILLING&sort=priority&limit=1', customer).expect(200);
    expect(found.body.items).toHaveLength(1);
    expect(found.body.total).toBeGreaterThan(0);
    const own = await get('/dashboard', customer).expect(200);
    expect(own.body.status.OPEN).toBe(1);
    expect(own.body.priority.HIGH).toBe(1);
    const other = await get('/dashboard', outsider).expect(200);
    expect(other.body.status.OPEN).toBe(0);
    expect(other.body.priority.HIGH).toBe(0);
    await post(path + '/comments', { body: 'It still happens today.' }, customer).expect(201);
    const history = await get(path + '/activity', customer).expect(200);
    expect(history.body.items.map((event: { kind: string; }) => event.kind)).toEqual(['COMMENT', 'CREATED']);
  });

  it('restricts assignment and status changes and preserves the event history', async () => {
    const created = await post('/tickets', { ...payload, title: 'Assignment workflow' }, customer).expect(201);
    const path = '/tickets/' + created.body.id;
    await patch(path + '/status', { status: 'IN_PROGRESS' }, customer).expect(403);
    await patch(path + '/status', { status: 'IN_PROGRESS' }, agent).expect(403);
    await patch(path + '/assignment', { assigneeId: agentId }, agent).expect(403);
    await patch(path + '/assignment', {}, admin).expect(400);
    await patch(path + '/assignment', { assigneeId: agentId }, admin).expect(204);
    await patch(path + '/status', { status: 'IN_PROGRESS' }, agent).expect(204);
    const beforeResolution = await get('/dashboard', customer).expect(200);
    await patch(path + '/status', { status: 'RESOLVED' }, agent).expect(204);
    const afterResolution = await get('/dashboard', customer).expect(200);
    expect(afterResolution.body.status.RESOLVED).toBe(beforeResolution.body.status.RESOLVED + 1);
    expect(afterResolution.body.priority.HIGH).toBe(beforeResolution.body.priority.HIGH - 1);
    await patch(path + '/status', { status: 'WAITING' }, agent).expect(409);
    const detail = await get(path, customer).expect(200);
    expect(detail.body.resolvedAt).toBeTruthy();
    expect(detail.body.actions.statuses).toEqual([]);
    const history = await get(path + '/activity', admin).expect(200);
    expect(history.body.items.map((event: { kind: string; }) => event.kind)).toEqual([
      'STATUS_CHANGED', 'STATUS_CHANGED', 'ASSIGNMENT_CHANGED', 'CREATED',
    ]);
  });

  it('limits user administration and revokes sessions when an account is disabled', async () => {
    await get('/users', customer).expect(403);
    await get('/users', agent).expect(403);
    await get('/users', admin).expect(200);
    const account = await get('/auth/me', outsider).expect(200);
    await patch('/users/' + account.body.id, { active: false }, admin).expect(200);
    await get('/auth/me', outsider).expect(401);
    await post('/auth/login', { email: email('other'), password }).expect(401);
    const response = await post('/auth/login', { email: email('customer'), password }).expect(200);
    expect(response.headers['set-cookie'][0]).toContain('HttpOnly');
    const login = cookie(response);
    await post('/auth/logout', {}, login).expect(204);
    await get('/auth/me', login).expect(401);
  });
});
