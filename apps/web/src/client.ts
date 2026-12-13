import { startAuthentication, startRegistration } from '@simplewebauthn/browser';
import type { PublicKeyCredentialCreationOptionsJSON, PublicKeyCredentialRequestOptionsJSON } from '@simplewebauthn/browser';
import { apiRoot, type Envelope, type ErrorCode } from '@studyflow/contracts/protocol';
import type { Profile } from '@studyflow/core';

export class RequestFailure extends Error {
  constructor(message: string, public readonly code: ErrorCode, public readonly requestId?: string) {
    super(message);
  }
}

export async function request<T>(path: string, method = 'GET', body?: object, key?: string): Promise<T> {
  const headers = new Headers();
  if (body) headers.set('Content-Type', 'application/json');
  if (key) headers.set('Idempotency-Key', key);
  const response = await fetch(apiRoot + path, {
    method, headers, signal: AbortSignal.timeout(15_000), body: body ? JSON.stringify(body) : undefined,
    credentials: 'same-origin', cache: 'no-store', redirect: 'error',
  }).catch(() => { throw new RequestFailure('Não foi possível conectar ao StudyFlow.', 'UNAVAILABLE'); });
  const result = await response.json().catch(() => null) as Envelope<T> | null;
  if (!result || result.version !== 1) throw new RequestFailure('O serviço está temporariamente indisponível.', 'UNAVAILABLE');
  if ('error' in result) throw new RequestFailure(result.error.message, result.error.code, result.error.requestId);
  if (!response.ok) throw new RequestFailure('O serviço está temporariamente indisponível.', 'UNAVAILABLE');
  return result.data;
}

type Flow<T> = { flow: string; options: T };
export const me = () => request<Profile>('/me');

export async function signIn() {
  const { flow, options } = await request<Flow<PublicKeyCredentialRequestOptionsJSON>>('/auth/login/options', 'POST', {});
  const credential = await startAuthentication({ optionsJSON: options });
  await request('/auth/login/verify', 'POST', { flow, credential });
}

export async function register(displayName: string, invite: string) {
  const { flow, options } = await request<Flow<PublicKeyCredentialCreationOptionsJSON>>('/auth/register/options', 'POST', { displayName, invite });
  const credential = await startRegistration({ optionsJSON: options });
  await request('/auth/register/verify', 'POST', { flow, credential });
}

export async function addPasskey() {
  const proof = await request<Flow<PublicKeyCredentialRequestOptionsJSON>>('/auth/passkeys/proof', 'POST', {});
  const assertion = await startAuthentication({ optionsJSON: proof.options });
  const { flow, options } = await request<Flow<PublicKeyCredentialCreationOptionsJSON>>('/auth/passkeys/options', 'POST', {
    flow: proof.flow, credential: assertion,
  });
  const credential = await startRegistration({ optionsJSON: options });
  await request('/auth/passkeys/verify', 'POST', { flow, credential });
}

export function failureText(problem: unknown) {
  if (problem instanceof RequestFailure) {
    return problem.requestId ? `${problem.message} Referência ${problem.requestId}.` : problem.message;
  }
  return 'A passkey não pôde ser usada. Verifique o dispositivo e tente novamente.';
}
