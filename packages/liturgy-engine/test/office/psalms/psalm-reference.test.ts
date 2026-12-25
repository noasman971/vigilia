// Références de psaumes (lot L5), sans base. Formes relevées dans la base et dans les heures de 2026 de DO.
import { describe, expect, it } from 'vitest';
import {
  parsePsalmCall,
  parsePsalmList,
  parsePsalmReference,
} from '../../../src/office/psalms/psalm-reference.ts';

const whole = (number: number) => ({ number, from: null, to: null });
const verse = (number: number, letter: string | null = null) => ({ verse: number, letter });

describe('référence d’un tableau du psautier', () => {
  it.each([
    ['109', whole(109)],
    [' 81 ', whole(81)],
    ['9(2-11)', { number: 9, from: verse(2), to: verse(11) }],
    ["17('36a'-51)", { number: 17, from: verse(36, 'a'), to: verse(51) }],
    ["142('8a'-'12b')", { number: 142, from: verse(8, 'a'), to: verse(12, 'b') }],
    ["144(8-'13a')", { number: 144, from: verse(8), to: verse(13, 'a') }],
    ['138_', whole(138)],
  ])('%s', (text, expected) => {
    expect(parsePsalmReference(text)).toEqual(expected);
  });

  it.each(['', '[46]', 'canticum', '9(2)', '9(2-)', '9(a-b)', '9(2-11'])('« %s » : refusée', (text) => {
    expect(parsePsalmReference(text)).toBeNull();
  });
});

describe('liste de références', () => {
  it('virgules ou points-virgules, espaces en trop', () => {
    expect(parsePsalmList('53, 54(2-16)')).toEqual([
      whole(53),
      { number: 54, from: verse(2), to: verse(16) },
    ]);
    expect(parsePsalmList('109;110;111')).toEqual([whole(109), whole(110), whole(111)]);
  });

  it('un seul élément illisible refuse la liste : rien n’est omis sans bruit', () => {
    expect(parsePsalmList("23,18(2-'7b'),[46]")).toBeNull();
    expect(parsePsalmList('109;;110')).toBeNull();
    expect(parsePsalmList(';109')).toBeNull();
  });

  it('séparateur de fin sans effet, comme `split` de Perl (« 46; », Matines du Sacré-Cœur)', () => {
    expect(parsePsalmList('46;')).toEqual([whole(46)]);
    expect(parsePsalmList('46;47;;')).toEqual([whole(46), whole(47)]);
    expect(parsePsalmList('53,')).toEqual([whole(53)]);
  });

  it.each(['', ';', ','])('liste vide « %s » : refusée, pas une liste sans psaume', (list) => {
    expect(parsePsalmList(list)).toBeNull();
  });
});

describe('appel « &psalm(…) »', () => {
  const call = (reference: object, hasDoxology = true) => ({ reference, hasDoxology });
  it.each([
    ['&psalm(109)', call(whole(109))],
    ['&psalm(-53)', call(whole(53))],
    ['&psalm(-118,33,48)', call({ number: 118, from: verse(33), to: verse(48) })],
    ['&psalm(- 26,7,14)', call({ number: 26, from: verse(7), to: verse(14) })],
    ["&psalm(144,'13b',21)", call({ number: 144, from: verse(13, 'b'), to: verse(21) })],
    ['&psalm(129,1)', call(whole(129), false)],
    // Trois arguments : 1 est un verset, pas la marque « sans doxologie » (118, première part à Prime).
    ['&psalm(118,1,16)', call({ number: 118, from: verse(1), to: verse(16) })],
  ])('%s', (token, expected) => {
    expect(parsePsalmCall(token)).toEqual(expected);
  });

  it.each(['&Gloria', '&psalm()', '&psalm(109', '&psalm(109,2)', '&psalm(9,2,11,1)', '$psalm(109)'])(
    '« %s » : ce n’en est pas un',
    (token) => {
      expect(parsePsalmCall(token)).toBeNull();
    },
  );
});
