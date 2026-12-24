// Point de décision lowMassIncensation (en attente ; réglage do ; CR n. 426) : encensement d'avant
// l'introït à une messe basse, quand la règle « omit Incipit » saute les prières au bas de l'autel (2
// février, Cendres, Rameaux). DO saute au titre suivant et avale le crochet « !*S » : l'encensement
// paraît. Option solemn-mass-only : caché, comme les autres jours. Consultée par l'ordinaire seulement, ces
// jours-là (93 en 2020-2050, mesuré). Ordo de remplissage.
import { describe, expect, it } from 'vitest';
import { composeTestOrdinary, listPieceTexts, type TestMassDay } from '../support/mass-ordinary.ts';

const OMITTED: TestMassDay = { rule: 'omit Incipit' };
const SOLEMN: TestMassDay = {
  date: '2026-04-02',
  file: 'Tempora/Quad6-4',
  rank: 'Feria Quinta;;Feria privilegiata;;7',
  rule: 'omit Incipit',
};

/** Parties, traces de la décision et issue de son étape. */
function describeDay(day: TestMassDay, settings = {}) {
  const composed = composeTestOrdinary(day, settings);
  const { parts, explanation } = composed.ordinary;
  const traces = explanation.decisions.filter((item) => item.decisionId === 'lowMassIncensation');
  const step = explanation.steps.find((item) => item.ruleId === 'mass.ordinary-incensation');
  return { composed, keys: parts.map((part) => part.key), traces, outcome: step?.parameters.outcome };
}

const OUTCOMES = { do: 'encensement montré', 'solemn-mass-only': 'encensement non montré' };

describe('lowMassIncensation', () => {
  it('do : l’encensement paraît, sans les prières au bas de l’autel', () => {
    const { composed, keys, traces, outcome } = describeDay(OMITTED);
    expect(keys.slice(0, 3)).toEqual(['foot-of-the-altar', 'incensation', 'introit']);
    expect(listPieceTexts(composed, 'incensation')).toEqual(['v. Fumus fictus']);
    expect(traces).toMatchObject([{ option: 'do', outcomes: OUTCOMES, optionsDisagree: true }]);
    expect(outcome).toBe('encensement montré');
  });

  it('solemn-mass-only : pas de partie, comme les autres jours ; le reste ne change pas', () => {
    const { composed, keys, traces, outcome } = describeDay(OMITTED, {
      overrides: { lowMassIncensation: 'solemn-mass-only' },
    });
    expect(keys.slice(0, 2)).toEqual(['foot-of-the-altar', 'introit']);
    expect(traces).toMatchObject([{ option: 'solemn-mass-only', outcomes: OUTCOMES, optionsDisagree: true }]);
    expect(outcome).toBe('encensement non montré');
    const shown = describeDay(OMITTED).composed.ordinary.parts.filter((part) => part.key !== 'incensation');
    expect(composed.ordinary.parts).toEqual(shown);
  });

  it('réglage courant : do', () => {
    expect(describeDay(OMITTED, { policy: 'current' }).traces).toMatchObject([{ option: 'do' }]);
  });

  it.each([
    ['sans « omit Incipit »', {}],
    ['une autre partie omise', { rule: 'omit Kyrie' }],
    ['messe solennelle : l’encensement est dit sous les deux options', SOLEMN],
  ])('non consultée : %s', (_, day) => {
    const { traces, outcome } = describeDay(day);
    expect(traces).toEqual([]);
    expect(outcome).toBeUndefined();
  });
});
