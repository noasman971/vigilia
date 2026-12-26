// Gravures d'une heure : laquelle, sous quel titre, et le texte entier, dans son ordre, autour d'elles.
import { OFFICE_HOURS, type HourPart, type OfficeHour } from '@vigilia/liturgy-engine';
import { describe, expect, test } from 'vitest';
import { addEngravings, type EngravingBlock } from '../../../src/screens/office/hour-engravings.ts';
import { buildHourPage, type HourPageBlock } from '../../../src/screens/office/hour-page.ts';
import { HOUR_GRAVURES } from '../../../src/gravures/choose-gravure.ts';
import { LOREM, NO_TEXTS, SETTINGS } from '../mass/mass-fixtures.ts';
import { hourPart, omittedPart, piece, psalm } from './hour-fixtures.ts';

const HYMN = hourPart('hymn', [piece(LOREM)]);
const PSALMS = hourPart('psalmody', [psalm('4:2 Lorem ipsum: * dolor sit.')]);
const CANTICLE = hourPart('gospel-canticle', [piece(LOREM)]);
const ORATION = hourPart('oration', [piece(LOREM)]);

const buildBlocks = (hour: OfficeHour, parts: readonly HourPart[]): readonly HourPageBlock[] =>
  buildHourPage({ parts }, hour, NO_TEXTS, SETTINGS).blocks;
const isEngraving = (block: HourPageBlock | EngravingBlock): block is EngravingBlock =>
  block.kind === 'engraving';

/** Chaque gravure, avec la partie et la sorte du bloc qui la précède. */
function place(hour: OfficeHour, parts: readonly HourPart[]) {
  const blocks = addEngravings(buildBlocks(hour, parts), { hour, color: 'violet' });
  return blocks.flatMap((block, index) =>
    isEngraving(block) ? [[block.name, block.partId, blocks[index - 1]?.kind]] : [],
  );
}

describe('la gravure de l’heure', () => {
  test.each(OFFICE_HOURS.filter((hour) => hour !== 'matins'))('%s : sous le titre de l’hymne', (hour) => {
    expect(place(hour, [PSALMS, HYMN])).toEqual([[HOUR_GRAVURES[hour], 'hymn', 'partTitle']]);
  });

  test('sans hymne, ou hymne omise : sous le titre des psaumes', () => {
    const expected = [[HOUR_GRAVURES.lauds, 'psalmody', 'partTitle']];
    expect(place('lauds', [PSALMS, ORATION])).toEqual(expected);
    expect(place('lauds', [PSALMS, omittedPart('hymn')])).toEqual(expected);
  });

  test('ni hymne ni psaumes : aucune, et rien ne tombe au hasard dans le texte', () => {
    expect(place('prime', [ORATION])).toEqual([]);
  });
});

test('les Vêpres ont la Visitation à leur cantique ; Complies, la Présentation et l’Annonciation', () => {
  expect(place('vespers', [CANTICLE])).toEqual([['m-visitation', 'gospel-canticle', 'partTitle']]);
  expect(place('compline', [CANTICLE, hourPart('marian-antiphon', [piece(LOREM)])])).toEqual([
    ['m-presentation', 'gospel-canticle', 'partTitle'],
    ['m-annonciation', 'marian-antiphon', 'partTitle'],
  ]);
  expect(place('lauds', [CANTICLE])).toEqual([]);
});

test('à Matines : l’invitatoire, l’évangéliste devant sa référence, le Te Deum', () => {
  const gospel = piece(`!Luc 2:1-14\n${LOREM}`);
  const nocturns = hourPart('nocturns', [], {
    blocks: [
      { title: 'Nocturnus I', items: [piece(`!Isa 9:1-6\n${LOREM}`)] },
      { title: 'Nocturnus II', items: [gospel] },
      { title: 'Te Deum', items: [piece(LOREM)] },
    ],
  });
  const parts = [hourPart('invitatory', [piece(LOREM)]), HYMN, nocturns];
  expect(place('matins', parts).map(([name]) => name)).toEqual(['choeur', 'ev-lc', 'f-toussaint']);
  const blocks = addEngravings(buildBlocks('matins', parts), { hour: 'matins', color: null });
  const rank = blocks.findIndex((block) => isEngraving(block) && block.name === 'ev-lc');
  expect(blocks[rank + 1]).toMatchObject({ kind: 'reference', text: 'Luc 2:1-14' });
});

test.each(OFFICE_HOURS)(
  '%s : aucun texte ne se perd ni ne change de place, chaque gravure a son nom',
  (hour) => {
    const parts = [HYMN, PSALMS, omittedPart('chapter'), CANTICLE, ORATION];
    const texts = buildBlocks(hour, parts);
    const blocks = addEngravings(texts, { hour, color: 'white' });
    expect(blocks.filter((block) => !isEngraving(block))).toEqual(texts);
    expect(new Set(blocks.map(({ id }) => id)).size).toBe(blocks.length);
    // Une gravure n'est jamais un titre : ni nœud sur le fil, ni ligne dans « Parties ».
    expect(blocks.filter(isEngraving).some(({ isPartTitle }) => isPartTitle)).toBe(false);
  },
);
