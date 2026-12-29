// Lignes de Divinum Officium (DO) que citent les règles d'un lot : l'explication les montre, et elles servent à retrouver
// le code porté. Pour chaque plage citée : un extrait de sa première et de sa dernière ligne. Un numéro faux d'une ligne
// échoue. Exige la copie de DO ; Perl n'est pas lancé.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { DEFAULT_CONTENT_PATHS } from '@vigilia/content-builder';
import type { DoSourceCitation } from '../../../../packages/liturgy-engine/src/explanation/citations.ts';

const COPY = DEFAULT_CONTENT_PATHS.divinumOfficiumCache;

/** Dossier du Perl de l'office, dans la copie. */
const HOURS_DIRECTORY = 'web/cgi-bin/horas';
if (!existsSync(join(COPY, HOURS_DIRECTORY))) {
  throw new Error(`Copie de Divinum Officium absente (${COPY}) : lance « npm run contenu:sources ».`);
}

/** Abrégés de `docs/office.md` ; un autre fichier est cité par son chemin. */
const FILES: Readonly<Record<string, string>> = {
  ps: `${HOURS_DIRECTORY}/specials/psalmi.pl`,
  sp: `${HOURS_DIRECTORY}/specials.pl`,
  ho: `${HOURS_DIRECTORY}/horas.pl`,
  sm: `${HOURS_DIRECTORY}/specmatins.pl`,
  hc: `${HOURS_DIRECTORY}/horascommon.pl`,
  or: `${HOURS_DIRECTORY}/specials/orationes.pl`,
};

/** Extraits de la première et de la dernière ligne d'une plage ; un seul pour une ligne citée seule. */
export type Extracts = readonly [first: string, last?: string];

const readLines = (file: string): readonly string[] =>
  readFileSync(join(COPY, FILES[file] ?? file), 'utf8').split('\n');

/** Plages « l. 122, 232-239 », bornes comprises. */
const parseRanges = (text: string): readonly (readonly [first: number, last: number])[] =>
  text
    .replace(/^l\. /u, '')
    .split(', ')
    .map((range) => {
      const [first = '', last = first] = range.split('-');
      return [Number(first), Number(last)];
    });

/** Ligne qui ferme le bloc ouvert à cette ligne : même retrait, « } » en tête. */
const findBlockEnd = (lines: readonly string[], first: number): number => {
  const indent = /^\s*/u.exec(lines[first - 1] ?? '')?.[0] ?? '';
  return lines.findIndex((line, index) => index >= first && line.startsWith(`${indent}}`)) + 1;
};

/**
 * Un test par règle : la plage citée commence et finit par les lignes attendues.
 * @param rules Règles du lot, avec leurs lignes de DO.
 * @param extracts Extraits, par règle ; il en faut un par plage citée.
 */
export function testRuleCitations<RuleId extends string>(
  rules: Readonly<Record<RuleId, { readonly doSource: readonly DoSourceCitation[] }>>,
  extracts: Readonly<Record<RuleId, readonly Extracts[]>>,
): void {
  test.each(Object.entries(extracts) as [RuleId, readonly Extracts[]][])('%s', (ruleId, expected) => {
    const [source] = rules[ruleId].doSource;
    if (source === undefined) throw new Error(`Règle sans ligne de DO : ${ruleId}.`);
    const { file, lines: cited } = source;
    const lines = readLines(file);
    const ranges = parseRanges(cited);
    expect(ranges).toHaveLength(expected.length);
    for (const [index, [first, last]] of ranges.entries()) {
      const [start, end = start] = expected[index]!;
      expect(lines[first - 1], `l. ${first}`).toContain(start);
      expect(lines[last - 1], `l. ${last}`).toContain(end);
      // « } » seul ne dit pas quel bloc finit : la plage commence par le bloc que cette accolade ferme.
      if (end === '}' && start.endsWith('{')) expect(findBlockEnd(lines, first), `l. ${first}`).toBe(last);
    }
  });
}
