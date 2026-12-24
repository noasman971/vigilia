// Psaumes et prières de l'office face à Divinum Officium (lot L5) : le script d'une section de l'oracle des heures
// (« &psalm(…) », « $… », « &… »), développé par le moteur, puis mis sous la forme de DO. `displayVerse` suit
// horasscripts.pl (`handleverses` l. 398-424) de Divinum Officium (licence MIT, Copyright (c) 2026 Divinum
// Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
//
// L'office de l'heure n'est pas calculé ici (lots L6 et L7) : il est pris dans l'état de l'oracle. Le moteur est
// importé par chemin relatif : ces fonctions ne sont pas encore exportées par `src/index.ts`.
import type { CalendarData, TextLookup } from '@vigilia/content-schema';
import {
  createExplanationRecorder,
  createTextConditionContext,
  parseCivilDate,
  type DayOfWeek,
  type HourItem,
  type OfficeHour,
  type OfficeSide,
} from '@vigilia/liturgy-engine';
import { readCallToken } from '../../../../packages/liturgy-engine/src/mass/ordinary/ordinary-script.ts';
import { expandPrayer } from '../../../../packages/liturgy-engine/src/office/prayers/expand-prayer.ts';
import {
  readPrayerCall,
  type PrayerCircumstances,
} from '../../../../packages/liturgy-engine/src/office/prayers/prayer-calls.ts';
import type { PrayerContext } from '../../../../packages/liturgy-engine/src/office/prayers/prayer-context.ts';
import { settleAlleluias } from '../../../../packages/liturgy-engine/src/office/prayers/seasonal-alleluia.ts';
import {
  parsePsalmCall,
  type PsalmCall,
} from '../../../../packages/liturgy-engine/src/office/psalms/psalm-reference.ts';
import {
  readPsalm,
  type PsalmPiece,
  type PsalmReading,
} from '../../../../packages/liturgy-engine/src/office/psalms/read-psalm.ts';
import type { OracleHour, OracleHourName, OracleHourSection } from '../../src/liturgy/hours-line.ts';

/** Base publique ouverte. */
export type OfficeBase = { readonly data: CalendarData; readonly texts: TextLookup };

const HOURS: Readonly<Record<OracleHourName, OfficeHour>> = {
  Matutinum: 'matins',
  Laudes: 'lauds',
  Prima: 'prime',
  Tertia: 'terce',
  Sexta: 'sext',
  Nona: 'none',
  Vespera: 'vespers',
  Completorium: 'compline',
};

const removeExtension = (file: string): string => file.replace(/\.txt$/u, '');

/** Contexte des psaumes et des prières, d'après l'état que l'oracle donne à une heure. */
export function createOracleContext({ date, hour, state }: OracleHour, base: OfficeBase): PrayerContext {
  const civilDate = parseCivilDate(date);
  const dayOfWeek = state.dayOfWeek as DayOfWeek;
  const file = removeExtension(state.winner);
  const concurrent = state.concurrent === null ? null : { file: removeExtension(state.concurrent) };
  const conditions = createTextConditionContext({
    date: civilDate,
    dayOfWeek,
    week: state.week,
    massNumber: 1,
    winnerFile: file,
    winnerTitle: state.title ?? '',
    winnerRule: state.rule.join('\n'),
    retainedCommemoration: null,
    commune: null,
  });
  return {
    office: {
      kind: 'day',
      hour: HOURS[hour],
      side: state.side as OfficeSide,
      dayOfWeek,
      week: state.week,
      file,
      concurrent,
    },
    rules: { office: { hasRequiemInsteadOfGloria: /Requiem gloria/iu.test(state.rule.join('\n')) } },
    reader: {
      ...base,
      domain: 'horas',
      date: civilDate,
      conditions,
      decisions: {
        settings: { policy: 'divinum-officium', overrides: {} },
        recorder: createExplanationRecorder(),
      },
      sources: [],
    },
  };
}

