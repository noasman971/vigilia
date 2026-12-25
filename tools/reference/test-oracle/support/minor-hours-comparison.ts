// Petites heures et Complies du moteur face à l'oracle des heures (lot L9).
//
// L'office de l'heure n'est pas calculé ici (lots L6 et L7) : il est pris dans l'état de l'oracle.
import { readCommuneText } from '../../../../packages/liturgy-engine/src/office/texts/office-texts.ts';
import type {
  MinorHourContext,
  PsalterHour,
} from '../../../../packages/liturgy-engine/src/office/minor-hours/minor-hour-context.ts';
import {
  createExplanationRecorder,
  createOfficeTexts,
  parseCivilDate,
  parseEngineSettings,
  readOfficeRule,
  type DayOfWeek,
  type EngineSettings,
  type OfficeSide,
  type OfficeTextDay,
} from '@vigilia/liturgy-engine';
import { parseRuleLines } from '../../../../packages/liturgy-engine/src/data/rule-lines.ts';
import { normalizeHourText } from '../../src/liturgy/hours-keys.ts';
import { removeBlankLines } from '../../src/liturgy/normalize-liturgy.ts';
import type { OracleHour, OracleHourName } from '../../src/liturgy/hours-line.ts';
import {
  MINOR_HOUR_PARTS,
  readMinorHourContent,
  type MinorHourPart,
} from '../../src/liturgy/minor-hours-reading.ts';
import type { OfficeBase } from './psalm-comparison.ts';

/** Heures de ce lot, sous leur nom dans DO. */
const HOURS: Readonly<Partial<Record<OracleHourName, PsalterHour>>> = {
  Prima: 'prime',
  Tertia: 'terce',
  Sexta: 'sext',
  Nona: 'none',
  Completorium: 'compline',
};

const removeExtension = (file: string): string => file.replace(/\.txt$/u, '');

/** Politique de fidélité : le moteur fait comme DO. */
const FIDELITY = parseEngineSettings({ policy: 'divinum-officium' });

/** Jour de l'heure, d'après l'état de l'oracle. Le titre est « $dayname[1] », sans la ligne du commun. */
function describeDay({ date, state }: OracleHour, hour: PsalterHour): OfficeTextDay {
  const [title = '', oldRank = ''] = (state.rankLine ?? '').split(';;');
  const commune =
    state.commune === null ? null : { type: state.communeType ?? '', file: removeExtension(state.commune) };
  return {
    date: parseCivilDate(date),
    dayOfWeek: state.dayOfWeek as DayOfWeek,
    hour,
    side: state.side as OfficeSide,
    week: state.week,
    monthWeek: state.monthWeek,
    file: removeExtension(state.winner),
    title: `${title} ${oldRank}`,
    rule: state.rule.join('\n'),
    commune,
    commemorated: null,
    commemorationTitle: '',
    scriptureFile: null,
    votive: 'Hodie',
  };
}

/**
 * Contexte d'une petite heure ou de Complies, d'après l'état de l'oracle ; `null` pour une autre heure.
 * @param oracle Heure de l'oracle.
 * @param base Base publique.
 * @param settings Réglages ; la politique de fidélité par défaut.
 */
export function createMinorHourContext(
  oracle: OracleHour,
  base: OfficeBase,
  settings: EngineSettings = FIDELITY,
): { readonly context: MinorHourContext; readonly hour: PsalterHour } | null {
  const hour = HOURS[oracle.hour];
  if (hour === undefined) return null;
  const { state } = oracle;
  const day = describeDay(oracle, hour);
  const decisions = { settings, recorder: createExplanationRecorder() };
  const texts = createOfficeTexts(day, { ...base, decisions });
  // `$communerule` : la règle du commun, si la ligne de [Rank] dit « ex » (`hc` l. 1872).
  const isExCommune = /^ex\s/iu.test((state.rankLine ?? '').split(';;')[3] ?? '');
  const exCommune = isExCommune ? readCommuneText(texts, 'Rule') : null;
  const context: MinorHourContext = {
    office: {
      kind: 'day',
      hour,
      side: day.side,
      dayOfWeek: day.dayOfWeek,
      week: day.week,
      file: day.file,
      concurrent: state.concurrent === null ? null : { file: removeExtension(state.concurrent) },
      date: day.date,
      rank: Number(state.rank),
      laudsScheme: state.laudesScheme === 2 ? 2 : 1,
    },
    rules: {
      office: readOfficeRule(parseRuleLines(day.rule)),
      exCommune: exCommune === null ? null : readOfficeRule(parseRuleLines(exCommune.text)),
    },
    texts,
  };
  return { context, hour };
}

/**
 * Résultat d'une clé, comme `liturgie:comparer` les compte. `empty` : aucun des deux côtés n'a de texte ; ce n'est pas
 * une égalité prouvée. `blank-lines` : au temps pascal, DO a une ligne vide après « R. Allelúja, allelúja. ».
 */
export type MinorHourStatus = 'empty' | 'identical' | 'blank-lines' | 'different';

/** Une clé d'une heure. */
export type MinorHourComparison = {
  readonly date: string;
  readonly hour: PsalterHour;
  readonly part: MinorHourPart;
  readonly status: MinorHourStatus;
  readonly reference: string | null;
  readonly engine: string | null;
};

function findStatus(reference: string | null, engine: string | null): MinorHourStatus {
  if (reference === null || engine === null) return reference === engine ? 'empty' : 'different';
  if (reference === engine) return 'identical';
  return removeBlankLines(reference) === removeBlankLines(engine) ? 'blank-lines' : 'different';
}

/** Clés que l'oracle peut rendre à cette heure. */
const listParts = (hour: PsalterHour): readonly MinorHourPart[] => {
  if (hour === 'prime') return ['hymn', 'psalmody'];
  return hour === 'compline' ? MINOR_HOUR_PARTS : ['hymn', 'psalmody', 'chapter', 'shortResponsory'];
};

/**
 * Compare chaque partie d'une heure. Vide pour une heure d'un autre lot.
 * @param oracle Heure de l'oracle.
 * @param base Base publique.
 * @param settings Réglages.
 */
export function compareMinorHour(
  oracle: OracleHour,
  base: OfficeBase,
  settings?: EngineSettings,
): readonly MinorHourComparison[] {
  const created = createMinorHourContext(oracle, base, settings);
  if (created === null) return [];
  const { context, hour } = created;
  const content = readMinorHourContent(context, hour);
  return listParts(hour).map((part) => {
    const [reference, engine] = [normalizeHourText(oracle.content[part]), normalizeHourText(content[part])];
    return { date: oracle.date, hour, part, status: findStatus(reference, engine), reference, engine };
  });
}
