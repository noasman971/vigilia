/**
 * Comparaison des textes des propres (ADR 0008, sections 8.5 et 8.6).
 *
 * Unité : (date, numéro de messe, section). Les deux textes sont déjà normalisés
 * (`normalizeLiturgyText`). Statuts :
 * - `identical` : textes égaux ;
 * - `identicalModuloBlankLines` : égaux sans les lignes vides (Divinum Officium en avale autour d'un
 *   renvoi) et, pour une oraison, sans les lignes `_` et `$Oremus` ; compté à part, jamais caché ;
 * - `different` : tout le reste, dont un texte présent d'un seul côté. Une section absente des deux
 *   côtés (`null`, l'Ordo ne l'affiche pas) est identique.
 */
import type { ComparableValue, ProperSection } from './comparable-day.ts';
import { ORATION_SECTIONS, removeBlankLines } from './normalize-liturgy.ts';

/** Statut d'une unité comparée. */
export type UnitStatus = 'identical' | 'identicalModuloBlankLines' | 'different';

/**
 * Vrai pour une section d'oraison (Oratio, Secreta, Postcommunio).
 * @param section Section des propres.
 */
export function isOrationSection(section: ProperSection): boolean {
  return (ORATION_SECTIONS as readonly string[]).includes(section);
}

/**
 * Compare deux textes normalisés d'une section des propres.
 * @param section Section comparée.
 * @param reference Texte de Divinum Officium, ou `null`.
 * @param vigilia Texte de Vigilia, ou `null`.
 */
export function compareProperTexts(
  section: ProperSection,
  reference: ComparableValue,
  vigilia: ComparableValue,
): UnitStatus {
  if (reference === vigilia) return 'identical';
  if (typeof reference !== 'string' || typeof vigilia !== 'string') return 'different';
  const isOration = isOrationSection(section);
  return removeBlankLines(reference, isOration) === removeBlankLines(vigilia, isOration)
    ? 'identicalModuloBlankLines'
    : 'different';
}
