// Texte de la mémoire du jour, d'après horascommon.pl de Divinum Officium (`occurrence`, l. 534-620 et 664-770 :
// `$officename[2]`, plus tard `$dayname[2]`) (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la
// licence : THIRD_PARTY_LICENSES.md.
/**
 * Texte de la mémoire (phase 5, lot L6), demandé par les textes de l'office (lot L4) : une condition y cherche
 * « Doctor » (`get_dayname_for_condition`). DO l'affiche sous le titre du jour. **Il ne dit pas qu'une mémoire se
 * dit** : à toute autre heure que Laudes, « Commemoratio ad Laudes tantum : … » reste, sans office commémoré.
 * L'app compose sa phrase d'après les mémoires, jamais d'après ce texte.
 */
import type { FileId } from '@vigilia/content-schema';
import type { CalendarCandidates } from '../calendar/calendar-candidates.ts';
import { readOfficeString } from '../calendar/office-string.ts';
import { readHeaderSection } from '../data/office-header.ts';
import {
  computeCommemorationLimit,
  isEveningMoment,
  readSetupRank,
} from '../precedence/commemoration-limit.ts';
import type { OccurrenceResult } from '../precedence/occurrence.ts';
import { readSideTitle, type OccurrenceInput, type OccurrenceSide } from '../precedence/occurrence-state.ts';
import { isCommemorationAllowedBy, isTemporalCommemorated } from '../precedence/temporal-commemoration.ts';

/** « ad Laudes tantum », avec l'espace que DO met avant. */
const LAUDS_ONLY = ' ad Laudes tantum';

/** Titre d'un fichier lu par `setupstring`. */
function readSetupTitle(file: FileId, input: OccurrenceInput): string {
  return readSetupRank(file, input).line.split(';;')[0] ?? '';
}

/** Office transféré ailleurs (`$transfered`, l. 580-593, 753-766) : seulement hors de Vêpres et de Complies. */
function describeTransfer(candidates: CalendarCandidates, input: OccurrenceInput): string {
  if (isEveningMoment(input)) return '';
  const { temporal, sanctoral } = candidates;
  const movedTemporal = temporal.file === null ? (temporal.substitution ?? temporal.dayFile) : null;
  const moved = sanctoral.transferredAway?.file ?? movedTemporal;
  if (moved === null) return '';
  return `Transfer: ${readOfficeString(moved, input)?.rank?.title ?? ''}`;
}

/** Mémoire écrite dans l'office du saint (`[Commemoratio 2]`, `[Commemoratio]` ; l. 611-620). */
function describeEmbeddedMemory(saint: OccurrenceSide, input: OccurrenceInput): string {
  if (saint.file === null) return '';
  const { data, domain, conditions } = input;
  const read = (file: FileId, section: string) =>
    readHeaderSection(data, { domain, file, section }, conditions) ?? '';
  const text = read(saint.file, 'Commemoratio 2') || read(saint.file, 'Commemoratio');
  const first = text.split('\n')[0] ?? '';
  const reference = /@([a-z0-9/-]+?):/i.exec(first);
  const line = reference === null ? first : `!Commemoratio ${read(reference[1]!, 'Officium')}`;
  if (!line.startsWith('!Commemoratio ')) return '';
  return `Commemoratio${LAUDS_ONLY}: ${line.slice('!Commemoratio '.length)}`;
}

/** Le saint gagne (l. 534-620). */
function describeUnderSaint(
  candidates: CalendarCandidates,
  result: OccurrenceResult,
  input: OccurrenceInput,
): string {
  const { sanctoral, temporal, commemorations } = result.state;
  const isEpiphanyAtLauds = /01-12t/.test(sanctoral.file ?? '') && input.moment === undefined;
  const [first] = commemorations;
  let title = '';
  if (isEpiphanyAtLauds) {
    title = '';
  } else if (temporal.file !== null && isTemporalCommemorated(sanctoral, temporal)) {
    const isRogation = /Pasc5-[13]/i.test(candidates.temporal.file ?? '');
    const isSeptemberEmber = /Quattuor.*Sept/.test(readSideTitle(temporal));
    const limit = isRogation ? ' ad Laudes & Matutinum' : isSeptemberEmber ? LAUDS_ONLY : '';
    title = `Commemoratio${limit}: ${readSideTitle(temporal)}`;
  } else if (first !== undefined) {
    const limit = readSetupRank(first, input).rank < 6 ? LAUDS_ONLY : '';
    title = `Commemoratio${limit}: ${readSetupTitle(first, input)}`;
  } else {
    title = describeTransfer(candidates, input);
  }
  return title === '' ? describeEmbeddedMemory(sanctoral, input) : title;
}

