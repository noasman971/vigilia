// Adresse du chapelet : la série, le mystère ou la Miséricorde demandés ; une valeur inconnue ne demande rien.
import { expect, test } from 'vitest';
import { readRosaryRequest } from '../../../src/screens/rosary/rosary-request.ts';

const NOTHING = { series: null, decade: null, isMercy: false };

test('sans paramètre, l’adresse ne demande rien', () => {
  expect(readRosaryRequest(undefined, undefined, undefined)).toEqual(NOTHING);
});

test('chaque série et chaque mystère se demandent', () => {
  for (const series of ['joyful', 'sorrowful', 'glorious', 'luminous']) {
    expect(readRosaryRequest(series, '2', undefined)).toEqual({ series, decade: 2, isMercy: false });
  }
  for (const decade of [1, 2, 3, 4, 5]) {
    expect(readRosaryRequest(undefined, String(decade), undefined)).toEqual({ ...NOTHING, decade });
  }
});

test('un lien abîmé ouvre le chapelet du jour, sans arrêter l’app', () => {
  expect(readRosaryRequest('joyeux', '6', 'autre')).toEqual(NOTHING);
  expect(readRosaryRequest('', '2.0', '')).toEqual(NOTHING);
  expect(readRosaryRequest(['joyful', 'glorious'], ['1', '2'], ['mercy', 'mercy'])).toEqual(NOTHING);
});
