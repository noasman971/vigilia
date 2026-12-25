// Filtre des mémoires du sanctoral, d'après horascommon.pl de Divinum Officium (`climit1960`,
// l. 1993-2018) (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence :
// THIRD_PARTY_LICENSES.md.
/**
 * `climit1960` (lot P11 ; `docs/calendrier.md`, « Commémoraisons (lot P11) ») : une mémoire du sanctoral
 * sous un gagnant du temporal (ou l'office du samedi) est admise (1), admise à Laudes seulement (2), ou
 * omise (0). À Laudes et à la messe, 1 et 2 ont le même effet. Aux autres heures (lot L6), une mémoire « à
 * Laudes seulement » n'est pas retenue ; à Vêpres, sous un dimanche, il faut le rang 6. Règles : CR n. 108b, 111a, 111b,
 * 112d (à vérifier).
 */
import type { FileId } from '@vigilia/content-schema';
import { readOfficeHeaders } from '../calendar/office-string.ts';
import type { OccurrenceInput } from './occurrence-state.ts';

/** Issue de `climit1960`. */
export type CommemorationLimit = 0 | 1 | 2;

/**
 * Vrai à Vêpres et à Complies, que l'office vu soit celui du jour ou du lendemain.
 * @param input Contexte de l'occurrence.
 */
export function isEveningMoment(input: Pick<OccurrenceInput, 'moment'>): boolean {
  return input.moment?.kind === 'eve' || input.moment?.kind === 'second-vespers';
}

/**
 * Vrai à Laudes et à la messe (`$hora =~ /laudes/i || $missa`, l. 690) : une mémoire « à Laudes seulement » y est
 * retenue.
 * @param input Contexte de l'occurrence.
 */
export function isLaudsOrMassMoment(input: Pick<OccurrenceInput, 'moment'>): boolean {
  return input.moment === undefined;
}

/**
 * Ligne de rang d'un fichier et son nombre (`setupstring`) ; 0 sans rang.
 * @param file Fichier.
 * @param input Contexte de l'occurrence.
 */
export function readSetupRank(
  file: FileId,
  input: OccurrenceInput,
): { readonly line: string; readonly rank: number } {
  const headers = readOfficeHeaders(input.data, input.domain, file, input.conditions);
  return { line: headers?.rank?.line ?? '', rank: headers?.rank?.rank ?? 0 };
}

/**
 * `climit1960`, au moment du calcul (Laudes à l'office, messe sinon, s'il n'en a pas). Le gagnant est celui de
 * l'occurrence (`$winner`), avant la préséance.
 * @param candidate Mémoire (`$c`), ou `null`.
 * @param winner Gagnant (`$winner`), ou `null`.
 * @param input Contexte de l'occurrence.
 */
export function computeCommemorationLimit(
  candidate: FileId | null,
  winner: FileId | null,
  input: OccurrenceInput,
): CommemorationLimit {
  if (candidate === null || candidate === '') return 0;
  if (!/sancti/i.test(candidate)) return 1;
  if (/7-16/.test(candidate) && /C10/.test(winner ?? '')) return 0;
  if (!/tempora|C10/i.test(winner ?? '')) return 1;
  const winnerLine = winner === null ? '' : readSetupRank(winner, input).line;
  const { rank } = readSetupRank(candidate, input);
  // Sous un dimanche (l. 2009) : 6 à Vêpres et à Complies, 5 suffit ailleurs (l. 2010) ; la branche de Laudes
  // (l. 2011, gagnant sous 6) n'admet rien de plus.
  if (/Dominica/i.test(winnerLine)) return rank >= (isEveningMoment(input) ? 6 : 5) ? 1 : 0;
  if (rank >= 6) return 1;
  return rank > 1 ? 2 : 0;
}
