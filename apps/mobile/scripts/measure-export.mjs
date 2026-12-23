/**
 * Mesure l'app exportée par « expo export --platform android » : code, base, polices, autres actifs.
 *
 * Ce n'est pas la taille de l'APK (le moteur natif s'y ajoute, le store compresse) : c'est la part que nos
 * changements font varier. Échoue aussi si le code n'est pas compilé pour Hermes, ou si la base manque.
 *
 * Usage, depuis apps/mobile : node scripts/measure-export.mjs [dossier=dist] [--check]
 * Avec --check, code 1 si une partie dépasse son plafond (export-budget.json, en octets).
 */
import { appendFileSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const BUDGET_FILE = fileURLToPath(new URL('../export-budget.json', import.meta.url));
const LABELS = { bundle: 'Code', database: 'Base de contenu', fonts: 'Polices', other: 'Autres actifs' };
const PART_OF_EXTENSION = { db: 'database', ttf: 'fonts', otf: 'fonts' };

const options = process.argv.slice(2);
const isChecked = options.includes('--check');
const directory = options.find((option) => !option.startsWith('--')) ?? 'dist';

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));
const formatMegabytes = (bytes) => `${(bytes / 1e6).toFixed(2).replace('.', ',')} Mo`;

/** Octets de chaque partie, d'après la liste que l'export écrit (`metadata.json`). */
function measureParts({ bundle, assets }) {
  const sizeOf = (path) => statSync(join(directory, path)).size;
  const sizes = { bundle: sizeOf(bundle), database: 0, fonts: 0, other: 0 };
  for (const { path, ext } of assets) sizes[PART_OF_EXTENSION[ext] ?? 'other'] += sizeOf(path);
  return sizes;
}

function listProblems(bundle, sizes, budget) {
  const problems = Object.keys(LABELS)
    .filter((part) => sizes[part] > budget[part])
    .map((part) => `${LABELS[part]} : plafond dépassé (${formatMegabytes(budget[part])}).`);
  if (!bundle.endsWith('.hbc')) problems.push('Code non compilé pour Hermes : « .hbc » attendu.');
  if (sizes.database === 0) problems.push("Base de contenu absente de l'export (npm run contenu:app).");
  return problems;
}

const { android } = readJson(join(directory, 'metadata.json')).fileMetadata;
const budget = readJson(BUDGET_FILE);
const sizes = measureParts(android);
const report = [
  '| Partie | Taille | Plafond |',
  '|---|---|---|',
  ...Object.entries(LABELS).map(
    ([part, label]) => `| ${label} | ${formatMegabytes(sizes[part])} | ${formatMegabytes(budget[part])} |`,
  ),
].join('\n');
console.log(report);
if (budget.status !== undefined) console.log(`Plafonds : ${budget.status}`);
if (process.env.GITHUB_STEP_SUMMARY) {
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## App Android exportée\n\n${report}\n`);
}

if (isChecked) {
  const problems = listProblems(android.bundle, sizes, budget);
  for (const problem of problems) console.error(`::error::${problem}`);
  process.exitCode = problems.length === 0 ? 0 : 1;
}
