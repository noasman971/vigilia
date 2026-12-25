// Gestes du chapelet : une touche avance, un glissement recule, un doigt qui tremble ne se trompe pas de sens.
import { expect, test } from 'vitest';
import { isBounce, readPageGesture } from '../../../src/screens/rosary/page-gesture.ts';

const START = { x: 200, y: 400 };
const move = (x: number, y: number) => readPageGesture(START, { x: START.x + x, y: START.y + y });

test('une touche avance, même si le pouce bouge un peu', () => {
  expect(move(0, 0)).toBe(1);
  expect(move(-15, 15)).toBe(1);
  expect(move(24, 0)).toBe(1);
});

test('glisser vers la droite recule, vers la gauche avance', () => {
  expect(move(60, 10)).toBe(-1);
  expect(move(-60, -10)).toBe(1);
});

test('un geste sans sens clair ne fait rien', () => {
  expect(move(40, 0)).toBeNull();
  expect(move(0, 90)).toBeNull();
  expect(move(70, 60)).toBeNull();
});

test('deux touches trop proches n’en font qu’une', () => {
  expect(isBounce(null, 1000)).toBe(false);
  expect(isBounce(1000, 1120)).toBe(true);
  expect(isBounce(1000, 1349)).toBe(true);
  expect(isBounce(1000, 1350)).toBe(false);
  // Horloge des touches repartie de zéro : la touche compte.
  expect(isBounce(1000, 10)).toBe(false);
});
