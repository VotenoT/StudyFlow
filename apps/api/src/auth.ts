import {
  generateAuthenticationOptions, generateRegistrationOptions,
  verifyAuthenticationResponse, verifyRegistrationResponse,
} from '@simplewebauthn/server';
import { decodeAttestationObject } from '@simplewebauthn/server/helpers';
import { assertionFinish, emptyBody, registerStart, registrationFinish } from '@studyflow/contracts';
import { limits } from '@studyflow/core';
import type { Challenge, Passkey, Purpose } from '@studyflow/infra-cf';
import { Hono } from 'hono';
import {
  type ApiContext, type Env, limitAuth, parse, requireOptionalCapacity, requireSession,
  send, sessionCookie, sessionHash,
} from './context';
import { ApiError, decode, digest, encode, token } from './security';

export const auth = new Hono<Env>();

async function remember<T extends { challenge: string }>(c: ApiContext, purpose: Purpose, options: T,
  fields: Partial<Pick<Challenge, 'user_id' | 'session_hash' | 'invite_hash' | 'display_name'>> = {}) {
  const id = crypto.randomUUID();
  await c.get('store').remember({
    id, purpose, challenge: options.challenge, expires_at: Date.now() + limits.challengeMs,
    user_id: null, session_hash: null, invite_hash: null, display_name: null, ...fields,
  });
  return { flow: id, options };
}

async function consume(c: ApiContext, id: string, purpose: Purpose, bound: string | null = null) {
  const flow = await c.get('store').consume(id, purpose, bound, Date.now());
  if (!flow) throw new ApiError('AUTH_REJECTED');
  return flow;
}

function registrationOptions(c: ApiContext, userId: string, excluded: { id: string }[] = []) {
  return generateRegistrationOptions({
    rpName: 'StudyFlow', rpID: c.env.RP_ID, userName: userId, userID: new TextEncoder().encode(userId),
    attestationType: 'none', timeout: limits.challengeMs, excludeCredentials: excluded,
    authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
  });
}

async function verifiedRegistration(c: ApiContext, response: Parameters<typeof verifyRegistrationResponse>[0]['response'], flow: Challenge): Promise<Passkey> {
  try {
    if (decodeAttestationObject(decode(response.response.attestationObject)).get('fmt') !== 'none') {
      throw new ApiError('AUTH_REJECTED');
    }
    const result = await verifyRegistrationResponse({
      response, expectedChallenge: flow.challenge, expectedOrigin: c.env.APP_ORIGIN,
      expectedRPID: c.env.RP_ID, requireUserVerification: true,
    });
    if (!result.verified) throw new ApiError('AUTH_REJECTED');
    const { credential } = result.registrationInfo;
    return { id: credential.id, publicKey: encode(credential.publicKey), counter: credential.counter };
  } catch {
    throw new ApiError('AUTH_REJECTED');
  }
}

async function assertion(c: ApiContext, purpose: 'login' | 'add-proof', bound: string | null, userId?: string) {
  const input = await parse(c, assertionFinish);
  const flow = await consume(c, input.flow, purpose, bound);
  const key = await c.get('store').authenticateKey(input.credential.id);
  if (!key || (userId && (key.userId !== userId || flow.user_id !== userId))) {
    throw new ApiError('AUTH_REJECTED');
  }
  if (input.credential.response.userHandle !== encode(new TextEncoder().encode(key.userId))) {
    throw new ApiError('AUTH_REJECTED');
  }
  const verified = await verifyAuthenticationResponse({
    response: input.credential, expectedChallenge: flow.challenge, expectedOrigin: c.env.APP_ORIGIN,
    expectedRPID: c.env.RP_ID, requireUserVerification: true,
    credential: { id: key.id, publicKey: decode(key.publicKey), counter: key.counter },
  }).catch(() => { throw new ApiError('AUTH_REJECTED'); });
  if (!verified.verified) throw new ApiError('AUTH_REJECTED');
  return { key, counter: verified.authenticationInfo.newCounter };
}

auth.use('/register/*', async (c, next) => { await limitAuth(c); await next(); });
auth.use('/login/*', async (c, next) => { await limitAuth(c); await next(); });
auth.use('/passkeys/*', async (c, next) => { await limitAuth(c); await next(); });

auth.post('/register/options', async c => {
  const input = await parse(c, registerStart);
  const hash = await digest(input.invite);
  if (!await c.get('store').invitationExists(hash, Date.now())) throw new ApiError('AUTH_REJECTED');
  const userId = crypto.randomUUID();
  const options = await registrationOptions(c, userId);
  return send(c, await remember(c, 'register', options, {
    invite_hash: hash, user_id: userId, display_name: input.displayName,
  }));
});

auth.post('/register/verify', async c => {
  const input = await parse(c, registrationFinish);
  const flow = await consume(c, input.flow, 'register');
  const key = await verifiedRegistration(c, input.credential, flow);
  const session = token();
  const store = c.get('store');
  if (await store.authenticateKey(key.id)) throw new ApiError('AUTH_REJECTED');
  if (!await store.register(flow, key, await digest(session), Date.now())) throw new ApiError('AUTH_REJECTED');
  sessionCookie(c, session);
  return send(c, { authenticated: true });
});

auth.post('/login/options', async c => {
  await parse(c, emptyBody);
  const options = await generateAuthenticationOptions({
    rpID: c.env.RP_ID, timeout: limits.challengeMs, userVerification: 'required',
  });
  return send(c, await remember(c, 'login', options));
});

auth.post('/login/verify', async c => {
  const { key, counter } = await assertion(c, 'login', null);
  const session = token();
  if (!await c.get('store').finishAssertion(key, counter, Date.now(), await digest(session))) {
    throw new ApiError('AUTH_REJECTED');
  }
  sessionCookie(c, session);
  return send(c, { authenticated: true });
});

auth.post('/logout', async c => {
  await parse(c, emptyBody);
  const hash = await sessionHash(c);
  if (hash) await c.get('store').logout(hash);
  sessionCookie(c, '', true);
  return send(c, { revoked: true });
});

auth.post('/passkeys/proof', async c => {
  await parse(c, emptyBody);
  const { hash, profile } = await requireSession(c);
  await requireOptionalCapacity(c);
  const options = await generateAuthenticationOptions({
    rpID: c.env.RP_ID, timeout: limits.challengeMs, userVerification: 'required',
  });
  return send(c, await remember(c, 'add-proof', options, { session_hash: hash, user_id: profile.id }));
});

auth.post('/passkeys/options', async c => {
  const { hash, profile } = await requireSession(c);
  await requireOptionalCapacity(c);
  const { key, counter } = await assertion(c, 'add-proof', hash, profile.id);
  const store = c.get('store');
  if (!await store.finishAssertion(key, counter, Date.now(), null)) throw new ApiError('AUTH_REJECTED');
  const excluded = await store.keyIds(profile.id);
  if (excluded.length >= limits.passkeysPerAccount) throw new ApiError('CONFLICT');
  const options = await registrationOptions(c, profile.id, excluded);
  return send(c, await remember(c, 'add', options, { session_hash: hash, user_id: profile.id }));
});

auth.post('/passkeys/verify', async c => {
  const { hash, profile } = await requireSession(c);
  await requireOptionalCapacity(c);
  const input = await parse(c, registrationFinish);
  const flow = await consume(c, input.flow, 'add', hash);
  const key = await verifiedRegistration(c, input.credential, flow);
  if (!await c.get('store').addKey(profile.id, hash, key, Date.now())) throw new ApiError('AUTH_REJECTED');
  return send(c, { added: true });
});
