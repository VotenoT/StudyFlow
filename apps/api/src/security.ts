import type { ErrorCode } from '@studyflow/contracts';

export class ApiError extends Error {
  constructor(public readonly code: ErrorCode) {
    super(code);
  }
}

export const cookieName = '__Host-studyflow';

export function token() {
  return hex(crypto.getRandomValues(new Uint8Array(32)));
}

function hex(bytes: Uint8Array) {
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
}

export function encode(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

export function decode(value: string) {
  return Uint8Array.from(atob(value.replaceAll('-', '+').replaceAll('_', '/')), char => char.charCodeAt(0));
}

export async function digest(value: string) {
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))));
}

export async function clientBucket(secret: string, client: string) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(client));
  return hex(new Uint8Array(signature));
}

export function checkedOrigin(env: { STAGE: string; APP_ORIGIN: string; RP_ID: string }) {
  const url = new URL(env.APP_ORIGIN);
  const local = env.STAGE === 'local' && url.hostname === 'localhost' && url.protocol === 'http:';
  const production = env.STAGE === 'production' && url.protocol === 'https:' && !url.hostname.endsWith('.invalid');
  if (env.APP_ORIGIN !== url.origin || env.RP_ID !== url.hostname || (!local && !production)) {
    throw new ApiError('UNAVAILABLE');
  }
  return url.origin;
}
