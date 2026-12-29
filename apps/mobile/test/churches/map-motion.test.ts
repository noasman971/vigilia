// Se promener sur la carte : glisser, écarter autour de ses doigts, et ce que le panneau du bas couvre.
import { describe, expect, it } from 'vitest';
import {
  centerOn,
  fitCamera,
  describeScale,
  moveCamera,
  placePoint,
  readPoint,
  readSeenCenter,
} from '../../src/churches/map-camera.ts';
import {
  aimAt,
  describeMotionLimits,
  describeZoomLimits,
  arriveBoard,
  followBoard,
  followMotion,
  holdMotion,
  isGlide,
  openBoard,
  readAim,
  sendBoard,
  placeLayer,
  shiftMotion,
  STILL,
  turnBoard,
  zoomMotion,
  type Motion,
} from '../../src/churches/map-motion.ts';

const PARIS = { lat: 48.86, lon: 2.35 };
const ROME = { lat: 41.9, lon: 12.5 };
const SIZE = { width: 390, height: 844 };
const CAMERA = { ...PARIS, reach: 6 };
const COVER = { top: 120, bottom: 400, left: 0, right: 0 };

describe('glisser loin', () => {
  it('garde la même échelle : le dessin ne change pas de taille entre Paris et Rome', () => {
    const before = describeScale(CAMERA, SIZE);
    const goal = placePoint(before, ROME);
    const moved = moveCamera(CAMERA, SIZE, SIZE.width / 2 - goal.x, SIZE.height / 2 - goal.y, 1);
    expect(moved.lat).toBeCloseTo(ROME.lat);
    expect(moved.lon).toBeCloseTo(ROME.lon);
    expect(describeScale(moved, SIZE).scale).toBeCloseTo(before.scale, 0);
    // Une même largeur d'écran couvre plus de kilomètres quand on descend vers l'équateur.
    expect(moved.reach).toBeGreaterThan(CAMERA.reach);
  });
});

describe('zoomer autour d’un point', () => {
  const at = (motion: Motion, x: number, y: number) =>
    readPoint(describeScale(moveCamera(CAMERA, SIZE, motion.x, motion.y, motion.zoom), SIZE), x, y);
  const limits = { least: 0.01, most: 100 };

  it('le lieu sous les doigts y reste', () => {
    const [x, y] = [80, 700];
    const before = at(STILL, x, y);
    // Le mouvement compte depuis le milieu de la carte.
    const after = at(zoomMotion(STILL, x - SIZE.width / 2, y - SIZE.height / 2, 2, limits), x, y);
    expect(after.lat).toBeCloseTo(before.lat, 3);
    expect(after.lon).toBeCloseTo(before.lon, 3);
  });

  it('s’arrête aux niveaux de la carte, sans glisser', () => {
    const bounds = describeZoomLimits(CAMERA);
    const closest = zoomMotion(STILL, 100, 100, 1000, bounds);
    expect(moveCamera(CAMERA, SIZE, 0, 0, closest.zoom).reach).toBeCloseTo(0.5);
    expect(zoomMotion(closest, 100, 100, 2, bounds)).toEqual(closest);
  });
});

describe('un dessin posé en route', () => {
  it('tombe juste, quel que soit le mouvement déjà fait, puis suit la suite', () => {
    const start = zoomMotion(shiftMotion(STILL, 30, -50), 40, 60, 1.8, { least: 0.01, most: 100 });
    expect(placeLayer(start, start)).toEqual({ x: 0, y: 0, scale: 1 });
    const now = zoomMotion(shiftMotion(start, 12, 7), -20, 10, 1.3, { least: 0.01, most: 100 });
    // Un point dessiné à (50, 80) du milieu : au même endroit que s'il suivait le mouvement depuis le début.
    const base = { x: (50 - start.x) / start.zoom, y: (80 - start.y) / start.zoom };
    const { x, y, scale } = placeLayer(start, now);
    expect(x + 50 * scale).toBeCloseTo(now.x + base.x * now.zoom);
    expect(y + 80 * scale).toBeCloseTo(now.y + base.y * now.zoom);
  });
});