/** Verset tel que DO le montre : lettre et flexe ôtées, numéro et parenthèse en rubrique. */
export function displayVerse(line: string): string {
  return line
    .replace(/(?<=\d)[a-z]/u, '')
    .replace(/\(\d+[a-z]?\)/u, '')
    .replace(/^(?:\d+:)?\d+[a-z]?/u, (number) => `/:${number}:/`)
    .replace(/\(\d+[a-z]?\)/u, (number) => `/:${number}:/`)
    .replace(/\(.*?\)/u, (rubric) => `/:${rubric}:/`)
    .replace(/‡\s+(.*?)\*\s*/gu, (_match, half: string) => `* ${half}`)
    .replace(/†\s*/gu, '');
}

const joinVerse = ({ verse, letter }: { verse: number; letter: string | null }) => `${verse}${letter ?? ''}`;

/** Titre de DO : « Psalmus 144(13b-21) », ou celui du cantique et son lieu. */
function describeHeading({ psalm: { number, from, to }, heading }: PsalmPiece): string[] {
  const bounds = from === null || to === null ? '' : `(${joinVerse(from)}-${joinVerse(to)})`;
  if (heading === null) return [`!Psalmus ${number}${bounds}`];
  return [`!${heading.title}`, ...(heading.place === '' ? [] : [`!${heading.place}`])];
}

/** Sortie de `psalm` de DO, sans le rang du psaume dans l'heure (« [3] »). */
export function describePsalm({ psalm, doxology }: PsalmReading): string {
  const verses = psalm.text.split('\n').map(displayVerse);
  // `$psnum == 234` : le symbole n'a pas de numéros, DO met une initiale au premier.
  if (psalm.psalm.number === 234) verses[0] = `v. ${verses[0]}`;
  return [...describeHeading(psalm), ...verses, ...(doxology === null ? [] : ['&Gloria'])].join('\n');
}

/** Antienne dite à la ligne juste avant un psaume, ou `null` (`resolve_refs`, `ho` l. 89-140). */
export function findAntiphon(lines: readonly string[], index: number): string | null {
  return /^\s*Ant\. (.*)$/u.exec(lines[index - 1] ?? '')?.[1] ?? null;
}

/**
 * Blancs réduits : DO recolle les mots d'un verset repris avec une espace, et laisse deux lignes vides entre le
 * verset et la réponse du « Benedicámus Dómino, allelúja ».
 */
export const collapse = (text: string): string =>
  text
    .replace(/[^\S\n]+/gu, ' ')
    .replace(/\s*\n\s*/gu, '\n')
    .trim();

/** Psaume lu pour un appel du script, avec l'antienne de la ligne d'avant. */
export function readScriptPsalm(context: PrayerContext, call: PsalmCall, antiphon: string | null) {
  return readPsalm(call.reference, context, { antiphon, hasDoxology: call.hasDoxology });
}

/** Résultat d'un appel : texte de DO, texte du moteur, et ce qui les situe. */
export type CallComparison = {
  readonly token: string;
  readonly reference: string;
  readonly engine: string;
  readonly isPsalm: boolean;
  readonly resumesAntiphon: boolean;
};

function describeCall(
  context: PrayerContext,
  token: string,
  antiphon: string | null,
  circumstances: PrayerCircumstances,
): Omit<CallComparison, 'token' | 'reference'> {
  const call = parsePsalmCall(token);
  if (call === null) {
    const value = readPrayerCall(context, token, circumstances);
    const engine = value.kind === 'text' ? value.text : `<${value.kind}>`;
    return { engine, isPsalm: false, resumesAntiphon: false };
  }
  const reading = readScriptPsalm(context, call, antiphon);
  if ('kind' in reading) return { engine: '<absence>', isPsalm: true, resumesAntiphon: false };
  return { engine: describePsalm(reading), isPsalm: true, resumesAntiphon: reading.psalm.resumesAntiphon };
}

/** Appels que le moteur ne développe pas dans ce lot : leçons (Matines), jours à part. */
const isForAnotherLot = (token: string): boolean => /^&(?:lectio|special)/u.test(token);

/** « Dómine, exáudi » déjà dit : ce que l'heure composée saura (lot L8), lu ici dans la sortie de DO. */
const readCircumstances = (section: OracleHourSection): PrayerCircumstances => ({
  followsPreces: section.calls.some(
    ({ call, text }) => /^&Dominus_vobiscum1/u.test(call) && /omittitur/u.test(text ?? ''),
  ),
});

/**
 * Chaque appel d'une section que DO a développé, relu par le moteur, dans l'ordre.
 * @param hour Heure de l'oracle.
 * @param section Section de cette heure.
 * @param base Base publique.
 */
