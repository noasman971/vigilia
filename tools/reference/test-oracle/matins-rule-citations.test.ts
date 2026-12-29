// Lignes de Divinum Officium que citent les leçons, les répons et le *Te Deum* de Matines (lot L13) : celles des règles de
// l'explication, et celles que les commentaires disent non portées. Exige la copie de Divinum Officium (npm run
// test:oracle) ; Perl n'est pas lancé.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { DEFAULT_CONTENT_PATHS } from '@vigilia/content-builder';
import { MATINS_RULES } from '../../../packages/liturgy-engine/src/explanation/rule-catalogue-office-matins.ts';
import { testRuleCitations, type Extracts } from './support/rule-citations.ts';

/** Bloc de la 3e leçon à un seul nocturne : homélie, ou vie du saint. */
const THIRD_LESSON: Extracts = ['if ($ltype1960 == LT1960_SUNDAY && $num == 3)', '}'];
const OWN_LESSON: Extracts = ['if (', '$lect = $w{"Lectio$num"};'];
const COMMON_LESSON: Extracts = ['} elsif (', 'Contract scripture from Commune for Rubrics 1960'];
const COMMON_AT_LAST: Extracts = ['if (!$lect && exists($commune{"Lectio$num"})) {', '}'];
const DIVERGED_TO_LEGEND: Extracts = ['} elsif (', ') {'];
const APOSTLE_RULE: Extracts = ['if ($rule =~ /StJamesRule=', '%w = StJamesRule('];

type LessonRuleId = Extract<
  keyof typeof MATINS_RULES,
  | `matins.${'lesson' | 'third-' | 'second-' | 'ninth-' | 'responsor' | 'te-deum' | 'epistle' | 'scripture'}${string}`
  | 'matins.sunday-homily'
  | 'matins.abridged-lesson'
>;

const EXTRACTS: Readonly<Record<LessonRuleId, readonly Extracts[]>> = {
  'matins.lessons-of-office': [OWN_LESSON],
  'matins.lessons-of-common': [COMMON_LESSON, COMMON_AT_LAST],
  'matins.third-lesson-of-office': [THIRD_LESSON, OWN_LESSON],
  'matins.third-lesson-of-common': [THIRD_LESSON, COMMON_LESSON, COMMON_AT_LAST],
  'matins.lessons-of-scripture': [
    ['} elsif ($rule =~ /Lectio1 tempora/i', 'setbuild2("subst: Lectio$num tempora");'],
    ['} elsif ($num < 3', '}'],
    ['} elsif (', '%w = %scrip unless'],
  ],
  'matins.lessons-of-christmas': [
    ['if ($rule =~ /Lectio1 (Oct|Temp)Nat/i) {', '%w = resolveTempNat('],
    ['sub resolveTempNat {', '}'],
  ],
  'matins.second-lesson-joined': [
    ['if (contract_scripture($num)) {', '}'],
    ['sub contract_scripture {', '}'],
  ],
  'matins.second-lesson-alone': [
    ['if (contract_scripture($num)) {', '}'],
    ['sub contract_scripture {', '}'],
  ],
  'matins.sunday-homily': [['if ($ltype1960 == LT1960_SUNDAY && $num == 3)', 'Lectio3: Diverged to Homily']],
  'matins.abridged-lesson': [
    DIVERGED_TO_LEGEND,
    ['if ($ltype1960 == LT1960_SANCTORAL && $num == 4)', '(#94/1960)'],
  ],
  'matins.second-nocturn-joined': [DIVERGED_TO_LEGEND, ['} else {', '}']],
  'matins.lesson-of-saint-paul': [['if ($ltype1960 == LT1960_SANCTORAL && $num == 4) {', '}']],
  'matins.lesson-of-month': [
    ['sub getC10readingname {', '}'],
    ['if ($commune{Rule} =~ /Special Lectio $num/) {', '}'],
  ],
  'matins.scripture-before-january-13': [
    ['#** handle initia table', '}'],
    // `initiarule`, `resolveitable` et `tferifile` se suivent.
    ['sub initiarule', '}'],
  ],
  // `StJamesRule`, puis `prevdayl1`.
  'matins.epistle-beginning': [APOSTLE_RULE, ['sub StJamesRule', '}']],
  'matins.scripture-of-apostle': [APOSTLE_RULE, ['# On Ss. Philippi et Jacobi, App', '}']],
  'matins.responsories-with-lessons': [
    ['exists($w{"Responsory$na 1960"})) {', '$resp = $w{"Responsory$na 1960"};'],
    ['} elsif (!(exists($winner{"Responsory$na"})', '$resp = $w{"Responsory$na"};'],
  ],
  'matins.responsories-of-office': [
    ['} elsif ($version =~ /1960/ && exists($commune{"Responsory$na"})) {', '}'],
    ['if (!$resp) {', '}'],
  ],
  'matins.responsories-of-weekday': [['} elsif ($rule =~ /Responsory Feria/i', '}']],
  'matins.third-responsory': [['if (contract_scripture($num, 1)', '}']],
  'matins.ninth-responsory': [['$dayname[0] =~ /(Adv|Quad)/i && $na == 3) {', '}']],
  'matins.responsory-alleluia': [
    ['sub matins_lectio_responsory_alleluia', '}'],
    ['matins_lectio_responsory_alleluia($resp, $lang) if alleluia_required('],
  ],
  'matins.responsory-gloria': [['sub responsory_gloria {', '}']],
  'matins.te-deum': [['sub tedeum_required {', '}']],
  'matins.te-deum-omitted': [['sub tedeum_required {', '}']],
};

describe('leçons, répons et *Te Deum* de Matines : première et dernière ligne de chaque plage citée', () => {
  testRuleCitations(MATINS_RULES, EXTRACTS);
});

/** Lignes que l'en-tête d'un module dit non portées : ce que chacune contient. */
const NOT_PORTED: readonly (readonly [module: string, cited: string, extracts: readonly string[]])[] = [
  ['lesson-source.ts', 'l. 1044-1049', ['$num == 4 && exists($commemoratio{"Lectio$num"})', '}']],
  ['lesson-text.ts', 'l. 1121-1283', ['# Lectio ultima', '}']],
  ['lesson-text.ts', 'l. 1053, et 878', ['# Remove Responsory2 if attached to Lectio2', '$w{Lectio2} =~ ']],
  ['lesson-text.ts', 'l. 1312', ["exists($winner{'In Finem Lectio'})"]],
];

describe('lignes non portées, dites par les commentaires', () => {
  const root = join(import.meta.dirname, '../../..');
  const perl = readFileSync(
    join(DEFAULT_CONTENT_PATHS.divinumOfficiumCache, 'web/cgi-bin/horas/specmatins.pl'),
    'utf8',
  ).split('\n');

  test.each(NOT_PORTED)('%s : (%s)', (module, cited, extracts) => {
    const source = readFileSync(join(root, 'packages/liturgy-engine/src/office/matins', module), 'utf8');
    expect(source).toContain(`(${cited})`);
    const numbers = cited.match(/\d+/gu)!.map(Number);
    expect(numbers).toHaveLength(extracts.length);
    for (const [index, number] of numbers.entries()) {
      expect(perl[number - 1], `l. ${number}`).toContain(extracts[index]);
    }
  });
});
