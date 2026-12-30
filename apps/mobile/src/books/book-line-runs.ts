/** Ligne d'un livre, en morceaux de texte : numéro d'alinéa en rouge, italiques du livre. Aucun mot ne change. Pur. */
import type { BookLine } from '@vigilia/content-schema';
import { RUN_STYLES, type PrayerRun } from '../prayer-text/runs.ts';

export type LineRuns = { readonly isCentered: boolean; readonly runs: readonly PrayerRun[] };

const ITALIC = /⟦([^⟧]*)⟧/u;
/** « 1. » ; le livre imprime parfois « 4 », « 2, » ou « I. ». */
const NUMBER = /^(?:\d+[.,]?|I\.) /u;

function splitItalics(text: string): PrayerRun[] {
  // Une expression qui capture rend, un morceau sur deux, ce qu'elle a trouvé.
  return text.split(ITALIC).flatMap((piece, index) => {
    if (piece === '') return [];
    const { face } = index % 2 === 1 ? RUN_STYLES.caption : RUN_STYLES.text;
    return [{ text: piece, face, tone: 'ink' as const }];
  });
}

export function describeLine(line: BookLine): LineRuns {
  if (typeof line !== 'string') {
    // Ces mots sont de l'app, non du livre : en rouge, comme une rubrique.
    if ('missing' in line) {
      return {
        isCentered: true,
        runs: [{ text: line.missing, face: RUN_STYLES.caption.face, tone: 'rubric' }],
      };
    }
    return { isCentered: true, runs: splitItalics(line.centered) };
  }
  const number = NUMBER.exec(line)?.[0] ?? '';
  const text = splitItalics(line.slice(number.length));
  return {
    isCentered: false,
    runs: number === '' ? text : [{ text: number, face: 'regular', tone: 'rubric' }, ...text],
  };
}
