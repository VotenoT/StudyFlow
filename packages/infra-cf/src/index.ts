import { and, eq, gt } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { limits, nextProfile, quotaState, type Profile } from '@studyflow/core';
import { passkeys, sessions, users } from './schema';

export type Purpose = 'register' | 'login' | 'add-proof' | 'add';
export type Challenge = {
  id: string;
  purpose: Purpose;
  challenge: string;
  expires_at: number;
  user_id: string | null;
  session_hash: string | null;
  invite_hash: string | null;
  display_name: string | null;
};
export type Passkey = Pick<typeof passkeys.$inferSelect, 'id' | 'publicKey' | 'counter'>;
export type Event = 'db_failure' | 'cleanup_failure' | 'quota_warning' | 'quota_restricted';
const cleanupTables = ['challenges', 'sessions', 'invitations', 'rate_limits', 'operational_logs'] as const;

export function storage(db: D1Database) {
  const orm = drizzle(db);
  const stmt = (sql: string, ...params: (string | number | null)[]) => db.prepare(sql).bind(...params);
  const profileFields = { id: users.id, displayName: users.displayName, role: users.role, version: users.version };
  return {
    async ready() {
      await db.prepare('SELECT version FROM users LIMIT 1').first();
    },
    async profile(tokenHash: string, now: number) {
      const [profile] = await orm.select(profileFields).from(sessions).innerJoin(users, eq(sessions.userId, users.id))
        .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, now))).limit(1);
      return profile;
    },
    async logout(tokenHash: string) {
      await orm.delete(sessions).where(eq(sessions.tokenHash, tokenHash)).run();
    },
    async invitationExists(hash: string, now: number) {
      return Boolean(await stmt('SELECT 1 FROM invitations WHERE token_hash = ? AND expires_at > ? AND claimed_by IS NULL', hash, now).first());
    },
    async invite(hash: string, expires: number) {
      await stmt('INSERT INTO invitations (token_hash, expires_at) VALUES (?, ?)', hash, expires).run();
    },
    async remember(flow: Challenge) {
      await stmt('INSERT INTO challenges VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        flow.id, flow.purpose, flow.challenge, flow.expires_at, flow.user_id,
        flow.session_hash, flow.invite_hash, flow.display_name).run();
    },
    consume(id: string, purpose: Purpose, sessionHash: string | null, now: number) {
      return stmt('DELETE FROM challenges WHERE id = ? AND purpose = ? AND session_hash IS ? AND expires_at > ? RETURNING *',
        id, purpose, sessionHash, now).first<Challenge>();
    },
    async authenticateKey(id: string) {
      const [credential] = await orm.select().from(passkeys).where(eq(passkeys.id, id)).limit(1);
      return credential;
    },
    async keyIds(userId: string) {
      return orm.select({ id: passkeys.id }).from(passkeys).where(eq(passkeys.userId, userId));
    },
    async register(flow: Challenge, key: Passkey, sessionHash: string, now: number) {
      if (!flow.invite_hash || !flow.user_id || !flow.display_name) return false;
      const results = await db.batch([
        stmt('UPDATE invitations SET claimed_by = ? WHERE token_hash = ? AND claimed_by IS NULL AND expires_at > ? AND (SELECT COUNT(*) FROM users) < ?',
          flow.user_id, flow.invite_hash, now, limits.accounts),
        stmt('INSERT INTO users (id, display_name, role, created_at) SELECT ?, ?, role, ? FROM invitations WHERE token_hash = ? AND claimed_by = ?',
          flow.user_id, flow.display_name, now, flow.invite_hash, flow.user_id),
        stmt('INSERT INTO passkeys (id, user_id, public_key, counter, created_at) SELECT ?, id, ?, ?, ? FROM users WHERE id = ?',
          key.id, key.publicKey, key.counter, now, flow.user_id),
        stmt('INSERT INTO sessions (token_hash, user_id, expires_at) SELECT ?, id, ? FROM users WHERE id = ?',
          sessionHash, now + limits.sessionMs, flow.user_id),
      ]);
      return results[0]?.meta.changes === 1;
    },
    async addKey(userId: string, sessionHash: string, key: Passkey, now: number) {
      const result = await stmt(`INSERT INTO passkeys (id, user_id, public_key, counter, created_at)
        SELECT ?, ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM passkeys WHERE user_id = ?) < ?
        AND EXISTS (SELECT 1 FROM sessions WHERE token_hash = ? AND user_id = ? AND expires_at > ?)
        ON CONFLICT (id) DO NOTHING`, key.id, userId, key.publicKey, key.counter, now,
        userId, limits.passkeysPerAccount, sessionHash, userId, now).run();
      return result.meta.changes === 1;
    },
    async finishAssertion(key: { id: string; userId: string; counter: number }, nextCounter: number, now: number, newSession: string | null) {
      const update = stmt('UPDATE passkeys SET counter = ? WHERE id = ? AND user_id = ? AND counter = ?',
        nextCounter, key.id, key.userId, key.counter);
      if (!newSession) return (await update.run()).meta.changes === 1;
      const result = await db.batch([update, stmt(`INSERT INTO sessions (token_hash, user_id, expires_at)
        SELECT ?, ?, ? WHERE changes() = 1`, newSession, key.userId, now + limits.sessionMs)]);
      return result[1]?.meta.changes === 1;
    },
    async hit(bucket: string, cap: number, expires: number) {
      const result = await stmt(`INSERT INTO rate_limits VALUES (?, 1, ?)
        ON CONFLICT (bucket) DO UPDATE SET hits = hits + 1 WHERE hits < ?`, bucket, expires, cap).run();
      return result.meta.changes === 1;
    },
    async updateProfile(profile: Profile, sessionHash: string, input: { version: number; displayName: string },
      key: string, digest: string, now: number) {
      const response = JSON.stringify(nextProfile({ ...profile, version: input.version }, input.displayName));
      const results = await db.batch([
        stmt(`DELETE FROM idempotency WHERE user_id = ? AND operation = 'profile.update' AND request_key = ? AND expires_at <= ?`,
          profile.id, key, now),
        stmt(`INSERT INTO idempotency (user_id, operation, request_key, digest, response, expires_at)
          SELECT id, 'profile.update', ?, ?, ?, ? FROM users WHERE id = ? AND version = ?
          AND EXISTS (SELECT 1 FROM sessions WHERE token_hash = ? AND user_id = ? AND expires_at > ?)
          ON CONFLICT (user_id, operation, request_key) DO NOTHING`,
          key, digest, response, now + limits.idempotencyMs, profile.id, input.version, sessionHash, profile.id, now),
        stmt(`SELECT digest, response FROM idempotency WHERE user_id = ? AND operation = 'profile.update' AND request_key = ?
          AND EXISTS (SELECT 1 FROM sessions WHERE token_hash = ? AND user_id = ? AND expires_at > ?)`,
          profile.id, key, sessionHash, profile.id, now),
      ]);
      const row = results[2]?.results[0] as { digest: string; response: string } | undefined;
      if (!row) return { kind: 'version' } as const;
      if (row.digest !== digest) return { kind: 'key' } as const;
      return { kind: 'success', profile: JSON.parse(row.response) as Profile } as const;
    },
    async quota(now: number) {
      const row = await stmt('SELECT percent, observed_at FROM quota_snapshot WHERE id = 1')
        .first<{ percent: number; observed_at: number }>();
      return quotaState(row && row.observed_at <= now && now - row.observed_at <= 3_600_000 ? row.percent : null);
    },
    async record(event: Event, now: number) {
      const hour = now - (now % 3_600_000);
      await stmt('INSERT OR IGNORE INTO operational_logs (event, time_bucket, expires_at) VALUES (?, ?, ?)',
        event, hour, hour + limits.logsMs).run();
    },
    async cleanup(now: number) {
      const expired = cleanupTables.map(table => stmt(
        `DELETE FROM ${table} WHERE rowid IN (SELECT rowid FROM ${table} WHERE expires_at <= ? ORDER BY expires_at LIMIT 512)`, now));
      return db.batch([...expired, stmt(`DELETE FROM idempotency WHERE (user_id, operation, request_key) IN
        (SELECT user_id, operation, request_key FROM idempotency WHERE expires_at <= ? ORDER BY expires_at LIMIT 512)`, now)]);
    },
  };
}

export type Store = ReturnType<typeof storage>;
