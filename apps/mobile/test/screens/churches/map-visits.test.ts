// Ce que montre la carte des églises, avec et sans le filtre de la messe traditionnelle.
import { describe, expect, it } from 'vitest';
import { FAR } from '../../../src/churches/church-directory.ts';
import { countDayColumns } from '../../../src/screens/churches/day-columns.ts';
import {
  countInView,
  findTimeZone,
  frameStart,
  isFarView,
  listDrawnChurches,
  listVisits,
  selectInView,
} from '../../../src/screens/churches/map-visits.ts';
import { writeNear } from '../../../src/screens/churches/place-words.ts';
import { SPACE } from '../../../src/theme/tokens.ts';
import {
  confessio,
  EVERY_EVENING,
  goNorth,
  NOW,
  openChurches,
  PLACE,
  traditional,
  uuid,
} from '../../churches/directory-fixtures.ts';

const directory = openChurches({
  confessio: {
    e: [
      confessio(uuid('1'), { name: 'Paroisse', lat: goNorth(2), dates: [1, 600, 660] }),
      confessio(uuid('2'), { name: 'Sans date', lat: goNorth(4) }),
    ],
  },
  ember: [{ name: 'Chapelle (FSSP)', lat: goNorth(6), rules: [EVERY_EVENING] }],
  traditional: { e: [traditional(1, 'ICRSP', { name: 'Oratoire', lat: goNorth(8) })] },
});
const list = (onlyTraditional: boolean, day: number | null = null) => {
  const churches = onlyTraditional ? directory.listTraditional() : directory.loadAround(PLACE, 20);
  return listVisits(directory, churches, { day, onlyTraditional }, PLACE, NOW).map(({ church, slot }) => [
    church.name,
    slot?.slice(0, 3) ?? null,
  ]);
};

describe('les églises de la carte', () => {
  it('sans filtre : celles qui ont une heure', () => {
    expect(list(false)).toEqual([
      ['Paroisse', [1, 600, 660]],
      ['Chapelle (FSSP)', [0, 1020, 1080]],
    ]);
  });

  it('« Messe traditionnelle » : toutes, même sans heure connue', () => {
    expect(list(true)).toEqual([
      ['Chapelle (FSSP)', [0, 1020, 1080]],
      ['Oratoire', null],
    ]);
  });

  it('un jour choisi : seulement celles qui ont une heure ce jour-là', () => {
    expect(list(true, 1)).toEqual([['Chapelle (FSSP)', [1, 1020, 1080]]]);
    expect(list(false, 1)).toHaveLength(2);
  });

  it('le filtre élargit la carte jusqu’aux premiers lieux', () => {
    const rare = openChurches({
      confessio: { e: [confessio(uuid('1'), { lat: goNorth(1) })] },
      traditional: { e: [traditional(1, 'FSSP', { lat: goNorth(40) })] },
    });
    const size = { width: 340, height: 340 };
    expect(frameStart(rare, PLACE, false, size).reach).toBeLessThan(3);
    const { reach } = frameStart(rare, PLACE, true, size);
    expect(reach).toBeGreaterThan(40);
    // Carte deux fois plus large que haute : le nord y tient encore.
    expect(frameStart(rare, PLACE, true, { width: 680, height: 340 }).reach).toBeCloseTo(2 * reach);
  });

  it('sans carte : tout ce qui est à moins de la distance dite, du plus proche au plus loin', () => {
    const items = directory.loadAround(PLACE, 20).map((church) => ({ church }));
    const select = (reach: number) =>
      selectInView(items, { ...PLACE, reach }, null).map(({ church }) => church.name);
    expect(select(5)).toEqual(['Paroisse', 'Sans date']);
    expect(select(20)).toEqual(['Paroisse', 'Sans date', 'Chapelle (FSSP)', 'Oratoire']);
  });
});

describe('seules les églises du cadre se calculent', () => {
  const size = { width: 340, height: 340 };
  const crowd = (count: number, north: number) =>
    Array.from({ length: count }, (_, rank) => ({
      ...{ id: uuid(String(rank % 10)), name: `Église ${rank}` },
      lat: goNorth(north + rank / 1000),
    }));

  it('avec un peu de bord, et pas celles d’une ville ouverte plus tôt', () => {
    const wide = openChurches({ quiet: [...crowd(3, 1), ...crowd(5, 90)] });
    wide.loadAround({ ...PLACE, lat: goNorth(90) }, 10);
    const drawn = listDrawnChurches(wide, { ...PLACE, reach: 10 }, size);
    expect(drawn).toHaveLength(3);
    // À 15 km, hors d'un cadre de 10 : dans le bord qu'un geste découvre.
    const edge = openChurches({ quiet: crowd(1, 15) });
    expect(listDrawnChurches(edge, { ...PLACE, reach: 10 }, size)).toHaveLength(1);
  });

  it('trop nombreuses ou de trop loin, elles se comptent sans s’ouvrir', () => {
    const full = openChurches({ quiet: crowd(2600, 0) });
    const near = { ...PLACE, reach: 5 };
    expect(countInView(full.points, near, size)).toBeGreaterThan(2500);
    expect(isFarView(full, near, size)).toBe(true);
    expect(isFarView(directory, near, size)).toBe(false);
    expect(isFarView(directory, { ...PLACE, reach: FAR + 1 }, size)).toBe(true);
  });

  it('le cadre de départ s’élargit un peu pour montrer une heure, pas davantage', () => {
    const open = (north: number) =>
      openChurches({
        quiet: crowd(20, 0.2),
        confessio: { e: [confessio(uuid('1'), { lat: goNorth(north), dates: [1, 600, 660] })] },
      });
    expect(frameStart(open(8), PLACE, false, size).reach).toBeGreaterThan(8);
    expect(frameStart(open(50), PLACE, false, size).reach).toBe(15);
  });
});

describe('les cases des jours', () => {
  it.each([
    ['téléphone', 411, 1, 4],
    ['grand téléphone', 440, 1, 8],
    ['petit téléphone', 320, 1, 4],
    ['texte à 200 %', 411, 2, 4],
    ['petit, texte à 200 %', 320, 2, 2],
    ['tablette', 800, 1, 8],
  ])('%s : 44 points au moins', (_, width, fontScale, columns) => {
    const room = width - 2 * SPACE[4];
    expect(countDayColumns(room, fontScale)).toBe(columns);
    expect((room - (columns - 1) * 4) / columns).toBeGreaterThanOrEqual(44);
  });
});

it('les jours à choisir sont ceux du lieu qu’on regarde, sinon ceux du téléphone', () => {
  const churches = directory.loadAround(PLACE, 20);
  expect(findTimeZone(churches, PLACE)).toBe('Europe/Paris');
  const own = new Intl.DateTimeFormat().resolvedOptions().timeZone;
  expect(findTimeZone(churches, { lat: -30, lon: 140 })).toBe(own);
  expect(findTimeZone([], PLACE)).toBe(own);
});

it.each([
  ['ma position', 'de vous'],
  ['Versailles', 'de Versailles'],
  ['Avignon', 'd’Avignon'],
  ['Écully', 'd’Écully'],
  ['Le Mans', 'du Mans'],
  ['Les Lilas', 'des Lilas'],
  ['La Rochelle', 'de La Rochelle'],
])('près « %s »', (name, words) => {
  expect(writeNear({ ...PLACE, name })).toBe(words);
});
