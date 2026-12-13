import { createHash, randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';

const args = process.argv.slice(2);
if (args.length > 1 || (args[0] && !['student', 'admin'].includes(args[0]))) {
  throw new Error('Use npm run invite:local -- student ou admin.');
}
const role = args[0] || 'student';
const invite = randomBytes(32).toString('hex');
const hash = createHash('sha256').update(invite).digest('hex');
const expires = Date.now() + 86_400_000;
const sql = `INSERT INTO invitations (token_hash,expires_at,role) VALUES ('${hash}',${expires},'${role}')`;
const result = spawnSync(process.execPath, ['node_modules/wrangler/bin/wrangler.js', 'd1', 'execute',
  'studyflow-local', '--local', '--command', sql], { stdio: 'ignore' });
if (result.status !== 0) throw new Error('Não foi possível gerar o convite. Execute npm run db:init.');
process.stdout.write(invite + '\n');
