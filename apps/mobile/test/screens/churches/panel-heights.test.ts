// Le panneau du bas de la carte : trois hauteurs, et celle où il s'arrête quand on le lâche.
import { describe, expect, it } from 'vitest';
import {
  measurePanel,
  movePanel,
  selectCoverHeight,
  settlePanel,
} from '../../../src/screens/churches/panel-heights.ts';

const PHONE = { room: 760, top: 170, header: 96 };
const heights = measurePanel(PHONE);

describe('les trois hauteurs', () => {
  it('bas : ses premiers mots ; milieu : la carte garde la moitié ; haut : juste sous le champ', () => {
    expect(heights.low).toBe(96);
    expect(heights.high).toBe(760 - 170);
    expect(heights.middle).toBeGreaterThan(heights.low);
    expect(heights.middle).toBeLessThan(760 / 2);
  });

  it.each([
    ['texte à 200 %', { room: 640, top: 250, header: 190 }],
    ['petit téléphone', { room: 480, top: 170, header: 96 }],
    ['écran presque sans place', { room: 300, top: 200, header: 150 }],
  ])('%s : dans l’ordre, et jamais plus que la place', (_, room) => {
    const { low, middle, high } = measurePanel(room);
    expect(low).toBeLessThanOrEqual(middle);
    expect(middle).toBeLessThanOrEqual(high);
    expect(high).toBeLessThanOrEqual(room.room);
  });
});

describe('quand on le lâche', () => {
  it('il va à la hauteur la plus proche', () => {
    expect(settlePanel(heights.low + 20, 0, heights)).toBe('low');
    expect(settlePanel(heights.middle + 40, 0, heights)).toBe('middle');
    expect(settlePanel(heights.high - 30, 0, heights)).toBe('high');
  });

  it('lancé, il va jusqu’à la suivante', () => {
    // Vitesse en dp par seconde ; vers le haut, le panneau grandit.
    expect(settlePanel(heights.middle + 10, 1500, heights)).toBe('high');
    expect(settlePanel(heights.middle - 10, -1500, heights)).toBe('low');
  });
});

it('au doigt ou au lecteur d’écran, il monte et descend d’un cran, sans sortir des trois', () => {
  expect(movePanel('low', 1)).toBe('middle');
  expect(movePanel('middle', 1)).toBe('high');
  expect(movePanel('high', 1)).toBe('high');
  expect(movePanel('low', -1)).toBe('low');
});

it('tout en haut, la liste reste celle de la carte à mi-hauteur : elle ne se vide pas', () => {
  expect(selectCoverHeight('low', heights)).toBe(heights.low);
  expect(selectCoverHeight('middle', heights)).toBe(heights.middle);
  expect(selectCoverHeight('high', heights)).toBe(heights.middle);
});
