// Texte à la suite : la bulle d'un commentaire tient sa vraie place dans les lignes calculées, et ne décale aucun verset.
import { describe, expect, it } from 'vitest';
import { FACES } from '../../../src/prayer-text/font-metrics.generated.ts';
import { measureText } from '../../../src/prayer-text/line-breaker.ts';
import {
  buildFlowRuns,
  listLineStarts,
  measureBubble,
} from '../../../src/screens/bible/chapter-flow-runs.ts';
import type { ReadVerse } from '../../../src/screens/bible/shelf.ts';

const VERSES: readonly ReadVerse[] = Array.from({ length: 12 }, (_, index) => ({
  ...{ number: index + 1, text: `Texte inventé du verset ${index + 1}.`, endsParagraph: false },
}));
const ALL = new Set(VERSES.map(({ number }) => number));
const mark = (verse: number, count: number) => [verse, { first: verse, last: verse, count }] as const;

describe('bulle', () => {
  const runs = buildFlowRuns(VERSES, 'fr', new Set([3, 5]), false, new Map([mark(3, 28)]));
  const bubbles = runs.filter(({ isBubble = false }) => isBubble);

  it('suit son verset, et aucun autre', () => {
    expect(bubbles.map(({ verse }) => verse)).toEqual([3, 5]);
    expect(runs.map(({ text }) => text).join('')).toContain('verset 3.\u00a0 ⁴');
  });

  it('prend dans le calcul des lignes la largeur de son dessin, nombre compris', () => {
    const [withCount, alone] = bubbles.map((run) => measureText(run.text, run, FACES));
    expect(withCount).toBeCloseTo(measureBubble(28), 5);
    expect(alone).toBeCloseTo(measureBubble(0), 5);
    expect(withCount! - alone!).toBeGreaterThan(0.5);
  });

  it('compte pour un caractère, comme dans le texte du téléphone : le verset 12 ne dérive pas', () => {
    // Un verset par ligne : son numéro et le blanc, son texte, la bulle, l'espace.
    const lengths = VERSES.map(({ number, text }) => `${number}`.length + 1 + text.length + 1 + 1);
    expect(listLineStarts(buildFlowRuns(VERSES, 'fr', ALL, false), lengths)).toEqual(
      VERSES.map(({ number }, line) => [number, line]),
    );
  });
});

describe('sans commentaire', () => {
  it('aucune bulle, et le texte entier', () => {
    const runs = buildFlowRuns(VERSES.slice(0, 2), 'fr', new Set(), true);
    expect(runs.map(({ text }) => text).join('')).toBe(
      'Texte inventé du verset 1. ²\u00a0Texte inventé du verset 2.',
    );
  });
});
