import { readFileSync } from 'node:fs';

const [input] = process.argv.slice(2);
if (!input) throw new Error('Informe um JSON com os contadores da conta.');
const data = JSON.parse(readFileSync(input, 'utf8'));
const bounds = {
  workerRequests: 100_000,
  d1RowsRead: 5_000_000,
  d1RowsWritten: 100_000,
  d1AccountBytes: 5_000_000_000,
  d1LargestDatabaseBytes: 500_000_000,
};
const optionalR2 = { r2GbMonths: 10, r2ClassA: 1_000_000, r2ClassB: 10_000_000 };
if (Object.keys(optionalR2).some(key => Object.hasOwn(data, key))) Object.assign(bounds, optionalR2);
const values = Object.entries(bounds).map(([key, limit]) => {
  const value = data[key];
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) throw new Error(`Contador inválido: ${key}`);
  return value / limit * 100;
});
const now = Date.now();
const observedAt = Date.parse(data.observedAt);
if (!Number.isFinite(observedAt) || observedAt > now || now - observedAt > 3_600_000) {
  throw new Error('observedAt deve ser o horário ISO da medição válida, com no máximo uma hora.');
}
const percent = Math.ceil(Math.max(...values) * 100) / 100;
if (!Number.isFinite(percent)) throw new Error('Percentual inválido');
process.stdout.write(`INSERT INTO quota_snapshot VALUES (1, ${percent}, ${observedAt})
ON CONFLICT(id) DO UPDATE SET percent = excluded.percent, observed_at = excluded.observed_at
WHERE excluded.observed_at >= quota_snapshot.observed_at;\n`);
