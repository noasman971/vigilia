/**
 * Clés comparées d'une heure de l'office : `hours.<heure>.<clé>` (phase 5, lot L2).
 *
 * Trois sources, côté Divinum Officium :
 * - `state` : ce que `precedence` décide (office, côté, mémoires…) ;
 * - `content` : une partie de l'heure, avant l'affichage. Le gabarit décide des parties dites, et parfois de
 *   leur texte : une oraison qui suit des prières n'a pas son « Dómine, exáudi » ;
 * - `whole` : l'heure entière, ordre des parties et lignes fixes compris.
 *
 * Une heure « Special » (triduum, défunts) n'appelle presque aucune fonction. Une clé `content` à laquelle
 * l'oracle ne donne alors aucune valeur n'est pas comparée, mais comptée à part ; les autres le sont
 * (martyrologe de Prime, le 2 novembre).
 */
import type { ComparableValue } from './comparable-day.ts';
import { identifyOfficeCommemoration } from './commemoration-key.ts';
import { displayOracleHour } from './hours-display.ts';
import {
  ORACLE_HOUR_NAMES,
  type HourListPart,
  type HourTextPart,
  type OracleHour,
  type OracleHourContent,
  type OracleHourName,
} from './hours-line.ts';
import { mapDivinumOfficiumColor, normalizeFileName, normalizeLiturgyText } from './normalize-liturgy.ts';

/** Heures sous le nom du moteur (`OFFICE_HOURS` de `@vigilia/liturgy-engine`), dans l'ordre du jour. */
export const HOUR_IDS = ['matins', 'lauds', 'prime', 'terce', 'sext', 'none', 'vespers', 'compline'] as const;

/** Heure, sous le nom du moteur. */
export type HourId = (typeof HOUR_IDS)[number];

/** D'où vient la valeur de Divinum Officium. */
export type HourKeySource = 'state' | 'content' | 'whole';

/** Définition d'une clé. */
export type HourKeyDefinition = {
  readonly key: string;
  readonly source: HourKeySource;
  /** Heures où elle existe. */
  readonly hours: readonly HourId[];
  /** Parties de `content` qu'elle lit : chaque partie rendue par l'oracle doit avoir sa clé. */
  readonly parts: readonly string[];
  readonly read: (hour: OracleHour) => ComparableValue;
};

const LITTLE_HOURS = ['terce', 'sext', 'none'] as const;
const LAUDS_AND_VESPERS = ['lauds', 'vespers'] as const;
const EVENING_HOURS = ['vespers', 'compline'] as const;

/**
 * Lignes d'une heure : `normalizeLiturgyText`, puis les espaces en tête et en fin d'un appel de psaume ôtées. Le tableau
 * du psautier en a (« 26(1-6), 26(7-14), 27 » ; « 9(2-11 ) » à Matines), et DO les garde : « &psalm(- 26,7,14) »,
 * « &psalm( 27) », « &psalm(9,2,11 ) ». Le psaume est le même.
 */
function normalizeScriptLines(text: string): string {
  return normalizeLiturgyText(text)
    .replace(/^&psalm\((-?) +/gmu, '&psalm($1')
    .replace(/^(&psalm\([^)\n]*?) +\)$/gmu, '$1)');
}

/**
 * Texte d'une clé dans la forme comparée, pour les deux côtés : `normalizeScriptLines` ; un texte vide ou fait de
 * lignes vides vaut `null`.
 * @param text Texte d'avant l'affichage, ou `null`.
 */
export function normalizeHourText(text: string | null): string | null {
  const normalized = text === null ? '' : normalizeScriptLines(text);
  return normalized === '' ? null : normalized;
}

function normalizeFile(file: string | null): string | null {
  return file === null ? null : normalizeFileName(file);
}

function defineState(
  key: string,
  read: HourKeyDefinition['read'],
  hours: readonly HourId[] = HOUR_IDS,
): HourKeyDefinition {
  return { key, source: 'state', hours, parts: [], read };
}

