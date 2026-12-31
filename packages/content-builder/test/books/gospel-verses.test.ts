import { describe, expect, it } from 'vitest';
import { readGospelVerse } from '../../src/books/gospel-verses.ts';

const WORDS = { names: ['Marie'], fixes: [[' a ', ' à ']] } as const;

describe('le verset en tête d’une homélie', () => {
  it('sépare la parole de sa place, et les écrit en minuscules', () => {
    expect(
      readGospelVerse('« IL DIT A MARIE. ELLE PARTIT, » ETC. (CHAP. II, 11, JUSQU’AU VERSET 16.)', WORDS),
    ).toEqual({
      verse: '« Il dit à Marie. Elle partit, » etc.',
      place: 'Ch. II, 11, jusqu’au verset 16',
    });
  });

  it('ouvre par une capitale ce que quelqu’un dit', () => {
    expect(readGospelVerse('IL LEUR DIT : SUIVEZ MARIE. (CHAP. V, 1.)', WORDS).verse).toBe(
      'Il leur dit : Suivez Marie.',
    );
  });

  it('garde les chiffres romains, et pas l’abrégé de « verset »', () => {
    expect(readGospelVerse('MARIE. (CHAP. I, V. 1, JUSQU’AU CHAP. V)', WORDS).place).toBe(
      'Ch. I, v. 1, jusqu’au ch. V',
    );
  });

  it('donne une seule forme aux signes que la source écrit de plusieurs façons', () => {
    const readPlace = (place: string) => readGospelVerse(`MARIE. ${place}`, WORDS).place;
    expect(readPlace('(CHAP. I,17, JUSQU’AU VERS. 21).')).toBe('Ch. I, 17, jusqu’au vers. 21');
    expect(readPlace('(CHAP. IX, 27. JUSQU’AU CHAP. X)')).toBe('Ch. IX, 27, jusqu’au ch. X');
    expect(readPlace('(CHAP. XI. 1. 2, 3 ; JUSQU’AU VERSET 9.)')).toBe('Ch. XI, 1, 2, 3, jusqu’au verset 9');
    expect(readPlace('(CHAP. IV. 12, JUSQU’AU CHAP. V.)')).toBe('Ch. IV, 12, jusqu’au ch. V');
    expect(readPlace('(CHAP. V, 38, JUSQU’A LA FIN DU CHAP.)')).toBe('Ch. V, 38, jusqu’à la fin du chapitre');
  });

  it('laisse la recette corriger une capitale : après deux points, le livre ne fait pas toujours parler', () => {
    const fixes = [['part : Il pleut', 'part : il pleut']] as const;
    expect(readGospelVerse('MARIE PART : IL PLEUT. (CHAP. V, 1.)', { ...WORDS, fixes }).verse).toBe(
      'Marie part : il pleut.',
    );
  });

  it('refuse une tête sans sa place', () => {
    expect(() => readGospelVerse('MARIE.', WORDS)).toThrow('sans sa place');
  });
});
