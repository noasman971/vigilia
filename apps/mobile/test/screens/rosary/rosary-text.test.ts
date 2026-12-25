// Texte d'un pas : sans lettrine ni signe en marge, mais entier. Textes factices.
import { createMemoryTextLookup } from '@vigilia/content-reader';
import { expect, test } from 'vitest';
import { getPrayer, type PrayerId } from '../../../src/devotions/prayer-catalogue.ts';
import { DECADES_ONLY, listRosarySteps } from '../../../src/devotions/rosary-steps.ts';
import { DEFAULT_SETTINGS } from '../../../src/preferences/settings.ts';
import { buildStepBlocks } from '../../../src/screens/rosary/rosary-text.ts';

const PRAYERS = [...new Set(listRosarySteps(DECADES_ONLY).map(({ prayer }) => prayer))];
const TEXTS: Partial<Record<PrayerId, string>> = {
  pater: 'v. Lorem ipsum dolor.',
  ave: 'v. Sed do eiusmod.',
  'gloria-patri': 'V. Enim, * minim.\nR. Quis.',
};
const lookup = createMemoryTextLookup(
  PRAYERS.flatMap((id) => {
    const [{ domain, file, section }] = getPrayer(id).parts;
    return [{ domain, file, section, text: TEXTS[id] ?? '' }];
  }),
);
const readRuns = (prayer: PrayerId) =>
  buildStepBlocks(prayer, lookup, DEFAULT_SETTINGS).map((block) => {
    if (block.kind !== 'text') throw new Error(`Bloc inattendu : ${block.kind}`);
    return block.runs
      .map(({ text }) => text)
      .join('')
      .replace(/\s/g, ' ');
  });

test('chaque prière du chapelet est un texte simple, sans rien perdre', () => {
  expect(PRAYERS).toEqual(['pater', 'ave', 'gloria-patri']);
  expect(readRuns('pater')).toEqual(['Lorem ipsum dolor.']);
  expect(readRuns('ave')).toEqual(['Sed do eiusmod.']);
  const doxology = readRuns('gloria-patri');
  expect(doxology).toHaveLength(2);
  expect(doxology).toEqual(['℣ Enim, * minim.', '℟ Quis.']);
});

test('un texte absent est dit absent', () => {
  const blocks = buildStepBlocks('ave', createMemoryTextLookup([]), DEFAULT_SETTINGS);
  expect(blocks.map(({ kind }) => kind)).toEqual(['missing']);
});
