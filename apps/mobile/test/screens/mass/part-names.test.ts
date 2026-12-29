// Noms des parties : ceux de la maquette, le latin de l'Ordo dessous s'il dit autre chose.
import { MASS_PART_KEYS } from '@vigilia/liturgy-engine';
import { describe, expect, test } from 'vitest';
import { nameFullText, nameMassPart } from '../../../src/screens/mass/part-names.ts';

describe('nameMassPart', () => {
  test('donne à chaque partie un nom français, tous différents', () => {
    const titles = MASS_PART_KEYS.map((key) => nameMassPart({ key, title: null }).title);
    expect(new Set(titles).size).toBe(MASS_PART_KEYS.length);
    expect(titles.every((title) => title.trim() !== '')).toBe(true);
  });

  test('garde le nom latin, sauf s’il redit le titre', () => {
    expect(nameMassPart({ key: 'collect', title: 'Oratio' })).toEqual({
      title: 'Collecte',
      latinTitle: 'Oratio',
    });
    expect(nameMassPart({ key: 'kyrie', title: 'Kyrie' })).toEqual({ title: 'Kyrie', latinTitle: null });
    expect(nameMassPart({ key: 'last-gospel', title: null })).toEqual({
      title: 'Dernier Évangile',
      latinTitle: null,
    });
  });

  test('suit l’Ordo quand le graduel devient l’alléluia', () => {
    expect(nameMassPart({ key: 'gradual', title: 'Graduale' }).title).toBe('Graduel');
    expect(nameMassPart({ key: 'gradual', title: 'Allelúja.' })).toEqual({
      title: 'Alléluia',
      latinTitle: 'Allelúja.',
    });
  });
});

test('le texte continu porte le nom de son jour', () => {
  expect(nameFullText({ year: 2026, month: 4, day: 3 }).title).toBe('Action liturgique');
  expect(nameFullText({ year: 2026, month: 4, day: 4 }).title).toBe('Vigile pascale');
});
