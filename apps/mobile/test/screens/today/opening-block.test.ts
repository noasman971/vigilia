import { parseMarkup } from '@vigilia/text-markup';
import { describe, expect, test } from 'vitest';
import { FACES } from '../../../src/prayer-text/font-metrics.generated.ts';
import { joinRuns, measureRuns } from '../../../src/prayer-text/line-breaker.ts';
import { buildOpeningBlock } from '../../../src/screens/today/opening-block.ts';
import type { OpeningWords } from '../../../src/screens/today/opening-words.ts';

const CONTEXT = { domain: 'missa', parentheses: 'said', section: 'Introitus' } as const;
const FIT = { width: 312, size: 20 };

// Phrases d'essai, jamais un texte liturgique.
const LONG =
  'Une phrase d’essai bien trop longue pour tenir sur deux lignes d’un petit téléphone, même en serrant un peu les mots de la fin.';
const SHORT = 'Une phrase d’essai qui tient.';

function createWords(text: string, isCut = false): OpeningWords {
  const [block] = parseMarkup(text, CONTEXT);
  if (block === undefined) throw new Error('Texte d’essai vide.');
  return { origin: 'introit', block, isCut, sources: [] };
}

const readRuns = (block: ReturnType<typeof buildOpeningBlock>) =>
  'runs' in block ? joinRuns(block.runs) : null;

describe('buildOpeningBlock', () => {
  test('texte entier, avec une lettrine de trois lignes', () => {
    const block = buildOpeningBlock(createWords(`v. ${LONG}`), null);
    expect(block).toMatchObject({ kind: 'dropCap', cap: { lines: 3, tone: 'dropCap' }, spoken: LONG });
    expect(readRuns(block)).toBe(LONG);
  });

  test('un verset garde sa lettrine et perd son signe, dit comme un texte', () => {
    const block = buildOpeningBlock(createWords(`V. ${LONG}`, true), null);
    expect(block).toMatchObject({ kind: 'dropCap', spoken: LONG });
    expect(readRuns(block)).toBe(`${LONG} […]`);
  });

  test('sans capitale à dessiner, un texte simple', () => {
    expect(buildOpeningBlock(createWords(LONG.toLowerCase()), null).kind).toBe('text');
  });

  test('écran bas : deux lignes, coupées entre deux mots, et la suite dite', () => {
    const block = buildOpeningBlock(createWords(`v. ${LONG}`), FIT);
    const shown = readRuns(block) ?? '';
    expect(block.kind).toBe('text');
    expect(shown.endsWith(' […]')).toBe(true);
    const kept = shown.slice(0, -' […]'.length);
    expect(LONG.startsWith(`${kept} `)).toBe(true);
    expect(block.spoken).toBe(LONG);
    if (!('runs' in block)) throw new Error('Bloc sans texte.');
    const width = measureRuns(block.runs, FACES) * FIT.size;
    expect(width).toBeLessThanOrEqual(2 * FIT.width);
    expect(width).toBeGreaterThan(1.6 * FIT.width);
  });

  test('écran bas : un texte court reste entier, sans marque', () => {
    expect(readRuns(buildOpeningBlock(createWords(`v. ${SHORT}`), FIT))).toBe(SHORT);
    expect(readRuns(buildOpeningBlock(createWords(`v. ${SHORT}`, true), FIT))).toBe(`${SHORT} […]`);
  });

  test('un texte absent se dit absent', () => {
    const missing = buildOpeningBlock(createWords('⟦manquant Essai/01:Introitus⟧'), null);
    expect(missing.kind).toBe('missing');
    expect(missing.spoken).toContain('manque dans nos textes');
  });
});
