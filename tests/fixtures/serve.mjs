import { randomBytes, createHash } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const port = process.env.STUDYFLOW_TEST_PORT || '8790';
const out = resolve(process.env.STUDYFLOW_FIXTURE_DIR || '.wrangler/e2e');
mkdirSync(out, { recursive: true });
const persist = mkdtempSync(resolve(out, 'd1-'));
const origin = `http://localhost:${port}`;
const environment = { ...process.env, CI: 'true', WRANGLER_SEND_METRICS: 'false', WRANGLER_HIDE_BANNER: 'true' };
const wrangler = 'node_modules/wrangler/bin/wrangler.js';
function cli(args) {
  const output = spawnSync(process.execPath, [wrangler, ...args, '--persist-to', persist], { encoding: 'utf8', env: environment });
  if (output.status !== 0) throw new Error(`Wrangler local falhou: ${output.stderr}`);
}
cli(['d1', 'migrations', 'apply', 'studyflow-local', '--local']);
const invitations = {};
const values = [];
const now = Date.now();
for (const label of ['alice', 'bruno', 'racing', 'mobile', 'admin', ...Array.from({ length: 7 }, (_, i) => `limit${i}`)]) {
  const invite = randomBytes(32).toString('hex');
  invitations[label] = invite;
  const hash = createHash('sha256').update(invite).digest('hex');
  values.push(`('${hash}',${now + 86_400_000},'${label === 'admin' ? 'admin' : 'student'}')`);
}
cli(['d1', 'execute', 'studyflow-local', '--local', '--command',
  `INSERT INTO invitations (token_hash,expires_at,role) VALUES ${values.join(',')}`]);
writeFileSync(resolve(out, 'data.json'), JSON.stringify({ invitations, persist }), { mode: 0o600 });
const worker = spawn(process.execPath, [wrangler, 'dev', '--ip', '127.0.0.1', '--port', port,
  '--persist-to', persist, '--var', `APP_ORIGIN:${origin}`, '--inspector-port', '0', '--test-scheduled', '--show-interactive-dev-session=false'],
  { stdio: ['ignore', 'pipe', 'pipe'], env: environment });
const log = resolve(out, 'worker.log');
writeFileSync(log, '', { mode: 0o600 });
for (const [input, output] of [[worker.stdout, process.stdout], [worker.stderr, process.stderr]]) {
  input.on('data', buffer => {
    writeFileSync(log, buffer, { flag: 'a' });
    output.write(buffer);
  });
}
for (const signal of ['SIGTERM', 'SIGINT']) process.once(signal, () => worker.kill(signal));
worker.once('exit', code => { process.exitCode = code || 0; });
