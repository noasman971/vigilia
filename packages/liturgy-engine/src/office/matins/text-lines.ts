/** Lignes d'une section, chacune avec sa source : les tableaux de Matines se lisent ligne à ligne. */
import type { FileId } from '@vigilia/content-schema';
import type { HourAbsence } from '../office-types.ts';
import { readFileText, type OfficeText, type OfficeTexts } from '../texts/office-texts.ts';

/**
 * Lignes d'un texte ; les lignes vides de la fin n'en sont pas.
 * @param found Texte d'une section entière.
 */
export function splitLines({ text, sources }: OfficeText): readonly OfficeText[] {
  return text
    .trimEnd()
    .split('\n')
    .map((line, index) => ({
      text: line.trimEnd(),
      sources: sources.map((source) => ({ ...source, lines: [index + 1, index + 1] as const })),
    }));
}

/**
 * Ligne d'une section d'un fichier.
 * @param texts Textes de l'heure.
 * @param file Fichier.
 * @param section Section.
 * @param index Rang de la ligne, depuis 0.
 */
export function readFileLine(
  texts: OfficeTexts,
  file: FileId,
  section: string,
  index: number,
): OfficeText | HourAbsence {
  const found = readFileText(texts, file, section);
  const line = found === null ? undefined : splitLines(found)[index];
  return line === undefined || line.text === '' ? { kind: 'absence', file, section } : line;
}