describe('ce que le panneau et le champ couvrent', () => {
  it('un lieu se centre au milieu de ce qui reste visible', () => {
    const { x, y } = placePoint(describeScale(centerOn(PARIS, 6, SIZE, COVER), SIZE), PARIS);
    expect(x).toBeCloseTo(195);
    expect(y).toBeCloseTo(120 + (844 - 120 - 400) / 2, 0);
  });

  it('et le milieu de ce qui se voit se relit', () => {
    const seen = readSeenCenter(centerOn(PARIS, 6, SIZE, COVER), SIZE, COVER);
    expect(seen.lat).toBeCloseTo(PARIS.lat, 3);
    expect(seen.lon).toBeCloseTo(PARIS.lon, 3);
  });
});

describe('aller à une vue', () => {
  it('le mouvement visé la montre exactement', () => {
    const goal = { ...ROME, reach: 12 };
    const { x, y, zoom } = aimAt(CAMERA, SIZE, goal);
    const camera = moveCamera(CAMERA, SIZE, x, y, zoom);
    expect(camera.lat).toBeCloseTo(goal.lat);
    expect(camera.lon).toBeCloseTo(goal.lon);
    expect(camera.reach).toBeCloseTo(goal.reach);
  });

  it('de près, la carte glisse ; de trop loin, elle change d’un coup', () => {
    const near = { ...PARIS, lat: PARIS.lat + 0.05, reach: 4 };
    expect(isGlide(STILL, aimAt(CAMERA, SIZE, near), SIZE)).toBe(true);
    expect(isGlide(STILL, aimAt(CAMERA, SIZE, { ...ROME, reach: 6 }), SIZE)).toBe(false);
    expect(isGlide(STILL, aimAt(CAMERA, SIZE, { ...PARIS, reach: 600 }), SIZE)).toBe(false);
  });
});

it('la carte ne glisse ni au-delà du nord ni au-delà du sud', () => {
  const limits = describeMotionLimits(CAMERA, SIZE);
  const north = holdMotion({ x: 0, y: 1e9, zoom: 1 }, limits);
  expect(moveCamera(CAMERA, SIZE, north.x, north.y, 1).lat).toBeCloseTo(70);
  const south = holdMotion({ x: 0, y: -1e9, zoom: 2 }, limits);
  expect(moveCamera(CAMERA, SIZE, south.x, south.y, 2).lat).toBeCloseTo(-60);
});

describe('un dessin qui suit le mouvement', () => {
  const start = { layer: { id: 0, start: STILL, camera: CAMERA }, seen: { left: 0, top: 0, ...SIZE } };
  const follow = (motion: Motion, isDone: boolean) =>
    followMotion(start, { base: CAMERA, size: SIZE, motion, isDone });

  it('glisser garde le même dessin : seule la partie vue change', () => {
    const { layer, seen } = follow({ x: 100, y: -300, zoom: 1 }, true);
    expect(layer).toBe(start.layer);
    expect(seen).toEqual({ left: -100, top: 300, ...SIZE });
  });

  it('agrandir en fait un neuf, une fois les doigts levés, ou en route s’il devient trop flou', () => {
    expect(follow({ x: 0, y: 0, zoom: 1.4 }, false).layer.id).toBe(0);
    expect(follow({ x: 0, y: 0, zoom: 1.4 }, true).layer.id).toBe(1);
    const { layer, seen } = follow({ x: 0, y: 0, zoom: 3 }, false);
    expect(layer).toMatchObject({ id: 1, start: { zoom: 3 } });
    expect(layer.camera.reach).toBeCloseTo(2);
    expect(seen).toEqual({ left: 0, top: 0, ...SIZE });
  });

  it('en rétrécissant, la partie vue grandit d’autant', () => {
    const { seen } = follow({ x: 0, y: 0, zoom: 0.8 }, false);
    expect(seen.width).toBeCloseTo(SIZE.width / 0.8);
    expect(seen.left + seen.width / 2).toBeCloseTo(SIZE.width / 2);
  });
});

