// Où s'ouvre la page, et quel verset est en haut : la page dit ses mesures dans un ordre que rien ne garantit.
import { describe, expect, it } from 'vitest';
import { createVersePlaces, type VersePlaces } from '../../../src/screens/bible/verse-places.ts';

type Measure = (places: VersePlaces, page: { scrollTo: (options: { y: number }) => void }) => void;

/** Titre de 200, puis deux alinéas : versets 1 à 3, à 0, 100 et 200 ; versets 4 et 5, 300 plus bas. */
const MEASURES: readonly Measure[] = [
  (places, page) => places.attach(page),
  (places) => places.placeList(200),
  (places) => places.placeBlock(0, 0),
  (places) =>
    places.placeVerses(0, [
      [1, 0],
      [2, 100],
      [3, 200],
    ]),
  (places) => places.placeBlock(1, 300),
  (places) =>
    places.placeVerses(1, [
      [4, 0],
      [5, 100],
    ]),
];
const listOrders = <Item>(items: readonly Item[]): readonly (readonly Item[])[] =>
  items.length < 2
    ? [items]
    : items.flatMap((item, index) => listOrders(items.toSpliced(index, 1)).map((rest) => [item, ...rest]));

function layOut(target: number | null, measures = MEASURES) {
  const scrolls: number[] = [];
  const places = createVersePlaces(target);
  const page = { scrollTo: ({ y }: { y: number }) => void scrolls.push(y) };
  for (const measure of measures) measure(places, page);
  return { places, page, scrolls };
}

describe('ouvrir à un verset', () => {
  it('la page s’y ouvre une seule fois, dans quelque ordre que ses mesures arrivent', () => {
    for (const measures of listOrders(MEASURES)) {
      const { scrolls } = layOut(5, measures);
      // Verset 5 : 200 + 300 + 100, et un peu de blanc au-dessus.
      expect(scrolls).toHaveLength(1);
      expect(scrolls[0]).toBeGreaterThan(500);
      expect(scrolls[0]).toBeLessThan(600);
    }
  });

  it('le lecteur descend, la page se mesure encore : elle ne le ramène pas', () => {
    const { places, scrolls } = layOut(5);
    places.noteScroll(900);
    places.placeBlock(1, 320);
    places.placeVerses(1, [
      [4, 0],
      [5, 120],
    ]);
    expect(scrolls).toHaveLength(1);
  });

  it('sans verset demandé, ou s’il n’est pas dans la page, elle reste en haut', () => {
    expect(layOut(null).scrolls).toEqual([]);
    expect(layOut(99).scrolls).toEqual([]);
  });
});

describe('verset en haut de l’écran, gardé quand on change de version', () => {
  const readAt = (offset: number) => {
    const { places } = layOut(null);
    places.noteScroll(offset);
    return places.readTopVerse();
  };

  it.each([
    [0, null],
    [150, null],
    [200, 1],
    [310, 2],
    [410, 3],
    [510, 4],
    [5000, 5],
  ])('à %i de défilement : %s', (offset, verse) => {
    expect(readAt(offset)).toBe(verse);
  });

  it('juste après l’ouverture à un verset, c’est lui', () => {
    for (const verse of [2, 3, 4, 5]) expect(layOut(verse).places.readTopVerse()).toBe(verse);
  });

  it('avant toute mesure, aucun', () => {
    expect(createVersePlaces(null).readTopVerse()).toBeNull();
  });
});
