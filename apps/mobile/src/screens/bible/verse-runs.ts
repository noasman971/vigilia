/** Versets prêts à dessiner. La ponctuation se protège à l'écran seulement : aucun mot ne change. Pur. */
import type { Piece } from '@vigilia/text-markup';
import type { Bible } from '../../library/library-types.ts';
import { buildRuns, RUN_STYLES, type PrayerRun, type RunStyle } from '../../prayer-text/runs.ts';
import { protectFrenchSpacing } from '../../ui/french-spacing.ts';
import type { ReadVerse } from './shelf.ts';

/** La seconde Bible : plus petite, et plus pâle. */
export const SECOND_STYLE: RunStyle = { ...RUN_STYLES.text, tone: 'inkSoft', sizeRatio: 0.9 };

/** Texte à l'écran : la ponctuation d'une Bible française ne passe jamais seule à la ligne. */
export const showText = (text: string, language: Bible['language']): string =>
  language === 'fr' ? protectFrenchSpacing(text) : text;

const listPieces = ({ number, text, pieces }: ReadVerse, language: Bible['language']): readonly Piece[] =>
  pieces ?? [
    { kind: 'verseNumber', text: String(number), raw: '' },
    { kind: 'text', text: showText(text, language), raw: '' },
  ];

/** Verset, son numéro rouge en tête. */
export const buildVerseRuns = (
  verse: ReadVerse,
  language: Bible['language'],
  base: RunStyle = RUN_STYLES.text,
): readonly PrayerRun[] => buildRuns(listPieces(verse, language), {}, base);

/** Le même verset dans la seconde Bible, sous le premier : son numéro ne se répète pas. */
export const buildAnswerRuns = (verse: ReadVerse, language: Bible['language']): readonly PrayerRun[] =>
  buildRuns(
    listPieces(verse, language).filter(({ kind }) => kind !== 'verseNumber'),
    {},
    SECOND_STYLE,
  );
