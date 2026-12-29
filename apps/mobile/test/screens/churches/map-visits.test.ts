// Ce que montre la carte des églises : son cadre, ce qu'on en voit, et de quoi l'élargir.
import { describe, expect, it } from 'vitest';
import { FAR } from '../../../src/churches/church-directory.ts';
import { NO_FILTER, type ChurchFilter } from '../../../src/churches/church-filter.ts';
import { describeScale, NO_COVER, placePoint, type Camera } from '../../../src/churches/map-camera.ts';
import { clusterPoints } from '../../../src/churches/map-clusters.ts';
import { countDayColumns } from '../../../src/screens/churches/day-columns.ts';
import {
  countInView,
  findTimeZone,
  frameStart,
  isFarView,
  isInView,
  listDrawnChurches,
  openGroup,
  projectChurches,
  selectInView,
  selectWithin,
  widenToMatch,
  type MapView,
} from '../../../src/screens/churches/map-visits.ts';
import { writeNear } from '../../../src/screens/churches/place-words.ts';
import type { Church } from '../../../src/churches/church-types.ts';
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
const filterBy = (filter: Partial<ChurchFilter>): ChurchFilter => ({ ...NO_FILTER, ...filter });
/** Un téléphone : le champ et les pastilles en haut, le panneau en bas. */
const SIZE = { width: 390, height: 844 };
const COVER = { top: 180, bottom: 380, left: 0, right: 0 };

describe('le cadre de départ', () => {
  const rare = openChurches({
    confessio: { e: [confessio(uuid('1'), { lat: goNorth(1) })] },
    traditional: { e: [traditional(1, 'FSSP', { lat: goNorth(40) })] },
  });

  it('met le lieu au milieu de ce qui se voit, et les premières églises avec lui', () => {
    const camera = frameStart(rare, PLACE, NO_FILTER, SIZE, COVER);
    const map = describeScale(camera, SIZE);
    const own = placePoint(map, PLACE);
    expect([own.x, own.y].map(Math.round)).toEqual([195, 180 + (844 - 180 - 380) / 2]);
    const church = placePoint(map, { ...PLACE, lat: goNorth(1) });
    expect(church.y).toBeGreaterThan(COVER.top);
  });

  it('avec le filtre de la messe traditionnelle, va jusqu’aux premiers lieux', () => {
    const far = { ...PLACE, lat: goNorth(40) };
    const see = (filter: ChurchFilter) =>
      isInView(far, { camera: frameStart(rare, PLACE, filter, SIZE, COVER), size: SIZE, cover: COVER });
    expect(see(NO_FILTER)).toBe(false);
    expect(see(filterBy({ onlyTraditional: true }))).toBe(true);
    expect(see(filterBy({ community: 'FSSP' }))).toBe(true);
  });

  it('s’élargit un peu pour montrer une heure, pas davantage', () => {
    const open = (north: number) =>
      openChurches({
        quiet: Array.from({ length: 20 }, (_, rank) => ({
          ...{ id: uuid(String(rank % 10)), name: `Église ${rank}`, lat: goNorth(0.2 + rank / 1000) },
        })),
        confessio: { e: [confessio(uuid('1'), { lat: goNorth(north), dates: [1, 600, 660] })] },
      });
    const square = { width: 340, height: 340 };
    expect(frameStart(open(8), PLACE, NO_FILTER, square, NO_COVER).reach).toBeGreaterThan(8);
    expect(frameStart(open(50), PLACE, NO_FILTER, square, NO_COVER).reach).toBeCloseTo(15);
  });
});

describe('la liste', () => {
  const items = directory.loadAround(PLACE, 20).map((church) => ({ church }));
  const names = (found: readonly { readonly church: { readonly name: string } }[]) =>
    found.map(({ church }) => church.name);

  it('ne dit que ce que la carte montre : rien de ce que couvre le panneau', () => {
    // Le lieu au milieu de l'écran entier : le panneau commence 42 dp dessous, le champ finit 242 dp dessus.
    const view = { camera: { ...PLACE, reach: 3.5 }, size: SIZE, cover: COVER };
    expect(names(selectInView(items, view, PLACE))).toEqual(['Paroisse', 'Sans date']);
    const covered = { ...view, cover: { ...COVER, top: 330 } };
    expect(names(selectInView(items, covered, PLACE))).toEqual([]);
  });

  it('range par la distance écrite, même si la carte est allée voir loin du lieu', () => {
    const near = { camera: { ...PLACE, reach: 10 }, size: SIZE, cover: NO_COVER };
    expect(names(selectInView(items, near, PLACE))).toEqual([
      ...['Paroisse', 'Sans date', 'Chapelle (FSSP)', 'Oratoire'],
    ]);
    // La carte est au nord de tout : l'église de son milieu est pourtant la plus loin de la personne.
    const north = { ...near, camera: { ...PLACE, lat: goNorth(9), reach: 3.5 } };
    expect(isInView(PLACE, north)).toBe(false);
    expect(names(selectInView(items, north, PLACE))).toEqual([
      ...['Paroisse', 'Sans date', 'Chapelle (FSSP)', 'Oratoire'],
    ]);
  });

  it('sans carte : tout ce qui est à moins de la distance dite', () => {
    expect(names(selectWithin(items, PLACE, 5))).toEqual(['Paroisse', 'Sans date']);
    expect(names(selectWithin(items, PLACE, 20))).toEqual([
      ...['Paroisse', 'Sans date', 'Chapelle (FSSP)', 'Oratoire'],
    ]);
  });
});

