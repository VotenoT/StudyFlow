export const DAY = 86_400_000;
export const limits = {
  accounts: 10, albumBytes: 100_000_000, photoBytes: 2_000_000,
  importBytes: 256_000, logsMs: 7 * DAY, offlineQueueMs: 7 * DAY,
  idempotencyMs: 10 * DAY, warning: 70, restriction: 90, criticalCpuP95Ms: 7,
  challengeMs: 120_000, sessionMs: 12 * 3_600_000, passkeysPerAccount: 8,
} as const;
export type Role = 'student' | 'admin';
export interface Profile {
  id: string;
  displayName: string;
  role: Role;
  version: number;
}
export type Operation = 'profile.update';
export type QuotaState = 'normal' | 'warning' | 'restricted' | 'unknown';

export function canManageInvitations(role: Role): boolean {
  return role === 'admin';
}

export function quotaState(percent: number | null): QuotaState {
  if (percent === null || !Number.isFinite(percent) || percent < 0) return 'unknown';
  if (percent >= limits.restriction) return 'restricted';
  if (percent >= limits.warning) return 'warning';
  return 'normal';
}

export function profileUpdateContent(input: Pick<Profile, 'version' | 'displayName'>): string {
  return JSON.stringify([input.version, input.displayName]);
}

export function nextProfile(profile: Profile, displayName: string): Profile {
  return { ...profile, displayName, version: profile.version + 1 };
}
