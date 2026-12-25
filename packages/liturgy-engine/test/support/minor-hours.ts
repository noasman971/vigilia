// Petites heures et Complies sans base (phase 5, lot L9) : un psautier de remplissage, et l'heure d'un jour simple, à
// compléter. Les numéros de psaumes sont des nombres ; aucun texte liturgique.
import { parseRuleLines } from '../../src/data/rule-lines.ts';
import { listRecordedSteps } from '../../src/explanation/explanation-step.ts';
import type { MinorHourContext, PsalterHour } from '../../src/office/minor-hours/minor-hour-context.ts';
import { readOfficeRule } from '../../src/office/office-rule.ts';
import type { OfficeHour } from '../../src/office/office-types.ts';
import { DIVINUM_OFFICIUM_HOURS, type OfficeTextDay } from '../../src/office/texts/office-day.ts';
import { createOfficeTexts } from '../../src/office/texts/office-texts.ts';
import type { EngineSettings } from '../../src/settings.ts';
import { createDecisionContext, createTestCalendarData, type TestHeader } from './calendar-data.ts';
import { createTestTextLookup } from './mass-texts.ts';
import { officeSections, TEST_OFFICE_DAY } from './office-texts.ts';

const DAYS = [0, 1, 2, 3, 4, 5, 6];

/** Deux lignes par férie : « Dies 2 = Antiphona Tertia 2 * ficta. », puis « 21,22 » (jour 2, deux psaumes). */
const buildHourTable = (name: string): string =>
  DAYS.map((day) => `Dies ${day} = Antiphona ${name} ${day} * ficta.\n${day}1,${day}2`).join('\n');

/** Section d'un temps : une antienne par rang de Laudes ; la 4e, que nulle heure ne dit, est vide. */
const buildSeasonTable = (name: string): string =>
  [1, 2, 3, 4, 5].map((rank) => `${rank} = ${rank === 4 ? '' : `Tempus ${name} ${rank}.`}`).join('\n');

/** Psautier de remplissage : le tableau des psaumes. Prime du dimanche commence par 117. */
export const TEST_PSALTER: readonly TestHeader[] = officeSections('Psalterium/Psalmi/Psalmi minor', {
  Prima: buildHourTable('Prima')
    .replace('\n01,02', "\n117,118(1-'16b'), 118(17-32)")
    .replace('21,22', '21,22,[46]'),
  Tertia: buildHourTable('Tertia'),
  Sexta: buildHourTable('Sexta'),
  Nona: buildHourTable('Nona'),
  Completorium: buildHourTable('Completorium'),
  Adv2: buildSeasonTable('Adv2'),
  Adv43: buildSeasonTable('Adv43'),
  Quad: buildSeasonTable('Quad'),
  Pasch: 'Alleluia ficta.\nAlia.\nAlia.\nAlia.\nAlia.',
});

/** Mot du temps pascal, lu dans les prières. */
export const TEST_ALLELUIA: readonly TestHeader[] = officeSections('Psalterium/Common/Prayers', {
  Alleluia: 'v. Allelúja.',
});

/** Heure d'un jour de test. */
export type TestMinorHour = {
  readonly hour?: OfficeHour;
  /** Ce qui change du mardi 7 juillet 2026. */
  readonly day?: Partial<OfficeTextDay>;
  readonly rank?: number;
  readonly laudsScheme?: 1 | 2;
  /** [Rule] de l'office, et celle de son commun « ex ». */
  readonly rule?: string;
  readonly exCommuneRule?: string;
  /** Psautier, à la place de `TEST_PSALTER`. */
  readonly psalter?: readonly TestHeader[];
  /** Sections en plus du psautier. */
  readonly headers?: readonly TestHeader[];
  /** Faux : la base n'a pas le mot « Allelúja » (`TEST_ALLELUIA`). */
  readonly hasAlleluiaWord?: boolean;
  readonly settings?: EngineSettings;
};

/**
 * Contexte d'une petite heure ou de Complies.
 * @param input Ce qui change du jour simple : une fête du rang 3, à Tierce.
 */
export function createTestMinorHour(input: TestMinorHour = {}): MinorHourContext {
  const { hour = 'terce', rank = 3, laudsScheme = 1, rule = '', exCommuneRule, settings } = input;
  const day: OfficeTextDay = { ...TEST_OFFICE_DAY, side: 2, ...input.day, hour, rule };
  const alleluia = input.hasAlleluiaWord === false ? [] : TEST_ALLELUIA;
  const headers = [...(input.psalter ?? TEST_PSALTER), ...alleluia, ...(input.headers ?? [])];
  const decisions = createDecisionContext(settings?.policy, settings?.overrides);
  const texts = createOfficeTexts(day, {
    data: createTestCalendarData({ headers }),
    texts: createTestTextLookup(headers),
    decisions,
  });
  const { date, dayOfWeek, side, week, file } = day;
  return {
    office: { kind: 'day', concurrent: null, hour, date, dayOfWeek, side, week, file, rank, laudsScheme },
    rules: {
      office: readOfficeRule(parseRuleLines(rule)),
      exCommune: exCommuneRule === undefined ? null : readOfficeRule(parseRuleLines(exCommuneRule)),
    },
    texts,
  };
}

/** Nom de l'heure dans les sections. */
export const nameHour = (hour: PsalterHour): string => DIVINUM_OFFICIUM_HOURS[hour];

/** Règles notées, dans l'ordre. */
export const listRules = ({ texts }: MinorHourContext): readonly string[] =>
  listRecordedSteps(texts.reader.decisions.recorder).map(({ ruleId }) => ruleId);
