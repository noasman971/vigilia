/**
 * Candidate d'une liste de mémoires (lot P11) : identifiant, clé de DO, et ce que lisent les options
 * écrites (mémoire « du temps », numéro du tableau n. 91, rattachement supposé).
 */
import type { FileId } from '@vigilia/content-schema';
import { readOfficeString } from '../calendar/office-string.ts';
import { createOccurrenceSide, type OccurrenceInput } from '../precedence/occurrence-state.ts';
import { classifyOccurrenceSide, type PrecedenceSlot } from '../precedence/precedence-table.ts';
import type { Commemoration } from './commemoration.ts';
import { isListedSeasonDay, type CommemorationCandidate } from './commemoration-order.ts';

/** Fichier d'un identifiant, ou `null` (texte inclus sans fichier propre, vigile, identifiant nommé). */
function readIdentifierFile(id: string): FileId | null {
  return /^[A-Z][A-Za-z]*\/[^#]+$/.test(id) ? id : null;
}

/**
 * Numéro de n. 91 et titre du fichier d'un identifiant (en-têtes d'`officestring` : un jour des
 * Quatre-Temps de septembre en prend le titre) ; une simple mémoire sans fichier.
 */
function classifyIdentifier(id: string, input: OccurrenceInput): { slot: PrecedenceSlot; title: string } {
  const file = readIdentifierFile(id);
  if (file === null) return { slot: 'commemoration', title: '' };
  const headers = readOfficeString(file, input);
  const side = createOccurrenceSide(file, headers);
  const origin = /^Tempora\//.test(file) ? 'temporal' : 'sanctoral';
  return {
    slot: classifyOccurrenceSide(side, origin, input.date) ?? 'commemoration',
    title: side.rank?.title ?? '',
  };
}

/**
 * Candidate d'une mémoire.
 * @param commemoration Mémoire, avec sa clé de DO.
 * @param temporalSide Temporal mis en tête par l'occurrence, ou `null`.
 * @param input Instantané, domaine, jour.
 */
export function createCommemorationCandidate(
  commemoration: Commemoration,
  temporalSide: FileId | null,
  input: OccurrenceInput,
): CommemorationCandidate {
  const { slot, title } = classifyIdentifier(commemoration.id, input);
  return {
    commemoration,
    isTemporalSide: commemoration.origin === 'commemorated-office' && commemoration.file === temporalSide,
    isListedSeasonDay: isListedSeasonDay(commemoration.id, title),
    slot,
  };
}
