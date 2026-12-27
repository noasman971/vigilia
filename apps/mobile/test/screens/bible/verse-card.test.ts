// L'image d'un passage : la mention que demande une licence tient sous le nom de la Bible, dans le cadre.
import { describe, expect, it } from 'vitest';
import { CARD_SIZE, layoutVerseCard } from '../../../src/screens/bible/verse-card.ts';

const CREDIT = 'D’après une source inventée, CC BY-SA 4.0';
const NAME = 'Livre inventé 1, 2';

describe('layoutVerseCard', () => {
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
