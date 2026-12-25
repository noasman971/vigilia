// Lignes de Divinum Officium que citent les règles des petites heures et de Complies (lot L9) : l'explication les montre,
// et elles servent à retrouver le code porté. Pour chaque plage citée : un extrait de sa première et de sa dernière ligne.
// Un numéro faux d'une ligne échoue. Exige la copie de Divinum Officium (npm run test:oracle) ; Perl n'est pas lancé.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { DEFAULT_CONTENT_PATHS } from '@vigilia/content-builder';
import { MINOR_HOUR_RULES } from '../../../packages/liturgy-engine/src/explanation/rule-catalogue-office-minor-hours.ts';

const COPY = DEFAULT_CONTENT_PATHS.divinumOfficiumCache;
const HOURS = 'web/cgi-bin/horas';
if (!existsSync(join(COPY, HOURS))) {
  throw new Error(`Copie de Divinum Officium absente (${COPY}) : lance « npm run contenu:sources ».`);
}

/** Abrégés de `docs/office.md` ; un autre fichier est cité par son chemin. */
const FILES: Readonly<Record<string, string>> = {
  ps: `${HOURS}/specials/psalmi.pl`,
  sp: `${HOURS}/specials.pl`,
  ho: `${HOURS}/horas.pl`,
};

type RuleId = keyof typeof MINOR_HOUR_RULES;
/** Extraits de la première et de la dernière ligne d'une plage ; un seul pour une ligne citée seule. */
type Extracts = readonly [first: string, last?: string];

const WEEKDAY: readonly Extracts[] = [['my $i = 2 * $dayofweek;', '$psalms = chompd($psalmi[$i + 1]);']];
const SEASON: readonly Extracts[] = [['if ($winner =~ /tempora/i || $dayname[0] =~ /pasc/i) {', '}']];
const HYMN: readonly Extracts[] = [['} else {    # minor hours', '}']];
const CHAPTER: readonly Extracts[] = [['sub capitulum_minor {', '}']];
const RESPONSORY: readonly Extracts[] = [['sub minor_reponsory {', '}']];
const CANTICLE: readonly Extracts[] = [['sub canticum {', '}']];

const EXTRACTS: Readonly<Record<RuleId, readonly Extracts[]>> = {
  'minorhour.weekday-psalms': WEEKDAY,
  'minorhour.sunday-psalms': [['if ( ', '}']],
  'minorhour.psalm-53-at-prime': [
    ['$psalms =~ s/117/53/;'],
    ['$rule =~ /Psalmi\\s*(?:minores)*\\s*Dominica/i', '/Nat|Pasc6/i) { $feastflag = 0; }'],
    ['#prima psalm set for feasts', '}'],
  ],
  'minorhour.athanasian-creed': [['#quicumque', '}']],
  'minorhour.without-antiphon': [['/Minores sine Antiphona/i', "setbuild2('Sine antiphonae');"]],
  'minorhour.proper-antiphon': [
    ["if ($hora ne 'Completorium') {", 'getproprium("Ant $hora", $lang, 0);'],
    ['if ($w) {', '}'],
  ],
  'minorhour.lauds-antiphon': [['sub getanthoras {', '}']],
  'minorhour.season-antiphon': SEASON,
  'minorhour.paschal-antiphon': SEASON,
  'minorhour.psalter-antiphon': [['$ant = chompd($psalmi[$i]);']],
  'minorhour.ordinary-hymn': HYMN,
  'minorhour.pentecost-hymn': HYMN,
  'minorhour.season-chapter': CHAPTER,
  'minorhour.proper-chapter': CHAPTER,
  'minorhour.season-responsory': RESPONSORY,
  'minorhour.proper-responsory': RESPONSORY,
  'compline.sunday-psalms': [
    ['if ( ', '}'],
    ['#psalmi dominica rule for completorium', '}'],
  ],
  'compline.weekday-psalms': WEEKDAY,
  'compline.easter-canticle-antiphons': CANTICLE,
  'compline.easter-canticle-without-antiphon': CANTICLE,
  'compline.marian-antiphon': [['if ($item =~ /Antiphona finalis/) {', '}']],
};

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

describe('lignes de Divinum Officium citées par les règles des petites heures et de Complies', () => {
  test.each(Object.entries(EXTRACTS) as [RuleId, readonly Extracts[]][])('%s', (ruleId, extracts) => {
    const [source] = MINOR_HOUR_RULES[ruleId].doSource;
    if (source === undefined) throw new Error(`Règle sans ligne de DO : ${ruleId}.`);
    const { file, lines: cited } = source;
    const lines = readLines(file);
    const ranges = parseRanges(cited);
    expect(ranges).toHaveLength(extracts.length);
    for (const [index, [first, last]] of ranges.entries()) {
      const [start, end = start] = extracts[index]!;
      expect(lines[first - 1], `l. ${first}`).toContain(start);
      expect(lines[last - 1], `l. ${last}`).toContain(end);
      // « } » seul ne dit pas quel bloc finit : la plage commence par le bloc que cette accolade ferme.
      if (end === '}' && start.endsWith('{')) expect(findBlockEnd(lines, first), `l. ${first}`).toBe(last);
    }
  });
});
