/**
 * Comparaison des textes des propres (ADR 0008, sections 8.5 et 8.6).
 *
 * Unité : (date, numéro de messe, section). Les deux textes sont déjà dans la forme comparée
 * (`normalizeProperText` : dans une oraison, `v. Orémus.` y vaut déjà `$Oremus`). Statuts :
 * - `identical` : textes égaux ;
 * - `identicalModuloBlankLines` : égaux sans les lignes vides (Divinum Officium en avale autour d'un
 *   renvoi) ; compté à part, jamais caché. Aucune autre ligne n'est ignorée : un `$Oremus` ou un « _ »
 *   d'un seul côté reste un écart ;
 * - `different` : tout le reste, dont un texte présent d'un seul côté. Une section absente des deux
 *   côtés (`null`, l'Ordo ne l'affiche pas) est identique. C'est le cas des dix sections de l'Ordo
 *   d'une messe « Full text » : le texte comparé ce jour-là est celui de `Prelude`.
 */
import type { ComparableValue } from './comparable-day.ts';
import { removeBlankLines } from './normalize-liturgy.ts';

/** Statut d'une unité comparée. */
export type UnitStatus = 'identical' | 'identicalModuloBlankLines' | 'different';

/**
 * Compare deux textes d'une section des propres, déjà dans la forme comparée (`normalizeProperText`).
 * @param reference Texte de Divinum Officium, ou `null`.
 * @param vigilia Texte de Vigilia, ou `null`.
 */
export function compareProperTexts(reference: ComparableValue, vigilia: ComparableValue): UnitStatus {
  if (reference === vigilia) return 'identical';
  if (typeof reference !== 'string' || typeof vigilia !== 'string') return 'different';
  return removeBlankLines(reference) === removeBlankLines(vigilia)
    ? 'identicalModuloBlankLines'
    : 'different';
}
