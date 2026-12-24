import { describe, expect, it } from 'vitest';
import { LITURGICAL_COLORS } from '@vigilia/liturgy-engine';
import { protectFrenchSpacing } from '../../src/ui/french-spacing.ts';
import { CLASS_WORDS, COLOR_NAMES, formatColorName, formatLongDate } from '../../src/ui/liturgical-words.ts';

describe('formatLongDate', () => {
  it.each([
    ['2026-12-23', 'Mercredi 23 décembre 2026'],
    ['2026-02-28', 'Samedi 28 février 2026'],
    ['2028-02-29', 'Mardi 29 février 2028'],
    ['2026-08-15', 'Samedi 15 août 2026'],
    ['2026-12-27', 'Dimanche 27 décembre 2026'],
  ])('écrit %s : « %s »', (date, words) => {
    expect(formatLongDate(date)).toBe(words);
  });

  it('dit « 1er » pour le premier du mois, et « 2 », « 21 » sans ajout', () => {
    expect(formatLongDate('2027-01-01')).toBe('Vendredi 1er janvier 2027');
    expect(formatLongDate('2027-01-02')).toBe('Samedi 2 janvier 2027');
    expect(formatLongDate('2027-01-21')).toBe('Jeudi 21 janvier 2027');
  });

  it("omet l'année à la demande", () => {
    expect(formatLongDate('2026-12-08', false)).toBe('Mardi 8 décembre');
  });

  it("refuse une date qui n'existe pas", () => {
    expect(() => formatLongDate('2026-02-30')).toThrow(RangeError);
    expect(() => formatLongDate('23/12/2026')).toThrow(RangeError);
  });

  it('donne le même jour que le calendrier de Node, chaque jour de deux ans, dont un 29 février', () => {
    const reference = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'full', timeZone: 'UTC' });
    for (const day = new Date(Date.UTC(2027, 0, 1)); day.getUTCFullYear() < 2029;) {
      const words = formatLongDate(day.toISOString().slice(0, 10));
      // Le premier du mois excepté : « 1er » ici, « 1 » dans les données de langue de Node.
      expect(words.toLowerCase().replace(' 1er ', ' 1 ')).toBe(reference.format(day).toLowerCase());
      day.setUTCDate(day.getUTCDate() + 1);
    }
  });
});

describe('mots de la couleur et de la classe', () => {
  it('nomme chaque couleur du moteur, sans doublon', () => {
    expect(LITURGICAL_COLORS.map((color) => formatColorName(color))).toEqual([
      'Blanc',
      'Rouge',
      'Vert',
      'Violet',
      'Rose',
      'Noir',
    ]);
    expect(new Set(Object.values(COLOR_NAMES)).size).toBe(LITURGICAL_COLORS.length);
  });

  it('ajoute la couleur permise', () => {
    expect(formatColorName('violet', 'rose')).toBe('Violet ou rose');
    expect(formatColorName('violet', null)).toBe('Violet');
  });

  it('a une forme écrite et une forme lue pour chaque classe', () => {
    expect(CLASS_WORDS[1]).toEqual({ written: '1ʳᵉ classe', spoken: 'première classe' });
    expect(CLASS_WORDS[2]).toEqual({ written: '2ᵉ classe', spoken: 'deuxième classe' });
    expect(CLASS_WORDS[3]).toEqual({ written: '3ᵉ classe', spoken: 'troisième classe' });
    expect(CLASS_WORDS[4]).toEqual({ written: '4ᵉ classe', spoken: 'quatrième classe' });
  });
});

describe('protectFrenchSpacing', () => {
  const noBreak = String.fromCharCode(0xa0);

  it('lie la ponctuation haute et les guillemets au mot voisin', () => {
    expect(protectFrenchSpacing('Revenir à : Canon')).toBe(`Revenir à${noBreak}: Canon`);
    expect(protectFrenchSpacing('garde « N. ».')).toBe(`garde «${noBreak}N.${noBreak}».`);
    expect(protectFrenchSpacing('Première fois ici ?')).toBe(`Première fois ici${noBreak}?`);
    expect(protectFrenchSpacing('62 %')).toBe(`62${noBreak}%`);
  });

  it('laisse le reste tel quel', () => {
    expect(protectFrenchSpacing('Isa 45:8, et $& reste')).toBe('Isa 45:8, et $& reste');
  });
});
