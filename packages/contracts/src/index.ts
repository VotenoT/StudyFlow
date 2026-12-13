import { z } from 'zod';

export * from './protocol';

const b64 = z.string().min(1).max(16_384).regex(/^[A-Za-z0-9_-]+$/);
export const inviteCode = z.string().regex(/^[a-f0-9]{64}$/);
export const flowId = z.uuid();
export const displayName = z.string().trim().min(2).max(48).regex(/^[\p{L}\p{M}\p{N} ._-]+$/u);
export const registerStart = z.strictObject({ invite: inviteCode, displayName });
export const updateProfile = z.strictObject({ displayName, version: z.number().int().min(1).max(2_147_483_646) });
export const idempotencyKey = z.uuidv4();
export const emptyBody = z.strictObject({});

const credential = {
  id: b64,
  rawId: b64,
  type: z.literal('public-key'),
  authenticatorAttachment: z.enum(['platform', 'cross-platform']).optional(),
  clientExtensionResults: z.record(z.string(), z.unknown()),
};
export const registrationFinish = z.strictObject({
  flow: flowId,
  credential: z.strictObject({
    ...credential,
    response: z.object({
      clientDataJSON: b64, attestationObject: b64,
    }),
  }),
});
export const assertionFinish = z.strictObject({
  flow: flowId,
  credential: z.strictObject({
    ...credential,
    response: z.object({
      clientDataJSON: b64, authenticatorData: b64, signature: b64, userHandle: b64.optional(),
    }),
  }),
});
