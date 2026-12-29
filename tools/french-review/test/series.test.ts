import { describe, expect, it } from 'vitest';
import { keyOfText, readSeries } from '../src/series.ts';
import { FILLER_FRENCH } from './support/filler.ts';

const place = { domain: 'missa', file: 'Tempora/Essai', section: 'Oratio' };
const write = (texts: readonly unknown[]): string =>
  JSON.stringify({ title: 'Série de remplissage', sourceId: 'exemple-remplissage', texts });

describe('readSeries', () => {
  it('lit une série : sans condition écrite, le texte est celui de tous les jours', () => {
    const series = readSeries(write([{ ...place, french: FILLER_FRENCH }]));
    expect(series.texts).toEqual([{ ...place, condition: '', french: FILLER_FRENCH }]);
  });

  it('garde le français tel quel, espaces et lignes comprises', () => {
    const french = '  [Remplissage] ligne\n\nautre ligne ';
    expect(readSeries(write([{ ...place, french }])).texts[0]?.french).toBe(french);
  });

  it.each([null, '', ' \n '])('rend absent un français absent ou vide : %j', (french) => {
    expect(readSeries(write([{ ...place, french }])).texts[0]?.french).toBeNull();
  });

  it('refuse un français oublié : il doit être dit absent', () => {
    expect(() => readSeries(write([place]))).toThrow('texts.0.french');
  });

  it('refuse deux fois le même texte, et dit lequel', () => {
    const text = { ...place, french: FILLER_FRENCH };
    expect(() => readSeries(write([text, text]))).toThrow('missa Tempora/Essai [Oratio]');
  });

  it('refuse un fichier qui n’est pas du JSON', () => {
    expect(() => readSeries('{')).toThrow('illisible');
  });

  it('refuse un champ inconnu', () => {
    expect(() => readSeries(write([{ ...place, french: null, francais: 'x' }]))).toThrow('francais');
  });
});

describe('keyOfText', () => {
  it('distingue deux variantes de la même section', () => {
    const text = { ...place, domain: 'missa' as const, condition: '', french: null };
    expect(keyOfText(text)).not.toBe(keyOfText({ ...text, condition: 'rubrica 1960' }));
  });
});