function defineText(part: HourTextPart, hours: readonly HourId[]): HourKeyDefinition {
  const read = (hour: OracleHour): ComparableValue => normalizeHourText(hour.content[part]);
  return { key: part, source: 'content', hours, parts: [part], read };
}

function defineList(part: HourListPart, hours: readonly HourId[]): HourKeyDefinition {
  const read = (hour: OracleHour): ComparableValue => hour.content[part].map(normalizeLiturgyText);
  return { key: part, source: 'content', hours, parts: [part], read };
}

/**
 * Nocturnes et leçons de Matines sous leurs clés, dans la forme comparée : la même lecture pour l'oracle et pour le
 * moteur. Un nocturne : ses antiennes et ses psaumes, puis son verset. Une leçon ou un répons absents valent la chaîne
 * vide.
 * @param content Parties de Matines, avant l'affichage.
 */
export function readMatinsLists({
  nocturns,
  lessons,
}: Pick<OracleHourContent, 'nocturns' | 'lessons'>): Readonly<
  Record<'nocturns' | 'lessons' | 'responsories' | 'teDeum', ComparableValue>
> {
  const normalize = (text: string | null) => normalizeHourText(text) ?? '';
  return {
    nocturns: nocturns.flatMap(({ psalmody, versicle }) => [normalize(psalmody), normalize(versicle)]),
    lessons: lessons.map(({ lesson }) => normalize(lesson)),
    responsories: lessons.map(({ responsory }) => normalize(responsory)),
    teDeum: lessons.length === 0 ? null : lessons.some(({ hasTeDeum }) => hasTeDeum),
  };
}

function defineMatinsList(
  key: keyof ReturnType<typeof readMatinsLists>,
  part: 'nocturns' | 'lessons',
): HourKeyDefinition {
  const read = ({ content }: OracleHour): ComparableValue => readMatinsLists(content)[key];
  return { key, source: 'content', hours: ['matins'], parts: [part], read };
}

/** Identifiants des mémoires dites, dans l'ordre : les mêmes que `horas.laudesCommemorations`. */
function readCommemorationIds({ commemorations, state }: OracleHour): ComparableValue {
  return commemorations?.map(({ source }) => identifyOfficeCommemoration(source, state.winner)) ?? null;
}

/** Heure entière avant l'affichage : étiquette, puis lignes, section après section. */
function readScript({ sections }: OracleHour): ComparableValue {
  return sections.map(({ label, script }) => normalizeScriptLines(`#${label}\n${script ?? ''}`));
}

/**
 * Heure entière telle que Divinum Officium l'affiche, mise en page ôtée : balises, blancs, étiquettes. Ces dernières sont
 * dans `script`.
 */
function readDisplay(hour: OracleHour): ComparableValue {
  const text = displayOracleHour(hour);
  return text === '' ? null : text;
}

