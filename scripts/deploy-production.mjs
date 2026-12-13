import { readFile, writeFile, unlink } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';

const args = process.argv.slice(2);
if (args.length > 1 || (args.length && args[0] !== '--dry-run')) throw new Error('Opção inválida.');
const dryRun = args[0] === '--dry-run';
const databaseId = process.env.STUDYFLOW_D1_DATABASE_ID;
if (!databaseId || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(databaseId)) {
  throw new Error('Configure STUDYFLOW_D1_DATABASE_ID com o ID do D1 de produção.');
}

const config = JSON.parse(await readFile('wrangler.jsonc', 'utf8'));
const host = 'studyflow.kaio2511henrique.workers.dev';
config.name = 'studyflow';
config.workers_dev = true;
config.vars = { STAGE: 'production', APP_ORIGIN: `https://${host}`, RP_ID: host };
config.d1_databases[0].database_id = databaseId;
config.d1_databases[0].database_name = process.env.STUDYFLOW_D1_DATABASE_NAME || 'studyflow-production';
delete config.r2_buckets;

const filename = '.wrangler-production.json';
function wrangler(...command) {
  const { status, error } = spawnSync(process.execPath,
    ['node_modules/wrangler/bin/wrangler.js', ...command, '--config', filename], { stdio: 'inherit' });
  if (error) throw error;
  if (status !== 0) throw new Error('O Wrangler não concluiu a operação.');
}
await writeFile(filename, JSON.stringify(config), { flag: 'wx' });
try {
  if (!dryRun) {
    const variables = spawnSync(process.execPath, ['node_modules/wrangler/bin/wrangler.js',
      'secret', 'list', '--config', filename], { encoding: 'utf8' });
    if (variables.status !== 0 || !/"name"\s*:\s*"RATE_SECRET"/.test(variables.stdout)) {
      throw new Error('Configure RATE_SECRET no Worker studyflow e confirme o acesso ao ambiente de produção.');
    }
    wrangler('d1', 'migrations', 'apply', 'DB', '--remote');
  }
  wrangler('deploy', ...(dryRun ? ['--dry-run', '--outdir', 'test-results/production'] : []));
} finally {
  await unlink(filename);
}
