/**
 * Mise en page des premiers mots : un bloc de `prayer-text`, avec sa lettrine, ou deux lignes sur un écran
 * bas. Le texte montré n'est jamais changé, seulement écourté ; le lecteur d'écran le dit en entier.
 */
import { spokenTextOf } from '@vigilia/text-markup';
import { MISSING_PASSAGE_TEXT, type DisplayBlock } from '../../prayer-text/display-blocks.ts';
import { FACES } from '../../prayer-text/font-metrics.generated.ts';
import { breakHead, joinRuns, measureRuns, sliceRuns } from '../../prayer-text/line-breaker.ts';
import {
  buildRuns,
  canOpenWithDropCap,
  RUN_STYLES,
  styleBoldInitial,
  type PrayerRun,
} from '../../prayer-text/runs.ts';
import type { OpeningWords } from './opening-words.ts';

/** Place des premiers mots : largeur de la colonne et corps du texte, en dp. */
export type ColumnFit = { readonly width: number; readonly size: number };

const CAP = { lines: 3, tone: 'dropCap' } as const;
const FITTED_LINES = 2;
/** Le téléphone peut dessiner un peu plus large que la table des chasses : la coupe garde cette réserve. */
const WIDTH_SHARE = 0.97;
/** Marque de coupure, à l'encre secondaire : elle n'est pas du texte. */
const CUT_MARK: PrayerRun = { ...RUN_STYLES.text, tone: 'inkSoft', text: ' […]' };

const markCut = (runs: readonly PrayerRun[], isCut: boolean) => (isCut ? [...runs, CUT_MARK] : runs);

/** Deux lignes au plus, coupées entre deux mots, ou le texte entier s'il y tient. */
function fitRuns(runs: readonly PrayerRun[], isCut: boolean, { width, size }: ColumnFit) {
  const whole = markCut(runs, isCut);
  const line = width * WIDTH_SHARE;
  const [end] = breakHead(whole, Array<number>(FITTED_LINES).fill(line), size, FACES).slice(-1);
  if (end === undefined || end >= joinRuns(whole).length) return whole;
  const lastLine = line - measureRuns([CUT_MARK], FACES) * size;
  const ends = breakHead(runs, [...Array<number>(FITTED_LINES - 1).fill(line), lastLine], size, FACES);
  const kept = joinRuns(runs)
    .slice(0, ends.at(-1) ?? 0)
    .trimEnd();
  return markCut(sliceRuns(runs, 0, kept.length), true);
}

/**
 * Bloc à dessiner pour des premiers mots.
 * @param fit Donné sur un écran bas : deux lignes au plus, sans lettrine. `null` : le texte entier.
 */
export function buildOpeningBlock(words: OpeningWords, fit: ColumnFit | null): DisplayBlock {
  const base = { id: 'opening-words', partId: 'opening-words', isPartTitle: false, spaceBefore: 0 } as const;
  if (words.block.kind === 'missing') return { ...base, kind: 'missing', spoken: MISSING_PASSAGE_TEXT };
  // Le verset qui ouvre l'action liturgique est une prière entière : sa lettrine remplace le signe.
  const spoken = spokenTextOf({ ...words.block, kind: 'text' });
  const runs = buildRuns(words.block.pieces);
  if (!canOpenWithDropCap(runs)) {
    const shown = fit === null ? markCut(runs, words.isCut) : fitRuns(runs, words.isCut, fit);
    return { ...base, kind: 'text', spoken, runs: shown };
  }
  if (fit === null) return { ...base, kind: 'dropCap', spoken, runs: markCut(runs, words.isCut), cap: CAP };
  const shown = fitRuns(styleBoldInitial(runs, CAP.tone), words.isCut, fit);
  return { ...base, kind: 'text', spoken, runs: shown };
}