describe('la carte pendant une promenade', () => {
  const board = openBoard(CAMERA, SIZE);
  const moved: Motion = { x: -300, y: 0, zoom: 1 };

  it('sous le doigt, elle suit ; la liste, elle, attend que la carte s’arrête', () => {
    const during = followBoard(board, moved, false);
    expect(during.camera.lon).toBeGreaterThan(CAMERA.lon);
    expect(during.settled).toBe(board.settled);
    const after = followBoard(during, moved, true);
    expect(after.settled).toBe(after.camera);
    expect(after.epoch).toBe(0);
  });

  it('ne change pas si rien n’a bougé : un simple toucher ne refait rien', () => {
    expect(followBoard(board, STILL, true)).toBe(board);
    const after = followBoard(board, moved, true);
    expect(followBoard(after, { ...moved }, true)).toBe(after);
  });
});

it('le téléphone tourne : le lieu au milieu de ce qu’on voyait y reste', () => {
  const lying = { width: 390, height: 310 };
  const beside = { top: 115, bottom: 0, left: 0, right: 0 };
  const upright = openBoard(centerOn(PARIS, 3, SIZE, COVER), SIZE);
  const turned = turnBoard(upright, COVER, lying, beside);
  const middle = readSeenCenter(turned.settled, lying, beside);
  expect(middle.lat).toBeCloseTo(PARIS.lat, 5);
  expect(middle.lon).toBeCloseTo(PARIS.lon, 5);
  expect(turned.size).toEqual(lying);
  expect(turned.epoch).toBe(upright.epoch + 1);
});

describe('la carte menée par un bouton', () => {
  const board = openBoard(CAMERA, SIZE);
  const near = { ...CAMERA, reach: CAMERA.reach / 2 };

  it('glisse jusqu’à une vue que l’œil peut suivre, puis s’y arrête', () => {
    const sent = sendBoard(board, near, true);
    expect(sent.epoch).toBe(board.epoch);
    expect(sent.goal?.motion.zoom).toBeCloseTo(2);
    const done = followBoard(sent, sent.goal?.motion ?? STILL, true);
    expect(done.goal).toBeNull();
    expect(done.settled.reach).toBeCloseTo(near.reach);
  });

  it('plus loin, ou sans animation, saute d’un coup : une carte neuve', () => {
    const there = { ...ROME, reach: 6 };
    for (const jumped of [sendBoard(board, there, true), sendBoard(board, near, false)]) {
      expect(jumped.epoch).toBe(board.epoch + 1);
      expect(jumped.goal).toBeNull();
    }
    expect(sendBoard(board, there, true).settled).toEqual(there);
  });

  it('un second appui pendant qu’elle glisse compte depuis l’arrivée, pas depuis le chemin', () => {
    const sent = sendBoard(board, near, true);
    const halfway = followBoard(sent, { x: 0, y: 0, zoom: 1.3 }, false);
    expect(readAim(halfway)).toEqual(near);
    expect(readAim(board)).toBe(board.camera);
  });

  it('la fin d’un glissé n’efface pas l’appui venu entre-temps', () => {
    const first = sendBoard(board, near, true);
    const second = sendBoard(first, { ...near, reach: near.reach / 2 }, true);
    const late = arriveBoard(second, first.goal?.motion ?? STILL);
    expect(late.goal).toBe(second.goal);
    expect(late.settled).toBe(board.settled);
    const done = arriveBoard(late, second.goal?.motion ?? STILL);
    expect(done.goal).toBeNull();
    expect(done.settled.reach).toBeCloseTo(near.reach / 2);
  });

  it('un doigt posé en route la retient : elle n’est plus attendue nulle part', () => {
    const sent = sendBoard(board, near, true);
    expect(followBoard(sent, { x: 0, y: 0, zoom: 1.3 }, true).goal).toBeNull();
    expect(followBoard(sent, STILL, true).goal).toBeNull();
  });
});

it('une vue faite pour ce qui se voit se montre entière entre le champ et le panneau', () => {
  const seen = { width: SIZE.width, height: SIZE.height - COVER.top - COVER.bottom };
  const camera = fitCamera({ ...ROME, reach: 10 }, SIZE, COVER);
  const middle = readSeenCenter(camera, SIZE, COVER);
  expect(middle.lat).toBeCloseTo(ROME.lat);
  expect(camera.reach).toBeCloseTo(10, 1);
  // Un panneau de côté : la largeur vue porte la même distance.
  const side = { ...COVER, right: 195 };
  expect(fitCamera({ ...ROME, reach: 10 }, SIZE, side).reach).toBeCloseTo(20, 0);
  expect(seen.height).toBe(324);
});
