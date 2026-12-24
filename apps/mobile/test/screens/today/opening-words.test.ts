import type { ComposedMass, ComposedSection, TextSource } from '@vigilia/liturgy-engine';
import { textOf } from '@vigilia/text-markup';
import { describe, expect, test } from 'vitest';
import { describeMassDetail } from '../../../src/screens/today/mass-detail.ts';
import { findOpeningWords, nameOpening } from '../../../src/screens/today/opening-words.ts';

// Textes d'essai : des mots français quelconques, jamais un texte liturgique.
const SOURCE: TextSource = { domain: 'missa', file: 'Essai/01', section: 'Introitus', variantCondition: '' };

const section = (name: ComposedSection['section'], text: string): ComposedSection => ({
  section: name,
  text,
  sources: [SOURCE],
});

const compose = (part: Partial<ComposedMass>): ComposedMass => ({
  date: { year: 2026, month: 12, day: 23 },
  massNumber: 1,
  file: 'Essai/01',
  isFullText: false,
  prelude: null,
  sections: [],
  postMissam: null,
  explanation: { steps: [], decisions: [] },
  ...part,
});

const prelude = (text: string) =>
  compose({ isFullText: true, prelude: { section: 'Prelude', text, sources: [SOURCE] } });

const readWords = (mass: ComposedMass) => {
  const words = findOpeningWords(mass);
  return words === null ? null : [words.origin, words.isCut, textOf(words.block)];
};

describe('findOpeningWords', () => {
  test('l’antienne d’introït entière, sans la référence ni le psaume', () => {
    const introit = section(
      'Introitus',
      '!Ps 1:1\nv. Premiers mots : la suite.\n!Ps 2\nLe psaume.\n&Gloria\n',
    );
    const words = findOpeningWords(compose({ sections: [introit] }));
    expect(words).toMatchObject({ origin: 'introit', isCut: false, sources: [SOURCE] });
    expect(words && textOf(words.block)).toBe('Premiers mots : la suite.');
    expect(words?.block.opening).toBe('initial');
  });

  test('un introït absent de la base reste un texte absent', () => {
    const introit = section('Introitus', '⟦manquant Essai/01:Introitus⟧');
    expect(findOpeningWords(compose({ sections: [introit] }))?.block.kind).toBe('missing');
    expect(findOpeningWords(compose({}))).toBeNull();
    expect(findOpeningWords(prelude('!Une rubrique seule.'))).toBeNull();
    expect(findOpeningWords(compose({ isFullText: true }))).toBeNull();
  });

  test('texte continu : la première prière, coupée après son adresse', () => {
    const address = 'Une adresse assez longue pour n’être ni une réponse ni une invitation :';
    const text = `!Une rubrique : elle ne compte pas.\nv. Prions.\n${address} puis la demande : fin.\n`;
    expect(readWords(prelude(text))).toEqual(['full-text', true, address]);
  });

  test('texte continu sans deux-points : la prière entière', () => {
    const prayer = 'Une prière assez longue pour être prise, et qui ne contient aucun deux-points.';
    expect(readWords(prelude(`V. ${prayer}`))).toEqual(['full-text', false, prayer]);
  });
});

describe('describeMassDetail', () => {
  const plan = (gloria: boolean | null, credo: boolean | null, preface: string | null) => ({
    gloria,
    credo,
    preface,
  });

  test('dit le Gloria et le Credo, chacun pour soi', () => {
    const read = (gloria: boolean, credo: boolean) =>
      describeMassDetail(plan(gloria, credo, 'Communis'), compose({}))?.chants;
    expect(read(true, true)).toBe('Gloria et Credo');
    expect(read(true, false)).toBe('Gloria, sans Credo');
    expect(read(false, true)).toBe('Credo, sans Gloria');
    expect(read(false, false)).toBe('Sans Gloria ni Credo');
  });

  test('un Gloria dit dans la collecte compte, même si le plan dit non', () => {
    const collect = '!!Oratio\nUne prière.\n_\n!!Gloria\nv. Glória in excélsis Deo.';
    const mass = compose({ sections: [section('Oratio', collect)] });
    expect(describeMassDetail(plan(false, true, null), mass)?.chants).toBe('Gloria et Credo');
    expect(describeMassDetail(plan(false, false, null), mass)?.chants).toBe('Gloria, sans Credo');
  });

  test('garde le titre latin d’une préface sans nom français relu', () => {
    const mass = compose({ sections: [section('Prefatio', '!de Titulo\nv. Le texte.')] });
    expect(describeMassDetail(plan(false, false, 'Titulus'), mass)?.preface).toEqual({
      text: 'de Titulo',
      language: 'la',
    });
    expect(describeMassDetail(plan(false, false, 'Nat'), mass)?.preface).toEqual({
      text: 'préface de Noël',
      language: 'fr',
    });
    expect(describeMassDetail(plan(false, false, null), compose({}))?.preface).toBeNull();
  });

  test('ne dit rien quand le plan ne dit rien', () => {
    expect(describeMassDetail(plan(null, null, null), compose({}))).toBeNull();
  });
});

test('nameOpening dit de quelle messe viennent les premiers mots', () => {
  const introit = { origin: 'introit' } as const;
  const fullText = { origin: 'full-text' } as const;
  expect(nameOpening(introit, 'Messe', null)).toBe('Introït');
  expect(nameOpening(introit, 'Messe', 1)).toBe('Introït de la première messe');
  expect(nameOpening(introit, 'Messe', 3)).toBe('Introït de la troisième messe');
  expect(nameOpening(fullText, 'Action liturgique', null)).toBe('Début de l’action liturgique');
  expect(nameOpening(fullText, 'Vigile pascale', null)).toBe('Début de la vigile pascale');
});
