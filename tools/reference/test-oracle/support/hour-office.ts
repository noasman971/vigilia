// Office d'une heure pris dans l'état de l'oracle des heures (lot L8), pour les tests d'un lot qui n'attend pas le choix
// de l'office (lots L6 et L7). Aucun champ n'est calculé : ce que l'oracle ne dit pas a une valeur quelconque.
import {
  createExplanationRecorder,
  computeLiturgicalSeason,
  createOfficeTexts,
  parseCivilDate,
  parseEngineSettings,
  readOfficeText,
  type DayOfWeek,
  type EngineSettings,
  type HourOffice,
  type OfficeHour,
  type OfficeSide,
  type OfficeTexts,
} from '@vigilia/liturgy-engine';
// Import par le chemin, le temps de la piste : ces fonctions passent dans l'index du moteur à la fusion.
import { parseRuleLines, type RuleLines } from '../../../../packages/liturgy-engine/src/data/rule-lines.ts';
import { createHourContext } from '../../../../packages/liturgy-engine/src/office/hour-context.ts';
import {
  describeOfficeTextDay,
  type OfficeTextDetails,
} from '../../../../packages/liturgy-engine/src/office/texts/office-day.ts';
import { readCommuneText } from '../../../../packages/liturgy-engine/src/office/texts/office-texts.ts';
import type { HourContext } from '../../../../packages/liturgy-engine/src/office/office-types.ts';
import { describeHourId } from '../../src/liturgy/hours-keys.ts';
import type { OracleHour } from '../../src/liturgy/hours-line.ts';
import type { OfficeBase } from './psalm-comparison.ts';

/** Politique de fidélité : le moteur fait comme DO. */
const FIDELITY = parseEngineSettings({ policy: 'divinum-officium' });

const removeExtension = (file: string): string => file.replace(/\.txt$/u, '');
const removeOptionalExtension = (file: string | null): string | null =>
  file === null ? null : removeExtension(file);

/** Champs que l'oracle donne ; les autres ne sont lus par aucune partie de l'heure. */
function describeOffice({ date, hour, state }: OracleHour): HourOffice {
  const commune = removeOptionalExtension(state.commune);
  const concurrent = removeOptionalExtension(state.concurrent);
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
    concurrent:
      concurrent === null
        ? null
        : {
            file: concurrent,
            side: state.concurrentSide === 1 ? 1 : 3,
            rank: 0,
            isCommemoratedAtVespers: false,
          },
    commemorations: [],
    scriptureFile: removeOptionalExtension(state.scripture),
    explanation: { steps: [], decisions: [] },
  };
}

/** Titre entier (`$dayname[1]`) et office commémoré. Son côté n'est pas dans l'oracle : celui de l'heure (supposé). */
function describeDetails({ state }: OracleHour): OfficeTextDetails {
  const [title = '', oldRank = ''] = (state.rankLine ?? '').split(';;');
  const commemorated = removeOptionalExtension(state.commemorated);
  return {
    title: `${title} ${oldRank}`,
    commemorated: commemorated === null ? null : { file: commemorated, side: state.side as OfficeSide },
    commemorationTitle: '',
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
  const day = describeOfficeTextDay(office, describeDetails(oracle), base.texts);
  const decisions = { settings, recorder: createExplanationRecorder() };
  const texts = createOfficeTexts(day, { ...base, decisions });
  const ruleLines = { ...office.ruleLines, ...readOtherRules(texts, oracle.state.rankLine) };
  return createHourContext({ office: { ...office, ruleLines }, texts });
}
