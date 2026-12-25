/**
 * Office d'une heure pris dans l'état de l'oracle des heures (lot L8) : pour juger la composition d'une heure à part du
 * choix de l'office (lots L6 et L7). Ce que l'oracle ne dit pas a une valeur quelconque.
 *
 * Un seul champ est calculé : les mémoires de Laudes et de Vêpres. L'oracle n'en donne ni le côté, ni la sorte, ni la
 * [Rule] ; la liste est donc celle du moteur, telle quelle (lot L7). Elle se compare à part (clé `commemorations`).
 */
import type { CalendarData, TextLookup } from '@vigilia/content-schema';
import {
  computeHourOffice,
  computeLiturgicalSeason,
  createExplanationRecorder,
  createHourContext,
  createOfficeTexts,
  describeOfficeTextDay,
  parseCivilDate,
  parseEngineSettings,
  parseRuleLines,
  readCommuneText,
  readOfficeText,
  type DayOfWeek,
  type EngineSettings,
  type HourContext,
  type HourOffice,
  type OfficeHour,
  type OfficeSide,
  type OfficeTextDetails,
  type OfficeTexts,
  type RuleLines,
} from '@vigilia/liturgy-engine';
import { describeHourId } from './hours-keys.ts';
import type { OracleHour } from './hours-line.ts';

/** Base publique ouverte. */
export type OfficeBase = { readonly data: CalendarData; readonly texts: TextLookup };

/** Politique de fidélité : le moteur fait comme DO. */
const FIDELITY = parseEngineSettings({ policy: 'divinum-officium' });

const removeExtension = (file: string): string => file.replace(/\.txt$/u, '');
const removeOptionalExtension = (file: string | null): string | null =>
  file === null ? null : removeExtension(file);

/** Office en concurrence, avec son côté ; l'oracle ne dit pas son rang. */
function describeConcurrent({ concurrent, concurrentSide }: OracleHour['state']): HourOffice['concurrent'] {
  const file = removeOptionalExtension(concurrent);
  if (file === null) return null;
  return { file, side: concurrentSide === 1 ? 1 : 3, rank: 0, isCommemoratedAtVespers: false };
}

/**
 * Titre et rang ancien (`$dayname[1]`), et office commémoré, du côté dont DO ouvre son fichier (`$tvesp`). Le texte de la
 * mémoire (`$dayname[2]`) n'est pas dans l'oracle.
 */
function describeDetails({ state }: OracleHour): OfficeTextDetails {
  const [title = '', oldRank = ''] = (state.rankLine ?? '').split(';;');
  const commemorated = removeOptionalExtension(state.commemorated);
  return {
    title: `${title} ${oldRank}`,
    commemorated: commemorated === null ? null : { file: commemorated, side: state.side === 2 ? 2 : 3 },
    commemorationTitle: '',
  };
}

/** Champs que l'oracle donne ; les autres ne sont lus par aucune partie de l'heure. */
function describeOffice(oracle: OracleHour): HourOffice {
  const { date, hour, state } = oracle;
  const commune = removeOptionalExtension(state.commune);
  const id: OfficeHour = describeHourId(hour);
  return {
    kind: 'day',
    date: parseCivilDate(date),
    officeDate: parseCivilDate(date),
    dayOfWeek: state.dayOfWeek as DayOfWeek,
    hour: id,
    side: state.side as OfficeSide,
    file: removeExtension(state.winner),
    origin: state.winner.startsWith('Tempora') ? 'temporal' : 'sanctoral',
    rank: Number(state.rank),
    commune: commune === null ? null : { type: state.communeType ?? '', name: commune },
    week: state.week,
    monthWeek: state.monthWeek,
    season: computeLiturgicalSeason(parseCivilDate(date)),
    color: { color: 'white', permittedColor: null, parts: [] } as unknown as HourOffice['color'],
    laudsScheme: state.laudesScheme === 2 ? 2 : 1,
    ruleLines: {
      office: parseRuleLines(state.rule.join('\n')),
      commune: null,
      exCommune: null,
      commemoration: null,
      scripture: null,
    },
    ...describeDetails(oracle),
    concurrent: describeConcurrent(state),
    commemorations: [],
    scriptureFile: removeOptionalExtension(state.scripture),
    explanation: { steps: [], decisions: [] },
  };
}

/** Règles des autres fichiers que lit l'heure. */
function readOtherRules(texts: OfficeTexts, rankLine: string | null) {
  const parse = (found: { readonly text: string } | null): RuleLines | null =>
    found === null ? null : parseRuleLines(found.text);
  const commune = parse(readCommuneText(texts, 'Rule'));
  return {
    commune,
    exCommune: /^ex\s/iu.test((rankLine ?? '').split(';;')[3] ?? '') ? commune : null,
    commemoration: parse(readOfficeText(texts, texts.retained, 'Rule')),
    scripture: parse(readOfficeText(texts, texts.scripture, 'Rule')),
  };
}

/**
 * Contexte d'une heure, d'après l'état que l'oracle en donne.
 * @param oracle Heure de l'oracle.
 * @param base Base publique.
 * @param settings Réglages ; la politique de fidélité par défaut.
 */
export function createOracleHourContext(
  oracle: OracleHour,
  base: OfficeBase,
  settings: EngineSettings = FIDELITY,
): HourContext {
  const office = describeOffice(oracle);
  const day = describeOfficeTextDay(office, office, base.texts);
  const decisions = { settings, recorder: createExplanationRecorder() };
  const texts = createOfficeTexts(day, { ...base, decisions });
  const ruleLines = { ...office.ruleLines, ...readOtherRules(texts, oracle.state.rankLine) };
  const { date, hour } = office;
  const hasMemories = hour === 'lauds' || hour === 'vespers';
  const commemorations = hasMemories
    ? computeHourOffice(date, hour, base.data, settings).commemorations
    : office.commemorations;
  return createHourContext({ office: { ...office, ruleLines, commemorations }, texts });
}
