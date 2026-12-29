// Reprise de l'antienne au début du psaume (CR n. 198 ; lot L5), sans base. Versets de remplissage.
import { describe, expect, it } from 'vitest';
import {
  ANTIPHON_RESUMPTION_MARK as MARK,
  findAntiphonEnd,
  markAntiphonResumption,
} from '../../../src/office/psalms/antiphon-resumption.ts';

const VERSE = 'Cælum et térra * jubiláte, omnes  géntes: canté.';

describe('fin de l’antienne dans le verset', () => {
  const rest = (antiphon: string, verse = VERSE) => {
    const end = findAntiphonEnd(verse, antiphon);
    return end === null ? null : verse.slice(end);
  };

  it.each([
    ['Cælum et terra.', 'jubiláte, omnes  géntes: canté.'],
    ['CAELUM * et térra', 'jubiláte, omnes  géntes: canté.'],
    ['Cælum et terra iubilate', 'omnes  géntes: canté.'],
    ['Cælum et terra * jubilate omnes gentes, cante.', ''],
  ])('« %s »', (antiphon, expected) => {
    expect(rest(antiphon)).toBe(expected);
  });

  it.each([
    ['un mot différent', 'Cælum et mare'],
    ['plus longue que le verset', 'Cælum et terra jubilate omnes gentes cante, allelúja.'],
    ['vide', ''],
    ['ponctuation seule', ' * '],
  ])('%s : aucune reprise', (_name, antiphon) => {
    expect(rest(antiphon)).toBeNull();
  });

  it('comme DO : le mot du verset doit seulement contenir celui de l’antienne', () => {
    expect(rest('Cælum et ter')).toBe('jubiláte, omnes  géntes: canté.');
  });

  it('comme DO : « ǽ » et « Í » gardent leur accent', () => {
    expect(rest('sǽcula', 'sæcula ficta')).toBeNull();
    expect(rest('Ítalia', 'Italia ficta')).toBeNull();
    expect(rest('Ítalia', 'Ítalia ficta')).toBe('ficta');
  });
});

describe('marque dans le psaume', () => {
  it('au milieu du premier verset : rien d’autre ne change', () => {
    const lines = [`17:3b ${VERSE}`, '17:4 Secundus * versus.'];
    const marked = markAntiphonResumption(lines, 'Cælum et terra')!;
    expect(marked[0]).toBe(`17:3b Cælum et térra * ${MARK} jubiláte, omnes  géntes: canté.`);
    expect(marked.join('\n').replace(`${MARK} `, '')).toBe(lines.join('\n'));
  });

  it('antienne égale au premier verset : en tête du second', () => {
    const lines = ['17:1 Primus * versus.', '17:2 Secundus * versus.', '17:3 Tertius.'];
    expect(markAntiphonResumption(lines, 'Primus versus.')).toEqual([
      lines[0],
      `17:2 ${MARK} Secundus * versus.`,
      lines[2],
    ]);
    expect(markAntiphonResumption(lines.slice(0, 1), 'Primus versus.')).toBeNull();
  });

  it('verset sans numéro, ou psaume qui ne commence pas ainsi : aucune marque', () => {
    expect(markAntiphonResumption(['Primus * versus.'], 'Primus')).toBeNull();
    expect(markAntiphonResumption([`17:1 ${VERSE}`], 'Aliud')).toBeNull();
    expect(markAntiphonResumption([], 'Primus')).toBeNull();
  });
});
