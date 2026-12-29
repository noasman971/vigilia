import { describe, expect, it, vi } from 'vitest';
import { createLinePlaces } from '../../src/books/line-places.ts';

const place = (places: ReturnType<typeof createLinePlaces>, scale = 1) => {
  places.placeList(100 * scale);
  places.placeLine(0, { y: 0, height: 200 * scale });
  places.placeLine(1, { y: 210 * scale, height: 400 * scale });
  places.placeLine(2, { y: 620 * scale, height: 50 * scale });
};

describe('place dans un chapitre', () => {
  it('dit la ligne en haut de l’écran, et la part déjà passée', () => {
    const places = createLinePlaces(null);
    place(places);
    places.noteScroll(410);
    expect(places.readTop()).toEqual({ line: 1, part: 0.25 });
    // Dans le blanc entre deux lignes : la suivante, dès son début.
    places.noteScroll(305);
    expect(places.readTop()).toEqual({ line: 1, part: 0 });
  });

  it('au-dessus du texte, c’est le début ; avant toute mesure, on n’en sait rien', () => {
    const places = createLinePlaces(null);
    expect(places.readTop()).toBeNull();
    place(places);
    expect(places.readTop()).toEqual({ line: 0, part: 0 });
    places.noteScroll(2000);
    expect(places.readTop()).toEqual({ line: 2, part: 1 });
  });

  it('rouvre au même endroit, une seule fois, quand la ligne est mesurée ; même si le texte a grandi', () => {
    const places = createLinePlaces({ line: 1, part: 0.25 });
    const scrollTo = vi.fn();
    places.attach({ scrollTo });
    places.placeList(200);
    places.placeLine(0, { y: 0, height: 400 });
    expect(scrollTo).not.toHaveBeenCalled();
    place(places, 2);
    expect(scrollTo).toHaveBeenCalledExactlyOnceWith({ y: 820, animated: false });
    expect(places.readTop()).toEqual({ line: 1, part: 0.25 });
  });

  it('au début du chapitre, la page garde son titre à l’écran', () => {
    const places = createLinePlaces({ line: 0, part: 0 });
    const scrollTo = vi.fn();
    places.attach({ scrollTo });
    place(places);
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('avant d’avoir rejoint la place, la page ne prend pas le haut pour la place', () => {
    const places = createLinePlaces({ line: 2, part: 0 });
    places.placeList(100);
    places.placeLine(0, { y: 0, height: 200 });
    expect(places.readTop()).toBeNull();
  });
});