/** Clés, dans l'ordre des rapports. */
export const HOUR_KEY_DEFINITIONS: readonly HourKeyDefinition[] = [
  defineState('winner', ({ state }) => normalizeFileName(state.winner)),
  defineState('rank', ({ state }) => (state.rank === null ? null : Number(state.rank))),
  defineState('side', ({ state }) => state.side),
  defineState('color', ({ state }) => mapDivinumOfficiumColor(state.color)),
  defineState('commune', ({ state }) => normalizeFile(state.commune)),
  defineState('week', ({ state }) => state.week),
  defineState('dayOfWeek', ({ state }) => state.dayOfWeek),
  defineState('laudsScheme', ({ state }) => state.laudesScheme),
  defineState('monthWeek', ({ state }) => state.monthWeek),
  defineState('scripture', ({ state }) => normalizeFile(state.scripture), ['matins']),
  defineState('concurrent', ({ state }) => normalizeFile(state.concurrent), EVENING_HOURS),
  { ...defineState('commemorations', readCommemorationIds, LAUDS_AND_VESPERS), source: 'content' },
  defineText('prelude', ['matins', 'lauds', 'vespers']),
  defineText('invitatory', ['matins']),
  defineText('hymn', HOUR_IDS),
  defineMatinsList('nocturns', 'nocturns'),
  defineList('absolutions', ['matins']),
  defineList('benedictions', ['matins']),
  defineMatinsList('lessons', 'lessons'),
  defineMatinsList('responsories', 'lessons'),
  defineMatinsList('teDeum', 'lessons'),
  defineText(
    'psalmody',
    HOUR_IDS.filter((hour) => hour !== 'matins'),
  ),
  defineText(
    'chapter',
    HOUR_IDS.filter((hour) => hour !== 'matins'),
  ),
  defineText('versicleInPlaceOfChapter', ['lauds', 'prime', ...LITTLE_HOURS, 'vespers']),
  defineText('shortResponsory', ['prime', ...LITTLE_HOURS, 'compline']),
  defineText('versicle', LAUDS_AND_VESPERS),
  defineText('canticle', ['lauds', 'vespers', 'compline']),
  // En 1960, le gabarit n'a de prières qu'à Laudes et à Vêpres. Ailleurs, la clé dit qu'il n'y en a pas.
  defineList(
    'preces',
    HOUR_IDS.filter((hour) => hour !== 'matins'),
  ),
  defineText(
    'collect',
    HOUR_IDS.filter((hour) => hour !== 'compline'),
  ),
  {
    key: 'commemorationTexts',
    source: 'content',
    hours: LAUDS_AND_VESPERS,
    parts: [],
    read: ({ commemorations }) => commemorations?.map(({ text }) => normalizeHourText(text) ?? '') ?? null,
  },
  defineText('commonConclusion', LAUDS_AND_VESPERS),
  defineText('martyrology', ['prime']),
  defineText('shortLesson', ['prime', 'compline']),
  defineText('litany', ['lauds']),
  defineText('ownConclusion', ['matins', 'lauds', 'vespers']),
  defineText('finalAntiphon', ['compline']),
  { key: 'script', source: 'whole', hours: HOUR_IDS, parts: [], read: readScript },
  { key: 'text', source: 'whole', hours: HOUR_IDS, parts: [], read: readDisplay },
];

/** Famille de clés : `hours.lauds.winner`. */
export type HourKeyFamily = `hours.${HourId}.${string}`;

/** Une famille : son heure et sa clé. */
export type HourKey = {
  readonly family: HourKeyFamily;
  readonly hour: HourId;
  readonly definition: HourKeyDefinition;
};

/** Toutes les familles, heure par heure, dans l'ordre des rapports. */
export const HOUR_KEYS: readonly HourKey[] = HOUR_IDS.flatMap((hour) =>
  HOUR_KEY_DEFINITIONS.filter((definition) => definition.hours.includes(hour)).map((definition) => ({
    family: `hours.${hour}.${definition.key}` as const,
    hour,
    definition,
  })),
);

const KEYS_BY_FAMILY: ReadonlyMap<string, HourKey> = new Map(HOUR_KEYS.map((key) => [key.family, key]));

/**
 * Retrouve une famille par son nom.
 * @param family Nom (« hours.lauds.winner »).
 * @returns La famille, ou `null` si elle n'existe pas.
 */
export function findHourKey(family: string): HourKey | null {
  return KEYS_BY_FAMILY.get(family) ?? null;
}

/**
 * Nom d'une heure dans le moteur.
 * @param name Nom dans Divinum Officium.
 */
export function describeHourId(name: OracleHourName): HourId {
  return HOUR_IDS[ORACLE_HOUR_NAMES.indexOf(name)]!;
}

/**
 * Parties que l'oracle rend pour une heure et qu'aucune clé ne lit : elles échapperaient à la comparaison.
 * @param hour Heure de l'oracle.
 */
export function listUncoveredParts(hour: OracleHour): string[] {
  const id = describeHourId(hour.hour);
  const covered = new Set(HOUR_KEYS.filter((key) => key.hour === id).flatMap((key) => key.definition.parts));
  return Object.entries(hour.content)
    .filter(
      ([part, value]) => (Array.isArray(value) ? value.length > 0 : value !== null) && !covered.has(part),
    )
    .map(([part]) => part);
}