/** Limite dite dans le titre d'un saint sous le temporal (l. 672-682). */
function describeVigilLimit(result: OccurrenceResult, input: OccurrenceInput, limit: number): string {
  const { sanctoral, temporal } = result.state;
  const title = readSideTitle(sanctoral);
  if (!/vigil/i.test(title) || /Epiph/i.test(title)) return limit === 2 ? LAUDS_ONLY : '';
  const isMassOnly =
    /(Adv|Quad[0-6])/i.test(input.week) ||
    (/Quadp3/i.test(input.week) && input.dayOfWeek >= 4) ||
    /Quattuor Temporum Sept/.test(readSideTitle(temporal));
  return isMassOnly ? ' ad Missam tantum' : LAUDS_ONLY;
}

/** Ajoute la limite devant les deux-points : DO garde l'espace de « $comm » et en ajoute un. */
function insertLimit(title: string, limit: string): string {
  return title.replace(':', () => ` ${limit}:`);
}

/** Le temporal gagne (l. 664-770). */
function describeUnderTemporal(
  candidates: CalendarCandidates,
  result: OccurrenceResult,
  input: OccurrenceInput,
): string {
  const { sanctoral, temporal, commemorations } = result.state;
  if (input.moment?.kind === 'eve' && temporal.value >= 6) return '';
  const isAllowed = isCommemorationAllowedBy(temporal);
  const saintLimit = computeCommemorationLimit(sanctoral.file, temporal.file, input);
  if (sanctoral.value !== 0 && saintLimit !== 0 && isAllowed) {
    const name = readSideTitle(sanctoral);
    const title = `${/^In Commemoratione/.test(name) ? '' : 'Commemoratio:'} ${name}`;
    const isLimited = (temporal.value >= 5 && sanctoral.value < 2) || saintLimit === 2;
    const limited = isLimited ? insertLimit(title, describeVigilLimit(result, input, saintLimit)) : title;
    return /Januarii/i.test(limited) ? '' : limited;
  }
  const [first] = commemorations;
  if (first === undefined || !isAllowed) return describeTransfer(candidates, input);
  const limit = computeCommemorationLimit(first, temporal.file, input);
  if (limit === 0) return '';
  const { rank } = readSetupRank(first, input);
  const title = `Commemoratio: ${readSetupTitle(first, input)}`;
  const isLimited = (temporal.value >= 5 && rank < 2) || limit === 2;
  return isLimited ? insertLimit(title, limit === 2 ? LAUDS_ONLY : '') : title;
}

/**
 * Texte de la mémoire du jour (`$officename[2]`), à l'octet de DO, ou chaîne vide.
 * @param candidates Candidats du calendrier.
 * @param result Occurrence.
 * @param input Contexte de l'occurrence, avec son moment.
 */
export function describeMemoryTitle(
  candidates: CalendarCandidates,
  result: OccurrenceResult,
  input: OccurrenceInput,
): string {
  return result.winner.origin === 'sanctoral'
    ? describeUnderSaint(candidates, result, input)
    : describeUnderTemporal(candidates, result, input);
}

/**
 * Titre d'un office pour une mémoire de la concurrence (« Commemoratio: … », l. 1228, 1351, 1404).
 * @param side Office commémoré.
 */
export function describeConcurrentTitle(side: OccurrenceSide): string {
  return `Commemoratio: ${readSideTitle(side)}`;
}
