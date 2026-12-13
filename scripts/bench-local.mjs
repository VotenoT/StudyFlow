import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright';

const port = process.env.STUDYFLOW_BENCH_PORT || '8791';
const origin = `http://localhost:${port}`;
const fixtureDir = '.wrangler/benchmark';
const wrangler = 'node_modules/wrangler/bin/wrangler.js';
const worker = spawn(process.execPath, ['tests/fixtures/serve.mjs'], {
  env: { ...process.env, STUDYFLOW_TEST_PORT: port, STUDYFLOW_FIXTURE_DIR: fixtureDir },
  stdio: 'ignore',
});
let browser;

function summarize(values) {
  const ordered = [...values].sort((a, b) => a - b);
  const percentile = q => Number(ordered[Math.ceil(q * ordered.length) - 1].toFixed(2));
  return { n: ordered.length, p50Ms: percentile(.5), p95Ms: percentile(.95) };
}

async function ready() {
  for (let i = 0; i < 150; i++) {
    if (worker.exitCode !== null) throw new Error('A execução local do Wrangler foi encerrada.');
    const result = await fetch(origin + '/api/v1/health', { signal: AbortSignal.timeout(500) }).catch(() => null);
    if (result?.ok) return;
    await delay(250);
  }
  throw new Error('O Worker local não ficou pronto.');
}

try {
  await ready();
  const { invitations, persist } = JSON.parse(await readFile(fixtureDir + '/data.json', 'utf8'));
  browser = await chromium.launch({ executablePath: process.env.STUDYFLOW_CHROMIUM });
  const page = await browser.newPage();
  const devtools = await page.context().newCDPSession(page);
  await devtools.send('WebAuthn.enable');
  await page.goto(origin);
  const raw = {};
  async function sample(job) {
    const samples = await page.evaluate(async job => {
      const samples = {};
      async function measure(path, method = 'GET', data, headers = {}) {
        const start = performance.now();
        const response = await fetch('/api/v1' + path, {
          method, headers: { ...headers, ...(data ? { 'Content-Type': 'application/json' } : {}) },
          body: data ? JSON.stringify(data) : undefined,
        });
        const payload = await response.json();
        if (!response.ok) throw new Error(`${path} respondeu ${response.status}`);
        (samples[method + ' ' + path] ??= []).push(performance.now() - start);
        return payload.data;
      }
      async function passkey(label, work) {
        const started = performance.now();
        const credential = await work();
        (samples[label] ??= []).push(performance.now() - started);
        return credential.toJSON();
      }
      if (job.invite) {
        const start = await measure('/auth/register/options', 'POST', { invite: job.invite, displayName: job.displayName });
        const createOptions = PublicKeyCredential.parseCreationOptionsFromJSON(start.options);
        const credential = await passkey('Chromium create', () => navigator.credentials.create({ publicKey: createOptions }));
        await measure('/auth/register/verify', 'POST', { flow: start.flow, credential });
        await measure('/auth/logout', 'POST', {});
      } else if (job.login) {
        const start = await measure('/auth/login/options', 'POST', {});
        const getOptions = PublicKeyCredential.parseRequestOptionsFromJSON(start.options);
        const credential = await passkey('Chromium get', () => navigator.credentials.get({ publicKey: getOptions }));
        await measure('/auth/login/verify', 'POST', { flow: start.flow, credential });
      } else {
        for (let i = 0; i < 32; i++) {
          await measure('/health');
          const profile = await measure('/me');
          const data = { version: profile.version, displayName: `Conta Medicao ${i}` };
          const headers = { 'Idempotency-Key': crypto.randomUUID() };
          await measure('/me', 'PATCH', data, headers);
        }
      }
      return samples;
    }, job);
    for (const [label, timings] of Object.entries(samples)) (raw[label] ??= []).push(...timings);
  }
  let authenticatorId;
  for (const [index, invite] of Object.values(invitations).slice(0, 6).entries()) {
    if (authenticatorId) await devtools.send('WebAuthn.removeVirtualAuthenticator', { authenticatorId });
    ({ authenticatorId } = await devtools.send('WebAuthn.addVirtualAuthenticator', { options: {
      protocol: 'ctap2', transport: 'usb', hasResidentKey: true, hasUserVerification: true,
      isUserVerified: true, automaticPresenceSimulation: true,
    } }));
    await sample({ invite, displayName: `Conta Medicao ${index}` });
  }
  for (let i = 0; i < 16; i++) await sample({ login: true });
  await sample({});
  const cookie = (await page.context().cookies()).find(item => item.name === '__Host-studyflow');
  const hash = createHash('sha256').update(cookie.value).digest('hex');
  const d1 = {};
  const timestamp = Date.now();
  for (const [label, sql] of Object.entries({
    profileJoin: `SELECT u.id,u.display_name,u.role,u.version FROM sessions s JOIN users u ON s.user_id=u.id
      WHERE s.token_hash='${hash}' AND s.expires_at>${timestamp} LIMIT 1;`,
    idempotencyRead: `SELECT digest,response FROM idempotency WHERE user_id=(SELECT user_id FROM sessions
      WHERE token_hash='${hash}') AND operation='profile.update' LIMIT 1;`,
    rateBucketWrite: `INSERT INTO rate_limits VALUES ('benchmark-fixture',1,${timestamp + 60_000});`,
  })) {
    const result = JSON.parse(execFileSync(process.execPath, [wrangler, 'd1', 'execute', 'studyflow-local', '--local',
      '--persist-to', persist, '--json', '--command', sql], {
      encoding: 'utf8', env: { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_HIDE_BANNER: 'true' },
    }))[0].meta;
    d1[label] = { rowsRead: result.rows_read ?? null, rowsWritten: result.rows_written ?? null, changes: result.changes ?? null };
  }
  const output = {
    runtime: 'Wrangler/workerd local', chromium: browser.version(), node: process.version,
    httpAndBrowser: Object.fromEntries(Object.entries(raw).map(([name, values]) => [name, summarize(values)])),
    sampledLocalD1Statements: d1,
    workerFreeCpu: null,
  };
  await mkdir('test-results', { recursive: true });
  await writeFile('test-results/bench-local.json', JSON.stringify(output, null, 2) + '\n');
  process.stdout.write(JSON.stringify(output, null, 2) + '\n');
} finally {
  await browser?.close();
  if (worker.exitCode === null) {
    const closed = once(worker, 'exit');
    worker.kill('SIGTERM');
    await closed;
  }
}
