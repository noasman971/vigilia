// Laudes et Vêpres sans base (phase 5, lot L10) : un psautier de remplissage, et l'heure d'un jour simple, à compléter.
// Les numéros de psaumes sont des nombres ; aucun texte liturgique.
import type { FileId } from '@vigilia/content-schema';
import { parseRuleLines } from '../../src/data/rule-lines.ts';
import { listRecordedSteps, type ExplanationParameters } from '../../src/explanation/explanation-step.ts';
import type { MajorHour, MajorHourContext } from '../../src/office/lauds-vespers/major-hour-context.ts';
import { readOfficeRule } from '../../src/office/office-rule.ts';
import type { OfficeTextDay } from '../../src/office/texts/office-day.ts';
import { createOfficeTexts } from '../../src/office/texts/office-texts.ts';
import type { EngineSettings } from '../../src/settings.ts';
import { createDecisionContext, createTestCalendarData, type TestHeader } from './calendar-data.ts';
import { createTestTextLookup } from './mass-texts.ts';
import { TEST_ALLELUIA } from './minor-hours.ts';
import { officeSections, TEST_OFFICE_DAY, TEST_OFFICE_FILE } from './office-texts.ts';

const LINES = [1, 2, 3, 4, 5];
const DAYS = [0, 1, 2, 3, 4, 5, 6];

/** Cinq antiennes sans psaumes : « Propria 1 * ficta. ». */
export const buildAntiphons = (name: string): string =>
  LINES.map((line) => `${name} ${line} * ficta.`).join('\n');

/**
 * Tableau d'une heure : « Laudes1 2 * ficta.;;32 », le mercredi, deuxième ligne. Chaque schéma a sa centaine : le
 * numéro du psaume dit d'où il vient.
 */
const buildTable = (name: string, hundred: number) =>
  DAYS.map((day) => [
    `Day${day} ${name}`,
    LINES.map((line) => `${name} ${line} * ficta.;;${hundred + 10 * day + line}`).join('\n'),
  ]);

/** Psautier de remplissage : premier schéma de 1 à 65, second à partir de 101, Vêpres à partir de 201. */
const TEST_PSALTER: readonly TestHeader[] = [
  ...officeSections(
    'Psalterium/Psalmi/Psalmi major',
    Object.fromEntries([
      ...buildTable('Laudes1', 0),
      ...buildTable('Laudes2', 100),
      ...buildTable('Vespera', 200),
      ...DAYS.slice(1).map((day) => [`Day${day} Laudes3`, buildAntiphons(`Adventus ${day}`)]),
    ]) as Record<string, string>,
  ),
  ...officeSections('Psalterium/Psalmi/Psalmi minor', { Pasch: 'Allelúja, * ficta, allelúja.' }),
];

/** Commun de test, sauf si `common.file` en nomme un autre. */
export const TEST_COMMON_FILE = 'Commune/C4a';

/** Heure d'un jour de test. */
export type TestMajorHour = {
  readonly hour?: MajorHour;
  /** Ce qui change du mardi 7 juillet 2026. */
  readonly day?: Partial<OfficeTextDay>;
  readonly laudsScheme?: 1 | 2;
  /** [Rule] de l'office. */
  readonly rule?: string;
  /** Sections de l'office. */
  readonly own?: Readonly<Record<string, string>>;
  /** Commun de l'office, avec ses sections et sa [Rule] ; aucun par défaut. */
  readonly common?: {
    readonly type: 'ex' | 'vide';
    /** `TEST_COMMON_FILE` par défaut. */
    readonly file?: FileId;
    readonly sections?: Readonly<Record<string, string>>;
  };
  /** Autres textes. */
  readonly headers?: readonly TestHeader[];
  readonly settings?: EngineSettings;
};

/**
 * Contexte de Laudes ou de Vêpres.
 * @param input Ce qui change du jour simple : une fête sans antiennes à elle, un mardi à Laudes.
 */
export function createTestMajorHour(input: TestMajorHour = {}): MajorHourContext {
  const { hour = 'lauds', laudsScheme = 1, rule = '', own = {}, common, settings } = input;
  const commonFile = common?.file ?? TEST_COMMON_FILE;
  const day: OfficeTextDay = {
    ...TEST_OFFICE_DAY,
    side: hour === 'lauds' ? 2 : 3,
    commune: common === undefined ? null : { type: common.type, file: commonFile },
    ...input.day,
    hour,
    rule,
  };
  const headers = [
    ...TEST_PSALTER,
    ...TEST_ALLELUIA,
    ...officeSections(input.day?.file ?? TEST_OFFICE_FILE, { Rule: rule, ...own }),
    ...officeSections(commonFile, common?.sections ?? {}),
    ...(input.headers ?? []),
  ];
  const texts = createOfficeTexts(day, {
    data: createTestCalendarData({ headers }),
    texts: createTestTextLookup(headers),
    decisions: createDecisionContext(settings?.policy, settings?.overrides),
  });
  const { date, dayOfWeek, side, week, file } = day;
  const readRule = (text: string) => readOfficeRule(parseRuleLines(text));
  return {
    office: { date, dayOfWeek, side, week, file, laudsScheme },
    rules: {
      office: readRule(rule),
      commune: common === undefined ? null : readRule(common.sections?.['Rule'] ?? ''),
    },
    texts,
  };
}

/** Règles notées, dans l'ordre. */
export const listMajorRules = (context: MajorHourContext): readonly string[] =>
  listMajorSteps(context).map(([ruleId]) => ruleId);

/** Règles notées, chacune avec les paramètres de sa phrase. */
export const listMajorSteps = ({
  texts,
}: MajorHourContext): readonly (readonly [string, ExplanationParameters])[] =>
  listRecordedSteps(texts.reader.decisions.recorder).map(({ ruleId, parameters }) => [ruleId, parameters]);
