// Contexte des psaumes et des prières de l'office pour les tests sans base (lot L5) : un office réduit à ce
// qu'ils lisent, et une petite base en mémoire. Textes de remplissage (« versus fictus »…), aucun texte
// liturgique, sauf « Allelúja », que le code cherche.
import { parseCivilDate } from '../../src/dates/civil-date.ts';
import { listRecordedSteps } from '../../src/explanation/explanation-step.ts';
import type { PrayerContext, PrayerOffice } from '../../src/office/prayers/prayer-context.ts';
import { createTextConditionContext } from '../../src/text/text-conditions.ts';
import { createDecisionContext, createTestCalendarData, type TestHeader } from './calendar-data.ts';
import { createTestTextLookup } from './mass-texts.ts';

/** Section d'une prière commune. */
export const prayer = (section: string, text: string): TestHeader => ({
  domain: 'horas',
  file: 'Psalterium/Common/Prayers',
  section,
  text,
});

/** Fichier d'un psaume. */
export const psalmFile = (number: number, lines: readonly string[]): TestHeader => ({
  domain: 'horas',
  file: `Psalterium/Psalmorum/Psalm${number}`,
  section: '__preamble',
  text: lines.join('\n'),
});

/** Prières de remplissage, sous leur nom de la base. */
export const TEST_PRAYERS: readonly TestHeader[] = [
  prayer('Gloria', 'V. Gloria ficta.\nR. Sicut fictum.'),
  prayer('Gloria1', 'V. Gloria brevis ficta.'),
  prayer('Requiem', 'V. Requies ficta.\nR. Et lux ficta.'),
  prayer('Alleluia', 'v. Allelúja.\nv. Laus ficta.'),
  prayer('Alleluia Duplex', 'Allelúja, allelúja.'),
  prayer('Benedicamus Domino', 'V. Versus fictus.\nR. Responsum fictum.'),
  prayer(
    'Dominus',
    'V. Salutatio ficta.\nR. Responsio ficta.\nV. Exauditio ficta.\nR. Clamor fictus.\n/:avis fictus:/',
  ),
  prayer('Divinum auxilium', 'Auxilium fictum.\nEt cum fictis. Fiat.'),
  prayer('Pater fictum', 'v. Oratio ficta.\nR. Fiat fictum.'),
  {
    domain: 'horas',
    file: 'Psalterium/Common/Translate',
    section: 'Gloria omittitur',
    text: 'Omissio ficta',
  },
];

/** Office d'une heure ; le reste est une férie du temps après la Pentecôte. */
export type TestPrayerOffice = Partial<Omit<PrayerOffice, 'kind'>> & {
  readonly kind?: PrayerOffice['kind'];
  readonly concurrentFile?: string;
};

/** Contexte de test. */
export function createPrayerContext(
  { concurrentFile, kind = 'day', ...given }: TestPrayerOffice = {},
  texts: readonly TestHeader[] = TEST_PRAYERS,
  hasRequiemInsteadOfGloria = false,
  decisions = createDecisionContext(),
): PrayerContext {
  const base = {
    hour: 'vespers',
    side: 3,
    dayOfWeek: 3,
    week: 'Pent10',
    file: 'Tempora/Pent10-3',
    ...given,
  } as const;
  const concurrent = concurrentFile === undefined ? null : { file: concurrentFile };
  const office: PrayerOffice = kind === 'day' ? { kind, concurrent, ...base } : { kind, ...base };
  const conditions = createTextConditionContext({
    date: parseCivilDate('2026-08-05'),
    dayOfWeek: base.dayOfWeek,
    week: base.week,
    massNumber: 1,
    winnerFile: base.file,
    winnerTitle: '',
    winnerRule: '',
    retainedCommemoration: null,
    commune: null,
  });
  return {
    office,
    rules: { office: { hasRequiemInsteadOfGloria } },
    reader: {
      data: createTestCalendarData(),
      texts: createTestTextLookup(texts),
      domain: 'horas',
      date: parseCivilDate('2026-08-05'),
      conditions,
      decisions,
      sources: [],
    },
  };
}

/** Règles notées, dans l'ordre. */
export const listNotedRules = (context: PrayerContext): readonly string[] =>
  listRecordedSteps(context.reader.decisions.recorder).map(({ ruleId }) => ruleId);