describe('quand rien ne répond', () => {
  const view = { camera: { ...PLACE, reach: 1 }, size: SIZE, cover: COVER };

  it('la carte s’élargit jusqu’à la première église qui répond', () => {
    const wider = widenToMatch(directory, view, filterBy({ community: 'ICRSP' }), PLACE, NOW);
    expect(wider?.reach).toBeGreaterThan(1);
    expect(isInView({ ...PLACE, lat: goNorth(8) }, { ...view, camera: wider ?? view.camera })).toBe(true);
    // Pas plus que de moitié trop.
    expect(wider?.reach).toBeLessThan(20);
  });

  it('et dit s’il n’y en a aucune à portée', () => {
    expect(widenToMatch(directory, view, filterBy({ community: 'IBP' }), PLACE, NOW)).toBeNull();
  });
});

describe('un groupe touché', () => {
  const gather = (churches: readonly { readonly id: string; readonly lat: number }[], reach: number) => {
    const camera: Camera = { ...PLACE, reach };
    const view: MapView = { camera, size: SIZE, cover: COVER };
    const { scale } = describeScale(view.camera, SIZE);
    const points = projectChurches(churches.map((church) => ({ ...PLACE, ...church }) as Church));
    const [group] = clusterPoints(points, scale);
    if (group === undefined) throw new Error('Aucun groupe.');
    return { view, group };
  };

  it('s’ouvre : ses églises tiennent toutes entre le champ et le panneau', () => {
    const churches = [
      { id: 'a', lat: goNorth(1) },
      { id: 'b', lat: goNorth(3) },
    ];
    const { view, group } = gather(churches, 100);
    expect(group.count).toBe(2);
    const camera = openGroup(group, view);
    if (camera === null) throw new Error('Il ne s’ouvre pas.');
    expect(camera.reach).toBeLessThan(100);
    for (const { lat } of churches) expect(isInView({ ...PLACE, lat }, { ...view, camera })).toBe(true);
  });

  it('se rapproche encore, puis renonce quand la carte ne peut plus : la liste les dit alors', () => {
    const same = [
      { id: 'a', lat: goNorth(1) },
      { id: 'b', lat: goNorth(1) },
    ];
    let view = gather(same, 2).view;
    const { group } = gather(same, 2);
    const reaches: number[] = [];
    for (let step = 0; step < 10; step++) {
      const camera = openGroup(group, view);
      if (camera === null) break;
      reaches.push(camera.reach);
      view = { ...view, camera };
    }
    expect(reaches.length).toBeGreaterThan(0);
    expect(reaches).toEqual([...reaches].sort((one, other) => other - one));
    expect(openGroup(group, view)).toBeNull();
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
    expect(listDrawnChurches(wide, { ...PLACE, reach: 10 }, size)).toHaveLength(3);
    // À 13 km, hors d'un cadre de 10 : dans le bord qu'un geste découvre.
    const edge = openChurches({ quiet: crowd(1, 13) });
    expect(listDrawnChurches(edge, { ...PLACE, reach: 10 }, size)).toHaveLength(1);
    // Sur un écran deux fois plus haut que large, celles d'un côté trop loin n'y sont pas.
    const beside = openChurches({ quiet: [{ id: uuid('1'), lon: PLACE.lon + 0.25 }] });
    expect(listDrawnChurches(beside, { ...PLACE, reach: 10 }, { width: 340, height: 740 })).toEqual([]);
  });

  it('trop nombreuses ou de trop loin, elles se comptent sans s’ouvrir', () => {
    const full = openChurches({ quiet: crowd(2600, 0) });
    const near = { ...PLACE, reach: 5 };
    expect(countInView(full.points, { camera: near, size, cover: NO_COVER })).toBeGreaterThan(2500);
    expect(isFarView(full, near, size)).toBe(true);
    expect(isFarView(directory, near, size)).toBe(false);
    expect(isFarView(directory, { ...PLACE, reach: FAR + 1 }, size)).toBe(true);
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
