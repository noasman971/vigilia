// L'image d'un passage : la mention que demande une licence tient sous le nom de la Bible, dans le cadre.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CARD_SIZE, layoutVerseCard } from '../../../src/screens/bible/verse-card.ts';

const CREDIT = 'D’après une source inventée, CC BY-SA 4.0';
const NAME = 'Livre inventé 1, 2';

/** Hauteur des capitales de la police de l'image, en part du corps : champ `sCapHeight` de sa table OS/2. */
function readCapitalHeight(): number {
  const font = readFileSync(new URL('../../../assets/fonts/EBGaramond_500Medium.ttf', import.meta.url));
  const findTable = (tag: string) => {
    for (let record = 12; record < 12 + font.readUInt16BE(4) * 16; record += 16) {
      if (font.toString('latin1', record, record + 4) === tag) return font.readUInt32BE(record + 8);
    }
    throw new Error(`Table ${tag} absente.`);
  };
  return font.readInt16BE(findTable('OS/2') + 88) / font.readUInt16BE(findTable('head') + 18);
}

describe('layoutVerseCard', () => {
  it.each([1, 12, 60])(
    'le blanc sous la croix est le même à toutes les tailles (texte répété %i fois)',
    (count) => {
      const layout = layoutVerseCard(
        Array.from({ length: count }, () => 'Un verset.').join(' '),
        NAME,
        'day',
      )!;
      const topOfText = layout.lines[0]!.y - layout.textSize * readCapitalHeight();
      expect(topOfText - layout.crossY).toBeCloseTo(38);
    },
  );

  it('un saut de ligne du texte sépare deux mots, comme une espace', () => {
    const broken = layoutVerseCard('Un verset\nsur deux lignes.', NAME, 'day');
    expect(broken).toEqual(layoutVerseCard('Un verset sur deux lignes.', NAME, 'day'));
  });

  it('sans mention, rien ne bouge', () => {
    expect(layoutVerseCard('Un verset.', NAME, 'day')?.credit).toEqual([]);
  });

  it.each([1, 12, 60])('mention entière, dans le cadre (texte répété %i fois)', (count) => {
    const layout = layoutVerseCard(
      Array.from({ length: count }, () => 'Un verset.').join(' '),
      NAME,
      'day',
      CREDIT,
    );
    expect(layout?.credit.map(({ text }) => text).join(' ')).toBe(CREDIT);
    const last = layout?.credit.at(-1)?.y ?? Infinity;
    expect(last).toBeLessThan(CARD_SIZE.height - 100);
  });
});