export function compareCalls(hour: OracleHour, section: OracleHourSection, base: OfficeBase) {
  const context = createOracleContext(hour, base);
  const circumstances = readCircumstances(section);
  const lines = (section.script ?? '').split('\n');
  const antiphons = new Map<string, (string | null)[]>();
  for (const [index, line] of lines.entries()) {
    const token = readCallToken(line);
    if (token !== null) antiphons.set(token, [...(antiphons.get(token) ?? []), findAntiphon(lines, index)]);
  }
  return section.calls
    .filter(({ call }) => !isForAnotherLot(call))
    .map(({ call, text }): CallComparison => {
      const antiphon = antiphons.get(call)?.shift() ?? null;
      const reference = collapse((text ?? '').replace(/^(!.*?) \[\d+\]$/mu, '$1'));
      const described = describeCall(context, call, antiphon, circumstances);
      return { token: call, reference, ...described, engine: collapse(described.engine) };
    });
}

/** Morceau rendu, sous la forme que DO affiche. */
function displayItem(item: HourItem): string {
  if (item.kind === 'psalm') return describePsalm({ psalm: item as PsalmPiece, doxology: null });
  if (item.kind === 'text') return item.text;
  if (item.kind === 'omission') return (item as { notice?: string | null }).notice ?? '';
  return `<absence ${item.file}>`;
}

/** Point final que DO ajoute, à l'affichage, à une antienne qui n'en a pas (`ho` l. 132). */
const addFinalDot = (line: string): string => line.replace(/^\s*Ant\..*[\p{L}\p{N}_]$/u, (ant) => `${ant}.`);

/** Marques de mise en page, blancs, rang des psaumes : ce que l'affichage de DO change sans toucher au texte. */
const removeLayout = (text: string): string =>
  text
    .replace(/\{:.*?:\}/gu, '')
    .replace(/<br\/>|<\/?span[^>]*>|<<|>>|[«»]|\/:|:\//gu, ' ')
    .replace(/\[\d+\]/gu, '')
    // Voyelles muettes des hymnes : « Ill[e] amor » ; DO les met en italique.
    .replace(/\[([æaeiou]m?)\]/gu, '$1')
    .replace(/^\s*(?:!+x?!*|#)/gmu, '')
    .replace(/^\s*[vr]\.\s/gmu, '')
    .replace(/[\s_~{}]+/gu, '');

/**
 * Section entière : ce que DO affiche, et le script développé par le moteur, sans mise en page. La première ligne
 * affichée, l'étiquette et son renseignement (« Psalmi {ex Psalterio…} »), n'est pas dans le script : elle est ôtée.
 * @returns `null` si la section a un appel d'un autre lot, ou n'affiche rien.
 */
export function compareSection(hour: OracleHour, section: OracleHourSection, base: OfficeBase) {
  const lines = (section.script ?? '').split('\n');
  const tokens = lines.map(readCallToken);
  if (section.display === null || tokens.some((token) => token !== null && isForAnotherLot(token)))
    return null;
  const context = createOracleContext(hour, base);
  const circumstances = readCircumstances(section);
  const rendered = lines.map((line, index) => {
    const token = tokens[index]!;
    const nextCall = parsePsalmCall(tokens[index + 1] ?? '');
    if (token === null) {
      const said = addFinalDot(line);
      if (nextCall === null) return said;
      const reading = readScriptPsalm(context, nextCall, findAntiphon(lines, index + 1));
      return !('kind' in reading) && reading.psalm.resumesAntiphon ? `${said} ‡` : said;
    }
    const call = parsePsalmCall(token);
    if (call === null) return expandPrayer(context, token, circumstances).map(displayItem).join('\n');
    const reading = readScriptPsalm(context, call, findAntiphon(lines, index));
    if ('kind' in reading) return '<absence>';
    const { psalm, doxology } = reading;
    return [
      describePsalm({ psalm, doxology: null }),
      ...(doxology === null ? [] : [displayItem(doxology)]),
    ].join('\n');
  });
  return {
    reference: removeLayout(section.label === '' ? section.display : section.display.replace(/^.*\n?/u, '')),
    engine: removeLayout(settleAlleluias(context, rendered.join('\n'))),
  };
}
