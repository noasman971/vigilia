// L'évangile du missel en français : son annonce, son texte entier, ou rien.
import { expect, it } from 'vitest';
import { NO_MASS_WORDS, type MassWords } from '../../../src/companion/mass-words.ts';
import type { DisplayBlock } from '../../../src/prayer-text/display-blocks.ts';
import { RUN_STYLES } from '../../../src/prayer-text/runs.ts';
import { readMissalGospel } from '../../../src/screens/gospel/companion-gospel-text.ts';
import { keyOf } from '../../../src/screens/mass/companion-keys.ts';

const text = (id: string, words: string) => ({
  ...{ id, partId: 'gospel', isPartTitle: false, kind: 'text' as const, spaceBefore: 1, spoken: words },
  runs: [{ ...RUN_STYLES.text, text: words }],
});
const ANNOUNCEMENT = text('a', 'Sequéntia lorem ipsum.');
const [FIRST, SECOND] = [text('b', 'Dolor sit amet.'), text('c', 'Consectetur elit.')];
const BLOCKS: readonly DisplayBlock[] = [ANNOUNCEMENT, FIRST, SECOND];

const translate = (...blocks: readonly (typeof FIRST)[]): MassWords => ({
  ...NO_MASS_WORDS,
  french: Object.fromEntries(
    blocks.map((block) => [`gospel|${keyOf(block)}`, [[99, [`Traduction de ${block.id}.`]]]]),
  ),
});

it('l’annonce se lit à part du texte', () => {
  expect(readMissalGospel(BLOCKS, translate(ANNOUNCEMENT, FIRST, SECOND))).toEqual({
    announcement: ['Traduction de a.'],
    paragraphs: ['Traduction de b.', 'Traduction de c.'],
  });
  expect(readMissalGospel(BLOCKS, translate(FIRST, SECOND))?.announcement).toEqual([]);
});

it('un morceau sans français, ou l’annonce seule : pas d’évangile français', () => {
  expect(readMissalGospel(BLOCKS, translate(ANNOUNCEMENT, FIRST))).toBeNull();
  expect(readMissalGospel(BLOCKS, translate(ANNOUNCEMENT))).toBeNull();
  expect(readMissalGospel(BLOCKS, NO_MASS_WORDS)).toBeNull();
  expect(readMissalGospel([], NO_MASS_WORDS)).toBeNull();
});

it('l’évangile finit au premier titre : le rite qui le suit n’en fait pas partie', () => {
  const heading: DisplayBlock = { ...FIRST, id: 'h', kind: 'heading', language: 'la', text: 'De ritu ficto' };
  const page = [ANNOUNCEMENT, FIRST, heading, SECOND];
  expect(readMissalGospel(page, translate(FIRST, SECOND))?.paragraphs).toEqual(['Traduction de b.']);
  // La suite sans français n'ôte plus celui de l'évangile.
  expect(readMissalGospel(page, translate(FIRST))?.paragraphs).toEqual(['Traduction de b.']);
});
