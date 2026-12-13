import { apiRoot, contractVersion, errors, type ErrorCode } from '@studyflow/contracts';
import { limits, type Profile } from '@studyflow/core';
import { storage, type Store } from '@studyflow/infra-cf';
import type { Context } from 'hono';
import { getCookie, setCookie } from 'hono/cookie';
import type { z } from 'zod';
import { ApiError, clientBucket, cookieName, digest } from './security';

export { apiRoot };

export interface Bindings {
  DB: D1Database;
  ALBUM?: R2Bucket;
  ASSETS: Fetcher;
  STAGE: string;
  APP_ORIGIN: string;
  RP_ID: string;
  RATE_SECRET?: string;
}

type Variables = { requestId: string; store: Store };
export type Env = { Bindings: Bindings; Variables: Variables };
export type ApiContext = Context<Env>;

export function send<T>(c: ApiContext, data: T) {
  return c.json({ version: contractVersion, data });
}

export function error(c: ApiContext, code: ErrorCode) {
  const [status, message] = errors[code];
  if (code === 'RATE_LIMITED') c.header('Retry-After', '60');
  return c.json({ version: contractVersion, error: { code, message, requestId: c.get('requestId') } }, status);
}

export async function parse<T>(c: ApiContext, schema: z.ZodType<T>): Promise<T> {
  let value: unknown;
  try {
    value = await c.req.json();
  } catch {
    throw new ApiError('INVALID_REQUEST');
  }
  const result = schema.safeParse(value);
  if (!result.success) throw new ApiError('INVALID_REQUEST');
  return result.data;
}

const cookieOptions = { secure: true, httpOnly: true, sameSite: 'Strict', path: '/' } as const;
export function sessionCookie(c: ApiContext, value: string, clear = false) {
  setCookie(c, cookieName, value, { ...cookieOptions, maxAge: clear ? 0 : limits.sessionMs / 1000 });
}

export async function sessionHash(c: ApiContext) {
  const value = getCookie(c, cookieName);
  return value && /^[a-f0-9]{64}$/.test(value) ? digest(value) : undefined;
}

export async function requireSession(c: ApiContext): Promise<{ hash: string; profile: Profile }> {
  const hash = await sessionHash(c);
  const profile = hash && await c.get('store').profile(hash, Date.now());
  if (!hash || !profile) throw new ApiError('UNAUTHENTICATED');
  return { hash, profile };
}

export async function limitAuth(c: ApiContext) {
  const secret = c.env.RATE_SECRET;
  if (c.env.STAGE !== 'local' && (!secret || !/^[a-f0-9]{64}$/.test(secret))) {
    throw new ApiError('UNAVAILABLE');
  }
  const store = c.get('store');
  const now = Date.now();
  const minute = Math.floor(now / 60_000);
  const expiry = (minute + 2) * 60_000;
  const client = c.env.STAGE === 'local' ? 'local' : c.req.header('CF-Connecting-IP') || 'unknown';
  const global = await store.hit(`global:${minute}`, c.env.STAGE === 'local' ? 200 : 60, expiry);
  if (!global) throw new ApiError('RATE_LIMITED');
  const source = await clientBucket(secret || 'studyflow-local-only', `${minute}:${client}`);
  const sourceOk = await store.hit(source, c.env.STAGE === 'local' ? 100 : 16, expiry);
  if (!sourceOk) throw new ApiError('RATE_LIMITED');
}

export async function requireOptionalCapacity(c: ApiContext) {
  const state = await c.get('store').quota(Date.now());
  if (state === 'restricted' || (state === 'unknown' && c.env.STAGE === 'production')) {
    throw new ApiError('UNAVAILABLE');
  }
}

export function database(c: ApiContext, next: () => Promise<void>) {
  c.set('store', storage(c.env.DB));
  return next();
}
