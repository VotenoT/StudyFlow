import { describe, expect, it } from 'vitest';
import { DAY, canManageInvitations, limits, nextProfile, profileUpdateContent, quotaState, type Profile } from './index';

describe('Core independente', () => {
  const student: Profile = { id: 'student-01', displayName: 'Conta fictícia', role: 'student', version: 1 };

  it('incrementa a versão sem modificar a entidade anterior', () => {
    expect(nextProfile(student, 'Nome de teste')).toEqual({ ...student, displayName: 'Nome de teste', version: 2 });
    expect(student.displayName).toBe('Conta fictícia');
    expect(student.version).toBe(1);
  });

  it('normaliza a ordem do conteúdo e distingue alterações de nome e versão', () => {
    const canonical = profileUpdateContent(student);
    expect(profileUpdateContent({ version: student.version, displayName: student.displayName })).toBe(canonical);
    expect(profileUpdateContent({ ...student, version: 2 })).not.toBe(canonical);
    expect(profileUpdateContent({ ...student, displayName: 'Outra conta' })).not.toBe(canonical);
  });

  it('restringe convites administrativos ao papel admin', () => {
    expect(canManageInvitations('admin')).toBe(true);
    expect(canManageInvitations('student')).toBe(false);
  });

  it.each([[null, 'unknown'], [NaN, 'unknown'], [-1, 'unknown'], [Infinity, 'unknown'],
    [0, 'normal'], [69.99, 'normal'], [70, 'warning'], [89.99, 'warning'],
    [90, 'restricted'], [100, 'restricted']] as const)('classifica uso %s como %s', (used, state) => {
    expect(quotaState(used)).toBe(state);
  });

  it('preserva os limites operacionais', () => {
    expect(limits).toMatchObject({
      accounts: 10, albumBytes: 100_000_000, photoBytes: 2_000_000, importBytes: 256_000,
      logsMs: 7 * DAY, offlineQueueMs: 7 * DAY, idempotencyMs: 10 * DAY, criticalCpuP95Ms: 7,
    });
  });
});
