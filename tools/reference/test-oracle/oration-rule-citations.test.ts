// Lignes de Divinum Officium que citent les règles de l'oraison et des mémoires (lot L11) : l'explication les montre, et
// elles servent à retrouver le code porté. Pour chaque plage citée : un extrait de sa première et de sa dernière ligne.
// Un numéro faux d'une ligne échoue. Exige la copie de Divinum Officium (npm run test:oracle) ; Perl n'est pas lancé.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { DEFAULT_CONTENT_PATHS } from '@vigilia/content-builder';
import { OFFICE_ORATION_RULES } from '../../../packages/liturgy-engine/src/explanation/rule-catalogue-office-orations.ts';

const ORATIONS = join(DEFAULT_CONTENT_PATHS.divinumOfficiumCache, 'web/cgi-bin/horas/specials/orationes.pl');
if (!existsSync(ORATIONS)) {
  throw new Error(`Copie de Divinum Officium absente (${ORATIONS}) : lance « npm run contenu:sources ».`);
}
const LINES: readonly string[] = readFileSync(ORATIONS, 'utf8').split('\n');

type RuleId = keyof typeof OFFICE_ORATION_RULES;
/** Extraits de la première et de la dernière ligne d'une plage ; un seul pour une ligne citée seule. */
type Extracts = readonly [first: string, last?: string];

const EXTRACTS: Readonly<Record<RuleId, readonly Extracts[]>> = {
  'oration.own-collect': [
    [
      'if ($dayofweek > 0 && exists($winner{OratioW}) && $rank < 5) {',
      '# if none yet, look for Oratio of Vespers',
    ],
    ['if (!$w) {    # if none yet:', '}'],
  ],
  'oration.sunday-collect': [
    ['# Special handling for days during the suppressed octave of the Epiphany.', '}'],
    ['if ($winner =~ /Tempora/ && !$w) {', '}'],
  ],
  'oration.common-collect': [
    ['if (!$w) {    # if none yet, look in commune.', '}'],
    ['if (!$w && $commune) {', '}'],
  ],
  'oration.cited-office-collect': [
    ['if (!$w) {    # if none yet, look in commune.', '}'],
    ['if (!$w && $commune) {', '}'],
  ],
  'oration.greeting-already-said': [['} elsif (!$precesferiales) {', '}']],
  'oration.written-with-its-prayers': [['#* limit oratio', 'if ($rule !~ /Limit.*?Oratio/i) {']],
  'oration.joined-apostle': [['if ($horamajor && $winner{Rule} =~ /Sub unica conc/i) {', '}']],
  'oration.joined-apostle-at-major-hours': [
    ['#* deletes added commemoratio unless in laudes and vespers', '}'],
  ],
  'oration.commemoration': [['sub getcommemoratio {', '}']],
  'oration.commemoration-from-common': [
    ['if ($rank[3] =~ /(ex|vide)\\s+(.*)\\s*$/i) {', '} else {'],
    ['|| $c{Oratio};'],
    ['if (!$a) { $a = $c{"Ant $ind"}; }'],
    ['$v ||=', "|| $c{'Versum ' . (4 - $ind)}"],
  ],
  'oration.commemoration-from-cited-office': [
    ['if ($rank[3] =~ /(ex|vide)\\s+(.*)\\s*$/i) {', '} else {'],
    ['|| $c{Oratio};'],
    ['if (!$a) { $a = $c{"Ant $ind"}; }'],
    ['$v ||=', "|| $c{'Versum ' . (4 - $ind)}"],
  ],
  'oration.commemoration-from-psalter': [
    ['} else {', '}'],
    ['if ($wday =~ /tempora/i) {', '}'],
    ["|| getfrompsalterium('Versum', $ind, $lang)"],
  ],
  'oration.embedded-commemoration': [
    ['# add commemorated from winner', '}'],
    ['# add commemorated from cwinner', '}'],
    ['# add commemorated from commemo', '}'],
    ['sub getrefs {', '}'],
  ],
  'oration.vigil-commemoration': [['sub vigilia_commemoratio {', '}']],
  'oration.single-conclusion': [
    ['foreach my $key (sort keys %cc) {', '}'],
    ['if ((!checksuffragium() ', '}'],
    ['sub delconclusio {', '}'],
  ],
  'oration.two-conclusions': [
    ['if ((!checksuffragium() ', '}'],
    ['} elsif ($ostr =~ s/^(', '}'],
  ],
};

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
const findBlockEnd = (first: number): number => {
  const indent = /^\s*/u.exec(LINES[first - 1] ?? '')?.[0] ?? '';
  return LINES.findIndex((line, index) => index >= first && line.startsWith(`${indent}}`)) + 1;
};

describe('lignes de Divinum Officium citées par les règles de l’oraison et des mémoires', () => {
  test.each(Object.entries(EXTRACTS) as [RuleId, readonly Extracts[]][])('%s', (ruleId, extracts) => {
    const [source, ...others] = OFFICE_ORATION_RULES[ruleId].doSource;
    expect(others).toEqual([]);
    expect(source?.file).toBe('or');
    const ranges = parseRanges(source?.lines ?? '');
    expect(ranges).toHaveLength(extracts.length);
    for (const [index, [first, last]] of ranges.entries()) {
      const [start, end = start] = extracts[index]!;
      expect(LINES[first - 1], `l. ${first}`).toContain(start);
      expect(LINES[last - 1], `l. ${last}`).toContain(end);
      // « } » seul ne dit pas quel bloc finit : la plage commence par le bloc que cette accolade ferme.
      if (end === '}' && start.endsWith('{') && !start.startsWith('}')) {
        expect(findBlockEnd(first), `l. ${first}`).toBe(last);
      }
    }
  });
});
