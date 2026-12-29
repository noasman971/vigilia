// Gestes du chapelet : une touche avance, un glissement recule, un doigt qui tremble ne se trompe pas de sens.
import { expect, test } from 'vitest';
import { isBounce, isSideways, readPageGesture } from '../../../src/screens/rosary/page-gesture.ts';

const START = { x: 200, y: 400 };
const moveBy = (x: number, y: number) => ({ x: START.x + x, y: START.y + y });
const read = (x: number, y: number) => readPageGesture(START, moveBy(x, y));

test('une touche avance, même si le pouce bouge un peu', () => {
  expect(read(0, 0)).toBe(1);
  expect(read(-15, 15)).toBe(1);
  expect(read(24, 0)).toBe(1);
});

test('glisser vers la droite recule, vers la gauche avance', () => {
  expect(read(60, 10)).toBe(-1);
  expect(read(-60, -10)).toBe(1);
});

test('un pouce qui glisse descend un peu : le geste compte quand même', () => {
  expect(read(90, 45)).toBe(-1);
  expect(read(-90, -45)).toBe(1);
});

test('un geste sans sens clair ne fait rien', () => {
  expect(read(25, 0)).toBeNull();
  expect(read(59, 0)).toBeNull();
  expect(read(0, 90)).toBeNull();
  expect(read(70, 60)).toBeNull();
});

test('un doigt qui part de côté tient la page ; vers le haut, le bas ou en biais, elle défile', () => {
  const isHeld = (x: number, y: number) => isSideways(START, moveBy(x, y));
  expect([isHeld(10, 0), isHeld(-10, 0), isHeld(30, 15)]).toEqual([true, true, true]);
  expect([isHeld(9, 0), isHeld(0, 40), isHeld(20, 20), isHeld(-20, 40)]).toEqual([
    ...[false, false, false, false],
  ]);
});

test('deux touches trop proches n’en font qu’une', () => {
  expect(isBounce(null, 1000)).toBe(false);
  expect(isBounce(1000, 1120)).toBe(true);
  expect(isBounce(1000, 1349)).toBe(true);
  expect(isBounce(1000, 1350)).toBe(false);
  // Horloge des touches repartie de zéro : la touche compte.
  expect(isBounce(1000, 10)).toBe(false);
});
