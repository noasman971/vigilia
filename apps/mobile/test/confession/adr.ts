/** Ce que les essais du carnet lisent dans sa conception : menaces, phrases à valider, points du propriétaire. */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const source = readFileSync(
  fileURLToPath(new URL('../../../../docs/decisions/0013-carnet-de-confession.md', import.meta.url)),
  'utf8',
);

/** Une seule ligne, avec l'apostrophe de l'app. */
const flatten = (text: string): string => text.replace(/\s+/gu, ' ').replaceAll("'", '’').trim();

/** Texte d'une section, de son titre au titre suivant du même rang. */
function readSection(title: string): string {
  const level = title.split(' ')[0] ?? '';
  const body = source.split(`\n${title}\n`)[1]?.split(`\n${level} `)[0];
  if (body === undefined) throw new Error(`ADR 0013 : section « ${title} » introuvable`);
  return body;
}

/** Cases d'une ligne de tableau. */
const readRows = (section: string): readonly (readonly string[])[] =>
  section
    .split('\n')
    .filter((line) => line.startsWith('| '))
    .map((line) => line.slice(1, -1).split('|').map(flatten));

/** Tout l'ADR, pour y chercher une phrase mot pour mot. */
export const ADR_WORDS = flatten(source.replaceAll('\n> ', '\n'));

/** Tableau de la section 4 : numéro et verdict de chaque menace. */
export const THREATS = readRows(readSection('## 4. Menaces'))
  .filter(([number]) => /^\d+$/u.test(number ?? ''))
  .map((cells) => ({ number: Number(cells[0]), isUnprotected: /pas protégé/iu.test(cells.at(-1) ?? '') }));

/** Limites dites à la personne, dans l'ordre ; `only` : le seul cas où l'app les dit, « iPhone » par exemple. */
export const WRITTEN_LIMITS = [
  ...readSection("### Ce que l'app dit à la personne (mots à valider)").matchAll(
    /^> - (?:\*\(([^)]+)\)\* )?(.+)$/gmu,
  ),
].map(([, only, words]) => ({ only: only ?? null, words: flatten(words ?? '') }));

/** Tableau de la section 6 : clé, base, sens, et ce que voit la personne. */
export const VAULT_ROWS = readRows(readSection('## 6. Clé'));

/** Section 13 : l'option recommandée, ou décidée depuis, de chaque point. */
export const CHOSEN_OPTIONS: ReadonlyMap<number, string> = new Map(
  readRows(readSection('## 13. Points du propriétaire')).flatMap((cells) => {
    const option = /\(([ab])\)/u.exec(cells[4] ?? '')?.[1];
    return option === undefined ? [] : [[Number(cells[0]), option] as const];
  }),
);
