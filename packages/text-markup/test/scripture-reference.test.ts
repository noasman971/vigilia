import { describe, expect, test } from 'vitest';
import { isScriptureReference } from '../src/scripture-reference.ts';
import { parse } from './support.ts';

/** Pas de types de Node dans ce paquet : l'horloge existe partout où Vitest tourne. */
declare const performance: { now(): number };

describe('références bibliques', () => {
  test.each([
    'Isa 9:6',
    '1 Cor 3:19; 3:20',
    'Ps 45:6 et 5',
    'Ps 78:2 & 11',
    'Malach 3:1; 1 Par 29:12',
    'Joël 2:13',
    'Matt, 28. 1-7',
    'Psalmus 46',
    'Ps. 116',
    'Ps:79:2-3',
    'Antiphona Ps 50:9',
  ])('« %s »', (source) => expect(isScriptureReference(source)).toBe(true));

  test.each([
    '',
    'Tractus',
    'Isa',
    '1 et 2',
    '9:6',
    '1 2:3',
    'Pro Papa 3 diebus',
    'Ps 45 ante',
    'Canticum Isaiæ 12:1-6',
  ])('pas « %s »', (source) => expect(isScriptureReference(source)).toBe(false));

  test('temps linéaire : 2 000 références en moins de 100 ms', () => {
    // Le dernier mot fait échouer toute la ligne : c'est là qu'une expression à répétitions s'emballe.
    const line = `!${'Ps 1:1; '.repeat(2000)}fin`;
    const durations = Array.from({ length: 5 }, () => {
      const start = performance.now();
      parse(line);
      return performance.now() - start;
    });
    // La meilleure de cinq : un poste chargé ralentit une mesure, pas toutes.
    expect(Math.min(...durations)).toBeLessThan(100);
  });
});
