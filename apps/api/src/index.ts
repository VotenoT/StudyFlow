import { emptyBody, idempotencyKey, updateProfile } from '@studyflow/contracts';
import { canManageInvitations, DAY, profileUpdateContent } from '@studyflow/core';
import { storage, type Event } from '@studyflow/infra-cf';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { auth } from './auth';
import {
  apiRoot, type Bindings, type Env, database, error, parse, requireOptionalCapacity,
  requireSession, send,
} from './context';
import { ApiError, checkedOrigin, digest, token } from './security';

const app = new Hono<Env>();
const api = new Hono<Env>();

api.use('*', async (c, next) => {
  c.set('requestId', crypto.randomUUID());
  c.header('Cache-Control', 'no-store');
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('Cross-Origin-Resource-Policy', 'same-origin');
  const origin = checkedOrigin(c.env);
  if (new URL(c.req.url).origin !== origin) throw new ApiError('FORBIDDEN');
  if (c.req.method !== 'GET' && c.req.method !== 'HEAD') {
    if (c.req.header('Origin') !== origin || c.req.header('Sec-Fetch-Site') === 'cross-site') {
      throw new ApiError('FORBIDDEN');
    }
    if (c.req.header('Content-Type')?.split(';')[0]?.trim().toLowerCase() !== 'application/json') {
      throw new ApiError('INVALID_REQUEST');
    }
  }
  await next();
});
api.use('*', bodyLimit({ maxSize: 32_768, onError: c => error(c, 'TOO_LARGE') }));
api.use('*', database);
api.route('/auth', auth);

api.get('/health', async c => {
  await c.get('store').ready();
  return send(c, { status: 'ok' });
});

api.get('/me', async c => {
  const { profile } = await requireSession(c);
  return send(c, profile);
});

api.patch('/me', async c => {
  const { profile, hash } = await requireSession(c);
  const rawKey = idempotencyKey.safeParse(c.req.header('Idempotency-Key'));
  if (!rawKey.success) throw new ApiError('INVALID_REQUEST');
  await requireOptionalCapacity(c);
  const input = await parse(c, updateProfile);
  const payloadHash = await digest(profileUpdateContent(input));
  const result = await c.get('store').updateProfile(profile, hash, input, rawKey.data, payloadHash, Date.now());
  if (result.kind === 'key') throw new ApiError('IDEMPOTENCY_CONFLICT');
  if (result.kind !== 'success') throw new ApiError('CONFLICT');
  return send(c, result.profile);
});

api.get('/admin/status', async c => {
  const { profile } = await requireSession(c);
  if (!canManageInvitations(profile.role)) throw new ApiError('FORBIDDEN');
  return send(c, { quota: await c.get('store').quota(Date.now()) });
});

api.post('/admin/invitations', async c => {
  const { profile } = await requireSession(c);
  if (!canManageInvitations(profile.role)) throw new ApiError('FORBIDDEN');
  await requireOptionalCapacity(c);
  await parse(c, emptyBody);
  const invite = token();
  const expiresAt = Date.now() + DAY;
  await c.get('store').invite(await digest(invite), expiresAt);
  return send(c, { invite, expiresAt });
});

app.route(apiRoot, api);
app.use('/api/*', async (c, next) => {
  c.set('requestId', c.get('requestId') || crypto.randomUUID());
  c.header('Cache-Control', 'no-store');
  await next();
});
app.notFound(c => {
  c.set('requestId', c.get('requestId') || crypto.randomUUID());
  c.header('Cache-Control', 'no-store');
  return error(c, 'NOT_FOUND');
});
app.onError((failure, c) => {
  if (failure instanceof ApiError) return error(c, failure.code);
  const store = c.get('store');
  if (store) c.executionCtx.waitUntil(store.record('db_failure', Date.now()).catch(() => undefined));
  return error(c, 'UNAVAILABLE');
});

async function scheduled(_controller: ScheduledController, env: Bindings) {
  const store = storage(env.DB);
  const now = Date.now();
  try {
    await store.cleanup(now);
    const quota = await store.quota(now);
    const event: Event | undefined = quota === 'warning' ? 'quota_warning'
      : quota === 'restricted' ? 'quota_restricted' : undefined;
    if (event) await store.record(event, now);
  } catch {
    await store.record('cleanup_failure', now).catch(() => undefined);
  }
}

export default { fetch: app.fetch, scheduled };
