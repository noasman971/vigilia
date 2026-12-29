/**
 * Où se lisent une leçon et son répons (lot L13 ; `docs/office.md`, section 5.5). Un livre donne les sections d'un office :
 * celles de son fichier, ou d'un autre pour quelques-unes. Les répons suivent d'ordinaire les leçons (CR n. 227, à
 * vérifier) : le livre d'une leçon est donc aussi celui de son répons.
 */
import type { FileId } from '@vigilia/content-schema';
import { readCommuneText, readFileText, readOfficeText, type OfficeText } from '../texts/office-texts.ts';
import type { MatinsContext } from './matins-context.ts';

/** Section du livre (`Lectio2`, `Responsory2`), ou `null` si elle n'y est pas. */
export type LessonBook = (section: string) => OfficeText | null;

/** Livre de l'office (`%winner`). */
export const openOfficeBook =
  ({ texts }: MatinsContext): LessonBook =>
  (section) =>
    readOfficeText(texts, texts.winner, section);

/** Livre du commun de l'office (`%commune`), « ex » ou « vide ». */
export const openCommuneBook =
  ({ texts }: MatinsContext): LessonBook =>
  (section) =>
    readCommuneText(texts, section);

/** Livre de l'Écriture du jour (`%scriptura`). */
export const openScriptureBook =
  ({ texts }: MatinsContext): LessonBook =>
  (section) =>
    readOfficeText(texts, texts.scripture, section);

/**
 * Livre d'un fichier nommé.
 * @param context Contexte de l'heure.
 * @param file Fichier.
 */
export const openFileBook =
  ({ texts }: MatinsContext, file: FileId): LessonBook =>
  (section) =>
    readFileText(texts, file, section);

/**
 * Livre dont quelques sections sont prises dans un autre, même si elles y manquent.
 * @param book Livre.
 * @param sections Sections prises ailleurs.
 * @param other Autre livre.
 */
export const takeSections =
  (book: LessonBook, sections: readonly string[], other: LessonBook): LessonBook =>
  (section) =>
    sections.includes(section) ? other(section) : book(section);

/** Vrai pour un texte qui se dit : la section existe, et ses conditions ne l'ont pas vidée. */
export const isSaid = (found: OfficeText | null): found is OfficeText => found !== null && found.text !== '';

/**
 * Leçons mises bout à bout, avec toutes leurs sources ; celle qui manque n'y est pas. Une ligne vide les sépare, comme
 * chez DO : chaque section de ses fichiers en a une à la fin.
 * @param parts Textes, dans l'ordre.
 * @returns `null` si aucun ne se dit.
 */
export function joinTexts(parts: readonly (OfficeText | null)[]): OfficeText | null {
  const said = parts.filter(isSaid);
  if (said.length === 0) return null;
  return {
    text: said.map(({ text }) => text).join('\n'),
    sources: said.flatMap(({ sources }) => sources),
  };
}
