// Contenu de l'écran Prières : chaque prière du catalogue y est une fois, sous un groupe nommé.
import { describe, expect, test } from 'vitest';
import { getPrayer, PRAYER_GROUPS, PRAYERS } from '../../../src/devotions/prayer-catalogue.ts';
import {
  DEVOTION_LINKS,
  listPrayerSections,
  listTextSources,
} from '../../../src/screens/prayers/prayer-list.ts';

describe('listPrayerSections', () => {
  test('montre chaque prière une fois, dans l’ordre du catalogue de son groupe', () => {
    const sections = listPrayerSections();
    expect(sections.map(({ group }) => group)).toEqual(PRAYER_GROUPS);
    expect(sections.flatMap(({ prayers }) => prayers.map(({ id }) => id)).sort()).toEqual(
      PRAYERS.map(({ id }) => id).sort(),
    );
    for (const { group, prayers } of sections) {
      expect(prayers).toEqual(PRAYERS.filter((prayer) => prayer.group === group));
    }
  });

  test('donne à chaque groupe un nom différent, et tait un groupe vide', () => {
    const titles = listPrayerSections().map(({ title }) => title);
    expect(new Set(titles).size).toBe(titles.length);
    expect(listPrayerSections([getPrayer('requiem')]).map(({ title }) => title)).toEqual([
      'Pour les défunts',
    ]);
  });
});

test('listTextSources rend les passages de chaque prière, dans l’ordre où ils se disent', () => {
  const sources = listTextSources([getPrayer('visita'), getPrayer('tantum-ergo')]);
  expect(sources.map(({ section }) => section)).toEqual([
    ...['Oremus', 'Oratio Visita_', 'Per Dominum'],
    'Hymnus Vespera',
  ]);
  expect(sources.every(({ variantCondition }) => variantCondition === '')).toBe(true);
});

test('chaque dévotion a son nom et son adresse', () => {
  const addresses = DEVOTION_LINKS.map(({ address }) => address);
  expect(new Set(addresses).size).toBe(addresses.length);
  expect(DEVOTION_LINKS.map(({ title }) => title)).toEqual([
    ...['Chapelet', 'Angélus et Regina cæli', 'Nouvelle neuvaine'],
  ]);
});
