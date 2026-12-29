/**
 * Lignes « antienne;;psaumes » de Laudes et de Vêpres : celles du psautier (`Psalterium/Psalmi/Psalmi major`), et celles
 * d'un office (`[Ant Laudes]`), où les psaumes manquent souvent (`docs/office.md`, section 4.2).
 */
import type { FileId } from '@vigilia/content-schema';
import type { HourAbsence } from '../office-types.ts';
import { readFileText, type OfficeText, type OfficeTexts } from '../texts/office-texts.ts';

/** Tableau du psautier : `[Day3 Laudes2]` (férie, schéma), `[Day3 Vespera]`, `[Day3 Laudes3]` (antiennes seules). */
const TABLE_FILE: FileId = 'Psalterium/Psalmi/Psalmi major';

/** Une ligne : son antienne, puis les psaumes dits sous elle. */
export type PsalmodyLine = {
  /** `null` : la ligne n'en a pas. */
  readonly antiphon: OfficeText | null;
  /** Liste telle que la base l'écrit (« 135(1-9) », « 109;110 ») ; `null` : la ligne n'en dit rien. */
  readonly psalms: OfficeText | null;
};

/** Sépare une antienne de ses psaumes. */
const PSALMS_MARK = ';;';

/** Psaumes écrits après l'antienne : DO ne les reconnaît qu'à leur numéro (`ps` l. 612). */
const PSALM_LIST = /^\s*\d/;

function splitLine(line: string, sources: OfficeText['sources']): PsalmodyLine {
  const mark = line.indexOf(PSALMS_MARK);
  const antiphon = (mark === -1 ? line : line.slice(0, mark)).trim();
  const psalms = mark === -1 ? '' : line.slice(mark + PSALMS_MARK.length).trim();
  return {
    antiphon: antiphon === '' ? null : { text: antiphon, sources },
    psalms: PSALM_LIST.test(psalms) ? { text: psalms, sources } : null,
  };
}

/**
 * Lignes d'une section, chacune avec son rang dans les sources.
 * @param found Section lue.
 */
export function splitPsalmodyLines({ text, sources }: OfficeText): readonly PsalmodyLine[] {
  const said = text.trimEnd();
  if (said === '') return [];
  return said.split('\n').map((line, index) =>
    splitLine(
      line,
      sources.map((source) => ({ ...source, lines: [index + 1, index + 1] })),
    ),
  );
}

/**
 * Section du tableau du psautier.
 * @param texts Textes de l'heure.
 * @param section Section (« Day3 Laudes2 »).
 * @returns Ses lignes, ou l'absence de la section.
 */
export function readPsalterLines(texts: OfficeTexts, section: string): readonly PsalmodyLine[] | HourAbsence {
  const table = readFileText(texts, TABLE_FILE, section);
  return table === null ? { kind: 'absence', file: TABLE_FILE, section } : splitPsalmodyLines(table);
}
