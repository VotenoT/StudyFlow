import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createHash, randomBytes } from 'node:crypto';
import { expect, request as playwrightRequest, test, type APIRequestContext } from '@playwright/test';
import { assertionPayload, browserRegister, creationPayload, fixtures, uiRegister, virtualAuthenticator } from '../fixtures/browser';

const path = '/api/v1';
const origin = () => `http://localhost:${process.env.STUDYFLOW_TEST_PORT || '8790'}`;
const headers = () => ({ Origin: origin() });
const write = (client: APIRequestContext, endpoint: string, data: object) =>
  client.post(path + endpoint, { headers: headers(), data });

function sql(command: string) {
  return JSON.parse(execFileSync(process.execPath, ['node_modules/wrangler/bin/wrangler.js', 'd1', 'execute',
    'studyflow-local', '--local', '--persist-to', fixtures().persist, '--json', '--command', command],
  { encoding: 'utf8', env: { ...process.env, WRANGLER_HIDE_BANNER: 'true', WRANGLER_SEND_METRICS: 'false' } }));
}

test('cadastro, login WebAuthn e revogação real da sessão', async ({ page, request }) => {
  await virtualAuthenticator(page);
  await uiRegister(page, 'alice', 'Alice Teste');
  const [cookie] = await page.context().cookies();
  expect(cookie).toMatchObject({ name: '__Host-studyflow', secure: true, httpOnly: true, sameSite: 'Strict', path: '/' });
  expect(await page.evaluate(() => document.cookie)).not.toContain('__Host-studyflow');
  await page.getByRole('button', { name: 'Sair', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Acesse sua conta' })).toBeVisible();
  const stale = await request.get(path + '/me', { headers: { Cookie: `${cookie!.name}=${cookie!.value}` } });
  expect(stale.status()).toBe(401);
  await page.getByRole('button', { name: 'Entrar com passkey' }).click();
  await expect(page.getByRole('heading', { name: 'Olá, Alice Teste.' })).toBeVisible();
  const [replacement] = await page.context().cookies();
  expect(replacement?.value).not.toBe(cookie?.value);
});

test('rejeita registro e login reutilizados, desafio desconhecido e resposta vinculada a outro desafio', async ({ page }) => {
  await virtualAuthenticator(page);
  await page.goto('/');
  const registration = await browserRegister(page, 'bruno', 'Bruno Teste');
  expect(registration.status).toBe(200);
  expect((await write(page.request, '/auth/register/verify', registration.payload)).status()).toBe(403);
  const payload = await assertionPayload(page);
  const another = await write(page.request, '/auth/login/options', {});
  const differentFlow = (await another.json()).data.flow;
  expect((await write(page.request, '/auth/login/verify', { ...payload, flow: crypto.randomUUID() })).status()).toBe(403);
  expect((await write(page.request, '/auth/login/verify', { ...payload, flow: differentFlow })).status()).toBe(403);
  expect((await write(page.request, '/auth/login/verify', payload)).status()).toBe(200);
  expect((await write(page.request, '/auth/login/verify', payload)).status()).toBe(403);
});

test('valida expiração e verificação do usuário no servidor', async ({ page }) => {
  const { devtools, authenticatorId } = await virtualAuthenticator(page);
  await page.goto('/');
  expect((await browserRegister(page, 'racing', 'Conta Temporaria')).status).toBe(200);
  const expired = await assertionPayload(page);
  expect(expired.flow).toMatch(/^[a-f0-9-]+$/);
  sql(`UPDATE challenges SET expires_at = 0 WHERE id = '${expired.flow}'`);
  expect((await write(page.request, '/auth/login/verify', expired)).status()).toBe(403);
  await devtools.send('WebAuthn.setResponseOverrideBits', { authenticatorId, isBadUV: true });
  const unverified = await assertionPayload(page);
  expect((await write(page.request, '/auth/login/verify', unverified)).status()).toBe(403);
});

test('separa contas, nega acesso administrativo e processa concorrência e idempotência', async () => {
  const ids = [crypto.randomUUID(), crypto.randomUUID()];
  const clients: APIRequestContext[] = [];
  try {
    for (const id of ids) {
      const token = randomBytes(32).toString('hex');
      const hash = createHash('sha256').update(token).digest('hex');
      sql(`INSERT INTO users (id, display_name, created_at) VALUES ('${id}', 'Conta Fixture', ${Date.now()});
        INSERT INTO sessions VALUES ('${hash}', '${id}', ${Date.now() + 60_000})`);
      clients.push(await playwrightRequest.newContext({
        baseURL: origin(), extraHTTPHeaders: { Cookie: `__Host-studyflow=${token}` },
      }));
    }
    const [one, two] = clients as [APIRequestContext, APIRequestContext];
    const [original, other] = ids;
    const left = await one.get(origin() + path + '/me');
    const right = await two.get(origin() + path + '/me');
    const a = (await left.json()).data;
    const b = (await right.json()).data;
    expect(a.id).toBe(original);
    expect(b.id).toBe(other);
    expect((await one.get(origin() + path + '/admin/status')).status()).toBe(403);
    expect((await one.post(origin() + path + '/admin/invitations', { headers: headers(), data: {} })).status()).toBe(403);
    const update = (client: APIRequestContext, key: string, displayName: string, version: number) =>
      client.patch(origin() + path + '/me', { headers: { ...headers(), 'Idempotency-Key': key }, data: { displayName, version } });
    const key = crypto.randomUUID();
    const same = await Promise.all(Array.from({ length: 4 }, () => update(one, key, 'Alice Revisada', a.version)));
    expect(same.map(item => item.status())).toEqual([200, 200, 200, 200]);
    const current = (await same[0]!.json()).data;
    for (const item of same.slice(1)) expect((await item.json()).data).toEqual(current);
    expect(current.version).toBe(a.version + 1);
    const mismatch = await update(one, key, 'Outro Conteudo', a.version);
    expect((await mismatch.json()).error.code).toBe('IDEMPOTENCY_CONFLICT');
    const isolated = await update(two, key, 'Bruno Revisado', b.version);
    expect((await isolated.json()).data).toMatchObject({ id: b.id, displayName: 'Bruno Revisado' });
    const race = await Promise.all([
      update(one, crypto.randomUUID(), 'Alice Um', current.version),
      update(one, crypto.randomUUID(), 'Alice Dois', current.version),
    ]);
    expect(race.map(item => item.status()).sort()).toEqual([200, 409]);
    const after = await one.get(origin() + path + '/me');
    const afterProfile = (await after.json()).data;
    expect(afterProfile.version).toBe(a.version + 2);
    const replay = await update(one, key, 'Alice Revisada', a.version);
    expect((await replay.json()).data).toEqual(current);
    sql(`UPDATE idempotency SET expires_at = 0 WHERE user_id = '${original}' AND request_key = '${key}'`);
    const renewed = await update(one, key, 'Alice Expirado', afterProfile.version);
    expect((await renewed.json()).data.version).toBe(a.version + 3);
    expect(renewed.headers()['cache-control']).toBe('no-store');
  } finally {
    await Promise.all(clients.map(client => client.dispose()));
    for (const id of ids) sql(`DELETE FROM users WHERE id = '${id}'`);
  }
});

test('valida origem, conteúdo, tamanho e envelope sem segredos', async ({ request }) => {
  const invalidOrigin = await request.post(path + '/auth/logout', { headers: { Origin: 'https://example.invalid' }, data: {} });
  expect(invalidOrigin.status()).toBe(403);
  expect((await request.post(path + '/auth/logout', { data: {} })).status()).toBe(403);
  const malformed = await request.post(path + '/auth/logout', { headers: { ...headers(), 'Content-Type': 'application/json' }, data: '{' });
  expect(malformed.status()).toBe(400);
  expect((await request.post(path + '/auth/logout', { headers: { ...headers(), 'Content-Type': 'text/plain' }, data: '{}' })).status()).toBe(400);
  expect((await write(request, '/auth/logout', { filler: 'a'.repeat(33_000) })).status()).toBe(413);
  const marker = fixtures().invitations.admin!;
  const bad = await write(request, '/auth/register/options', { invite: marker, displayName: 'a'.repeat(60) });
  expect(bad.status()).toBe(400);
  const reply = await bad.text();
  expect(reply).not.toContain(marker);
  expect(JSON.parse(reply)).toMatchObject({ version: 1, error: { code: 'INVALID_REQUEST' } });
  const unknown = await request.get(path + '/unknown');
  expect(unknown.status()).toBe(404);
  expect(unknown.headers()['cache-control']).toBe('no-store');
  expect(readFileSync('.wrangler/e2e/worker.log', 'utf8')).not.toContain(marker);
  expect(sql('SELECT * FROM operational_logs')[0].results.every((row: object) =>
    Object.keys(row).every(key => ['id', 'event', 'time_bucket', 'expires_at'].includes(key)))).toBe(true);
});

test('layout móvel, módulos planejados, PWA e limpeza verificável no logout', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await virtualAuthenticator(page);
  await uiRegister(page, 'mobile', 'Conta Movel');
  await page.getByRole('button', { name: 'Módulos', exact: true }).click();
  expect(await page.getByText('Planejado', { exact: true }).count()).toBe(14);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.getByRole('button', { name: /^Tema / }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', /dark|light/);
  expect((await page.request.get('/manifest.webmanifest')).ok()).toBe(true);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    localStorage.setItem('studyflow-test', 'fake');
    sessionStorage.setItem('studyflow-test', 'fake');
    await caches.open('studyflow-test');
    await new Promise<void>((resolve, reject) => {
      const db = indexedDB.open('studyflow-test', 1);
      db.onupgradeneeded = () => db.result.createObjectStore('fixture');
      db.onsuccess = () => { db.result.close(); resolve(); };
      db.onerror = reject;
    });
  });
  await page.getByRole('button', { name: 'Sair', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Acesse sua conta' })).toBeVisible();
  expect(await page.evaluate(async () => ({
    local: localStorage.length, session: sessionStorage.length,
    databases: (await indexedDB.databases()).length, caches: await caches.keys(),
  }))).toEqual({ local: 0, session: 0, databases: 0, caches: ['studyflow-public-offline-v1'] });
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
  await page.context().setOffline(true);
  await page.goto('/offline-check');
  await expect(page.getByRole('heading', { name: 'Sem conexão' })).toBeVisible();
});

test('admin emite convite e a proteção de cotas preserva leitura e bloqueia operações opcionais', async ({ page }) => {
  await virtualAuthenticator(page);
  await uiRegister(page, 'admin', 'Admin Teste');
  const status = () => page.request.get(path + '/admin/status');
  expect((await (await status()).json()).data.quota).toBe('unknown');
  const invited = await write(page.request, '/admin/invitations', {});
  expect(invited.status()).toBe(200);
  expect((await invited.json()).data.invite).toMatch(/^[a-f0-9]{64}$/);
  try {
    sql(`INSERT INTO quota_snapshot VALUES (1, 70, ${Date.now()})`);
    expect((await (await status()).json()).data.quota).toBe('warning');
    sql('UPDATE quota_snapshot SET percent = 90');
    expect((await (await status()).json()).data.quota).toBe('restricted');
    expect((await write(page.request, '/admin/invitations', {})).status()).toBe(503);
    expect((await page.request.get(path + '/me')).status()).toBe(200);
  } finally {
    sql('DELETE FROM quota_snapshot');
  }
});

test('adiciona outra passkey somente após prova da conta', async ({ page }) => {
  const first = await virtualAuthenticator(page);
  await page.goto('/');
  expect((await browserRegister(page, 'limit0', 'Duas Passkeys')).status).toBe(200);
  const wrongFlow = await assertionPayload(page);
  expect((await write(page.request, '/auth/passkeys/options', wrongFlow)).status()).toBe(403);
  const proof = await assertionPayload(page, '/auth/passkeys/proof');
  const approved = await write(page.request, '/auth/passkeys/options', proof);
  expect(approved.status()).toBe(200);
  const { data } = await approved.json();
  await first.devtools.send('WebAuthn.removeVirtualAuthenticator', { authenticatorId: first.authenticatorId });
  await virtualAuthenticator(page);
  const second = await page.evaluate(async data => {
    const publicKey = PublicKeyCredential.parseCreationOptionsFromJSON(data.options);
    const credential = await navigator.credentials.create({ publicKey }) as PublicKeyCredential;
    return { flow: data.flow, credential: credential.toJSON() };
  }, data);
  expect((await write(page.request, '/auth/passkeys/verify', second)).status()).toBe(200);
  expect((await write(page.request, '/auth/logout', {})).status()).toBe(200);
  expect((await write(page.request, '/auth/login/verify', await assertionPayload(page))).status()).toBe(200);
  const profile = (await (await page.request.get(path + '/me')).json()).data;
  expect(profile.displayName).toBe('Duas Passkeys');
  expect(sql(`SELECT COUNT(*) AS n FROM passkeys WHERE user_id = '${profile.id}'`)[0].results[0].n).toBe(2);
});

test('limita a 10 contas e mantém convite de uso único sob concorrência', async ({ page, browser }) => {
  await virtualAuthenticator(page);
  await page.goto('/');
  const second = await browser.newPage();
  try {
    await virtualAuthenticator(second);
    await second.goto(origin());
    await page.bringToFront();
    const left = await creationPayload(page, 'limit1', 'Convite Concorrente A');
    await second.bringToFront();
    const right = await creationPayload(second, 'limit1', 'Convite Concorrente B');
    const race = await Promise.all([
      write(page.request, '/auth/register/verify', left),
      write(second.request, '/auth/register/verify', right),
    ]);
    expect(race.map(item => item.status()).sort()).toEqual([200, 403]);
    const { n } = sql('SELECT COUNT(*) AS n FROM users')[0].results[0];
    for (let i = n; i < 9; i++) {
      sql(`INSERT INTO users (id, display_name, created_at) VALUES ('${crypto.randomUUID()}', 'Conta Fixture', ${Date.now()})`);
    }
    await page.bringToFront();
    expect((await browserRegister(page, 'limit4', 'Decima Conta')).status).toBe(200);
    expect((await browserRegister(page, 'limit5', 'Conta Excedente')).status).toBe(403);
    expect(sql('SELECT COUNT(*) AS n FROM users')[0].results[0].n).toBe(10);
  } finally {
    await second.close();
  }
});

test('cron remove registros expirados e produz alerta de cota sanitizado', async ({ request }) => {
  const oldBucket = Date.now() - 8 * 86_400_000;
  sql(`INSERT INTO operational_logs (event,time_bucket,expires_at) VALUES ('db_failure',${oldBucket},0);
    INSERT INTO quota_snapshot VALUES (1, 73, ${Date.now()})`);
  try {
    const result = await request.get('/cdn-cgi/local/scheduled', { params: { cron: '*/5 * * * *' } });
    expect(result.status()).toBe(200);
    const logs = sql('SELECT event,time_bucket,expires_at FROM operational_logs ORDER BY id')[0].results;
    expect(logs).not.toContainEqual(expect.objectContaining({ time_bucket: oldBucket }));
    expect(logs).toContainEqual(expect.objectContaining({ event: 'quota_warning' }));
    for (const row of logs) expect(row.expires_at - row.time_bucket).toBe(7 * 86_400_000);
  } finally {
    sql('DELETE FROM quota_snapshot');
  }
});

test('limita o abuso de autenticação e informa o tempo de espera', async ({ request }) => {
  test.setTimeout(120_000);
  let result;
  for (let i = 0; i < 205; i++) {
    result = await write(request, '/auth/login/options', { invalid: true });
    if (result.status() === 429) break;
    expect(result.status()).toBe(400);
  }
  expect(result?.status()).toBe(429);
  expect(result?.headers()['retry-after']).toBe('60');
});
