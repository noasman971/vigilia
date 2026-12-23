// Prochain jour d'un texte. Les fichiers et les messes sont factices.
import { describe, expect, test } from 'vitest';
import type { TextSource } from '@vigilia/liturgy-engine';
import {
  createFormularyDates,
  listComingDates,
  type SaidMass,
  type SaidTexts,
} from '../../src/search/date-of-file.ts';

const makeMass = (mass: Partial<SaidMass>): SaidMass => ({
  massNumber: 1,
  file: null,
  commune: null,
  communicantes: null,
  hancIgitur: null,
  commemorations: [],
  ...mass,
});

/** Texte de la messe : « fichier|section », ou « fichier|section|condition » pour une variante. */
function makeText(place: string, domain: TextSource['domain'] = 'missa'): TextSource {
  const [file = '', section = '', variantCondition = ''] = place.split('|');
  return { domain, file, section, variantCondition };
}

/** Messe composée de ces textes. */
const makeTexts = (...sources: readonly TextSource[]): SaidTexts => ({
  prelude: null,
  sections: sources.map((source) => ({ sources: [source] })),
  postMissam: null,
});

describe('listComingDates', () => {
  test('va d’aujourd’hui au même jour de l’an prochain', () => {
    const dates = listComingDates('2026-12-23');
    expect(dates).toHaveLength(366);
    expect(dates.slice(0, 1)).toEqual(['2026-12-23']);
    expect(dates.slice(-2)).toEqual(['2027-12-22', '2027-12-23']);
  });
});

describe('createFormularyDates', () => {
  test('garde le premier jour, et la messe de ce jour', () => {
    const dates = createFormularyDates();
    const texts = makeTexts(makeText('Sancti/01-01|Oratio'));
    dates.addMass('2027-01-01', makeMass({ massNumber: 2, file: 'Sancti/01-01' }), texts);
    dates.addMass('2027-02-01', makeMass({ file: 'Sancti/01-01' }), texts);
    const expected = { date: '2027-01-01', massNumber: 2, role: 'formulary' };
    expect(dates.find(makeText('Sancti/01-01|Oratio'))).toEqual(expected);
    expect(dates.find(makeText('Sancti/01-01|Officium'))).toEqual(expected);
    expect(dates.find(makeText('Sancti/01-01|Introitus'))).toBeNull();
    expect(dates.find(makeText('Sancti/01-02|Oratio'))).toBeNull();
  });

  test('préfère la messe d’un formulaire à celle qui lui emprunte plus tôt', () => {
    const dates = createFormularyDates();
    const texts = makeTexts(makeText('Tempora/Adv1-0|Introitus'));
    dates.addMass('2027-01-01', makeMass({ file: 'Tempora/Adv1-1' }), texts);
    const borrowed = { date: '2027-01-01', massNumber: 1, role: 'formulary' };
    expect(dates.find(makeText('Tempora/Adv1-0|Introitus'))).toEqual(borrowed);
    dates.addMass('2027-02-01', makeMass({ file: 'Tempora/Adv1-0' }), texts);
    expect(dates.find(makeText('Tempora/Adv1-0|Introitus'))?.date).toBe('2027-02-01');
  });

  test('dit d’où vient un texte emprunté', () => {
    const dates = createFormularyDates();
    const mass = makeMass({
      file: 'Sancti/01-01',
      commune: 'Commune/C1',
      commemorations: [{ file: 'Sancti/01-02' }],
      communicantes: 'winner:Communicantes',
      hancIgitur: 'H-Pent',
    });
    const places = [
      'Commune/C1|Lectio',
      'Sancti/01-02|Oratio',
      'Ordo/Prefationes|Nat',
      'Ordo/Prayers|Oremus',
    ];
    dates.addMass('2027-01-01', mass, makeTexts(...places.map((place) => makeText(place))));
    const roles = [
      ['Commune/C1', 'Lectio', 'commune'],
      ['Commune/C1', 'Officium', 'commune'],
      ['Sancti/01-02', 'Oratio', 'commemoration'],
      ['Sancti/01-02', 'Rank', 'commemoration'],
      ['Ordo/Prefationes', 'Nat', 'ordinary'],
      ['Ordo/Prefationes', 'H-Pent', 'ordinary'],
      ['Sancti/01-01', 'Communicantes', 'formulary'],
    ] as const;
    for (const [file, section, role] of roles)
      expect(dates.find(makeText(`${file}|${section}`))?.role).toBe(role);
    // Une prière de chaque messe n'a pas de jour à elle.
    expect(dates.find(makeText('Ordo/Prayers|Oremus'))).toBeNull();
  });

  test('ne date que la variante dite, dans son domaine', () => {
    const dates = createFormularyDates();
    const said = makeText('Commune/C1|Graduale|tempore ficto', 'horas');
    dates.addMass('2027-01-01', makeMass({ file: 'Sancti/01-01', commune: 'Commune/C1' }), makeTexts(said));
    expect(dates.find(said)?.date).toBe('2027-01-01');
    expect(dates.find({ ...said, variantCondition: '' })).toBeNull();
    expect(dates.find({ ...said, domain: 'missa' })).toBeNull();
    // L'autre variante a son propre jour.
    const other = { ...said, variantCondition: '' };
    dates.addMass('2027-02-01', makeMass({ file: 'Sancti/02-01' }), makeTexts(other));
    expect([said, other].map((text) => dates.find(text)?.date)).toEqual(['2027-01-01', '2027-02-01']);
  });

  test('date un titre et une insertion du canon quels que soient leur domaine et leur variante', () => {
    const dates = createFormularyDates();
    const mass = makeMass({
      file: 'Sancti/01-01',
      communicantes: 'winner:Communicantes',
      hancIgitur: 'H-Pent',
    });
    dates.addMass('2027-01-01', mass, makeTexts());
    for (const place of ['Sancti/01-01|Rank', 'Sancti/01-01|Communicantes', 'Ordo/Prefationes|H-Pent']) {
      expect(dates.find(makeText(`${place}|tempore ficto`))?.date).toBe('2027-01-01');
      expect(dates.find(makeText(place, 'horas'))?.date).toBe('2027-01-01');
    }
  });

  test('compte les parties ajoutées avant et après la messe', () => {
    const dates = createFormularyDates();
    const makePart = (section: string) => ({ sources: [makeText(`Tempora/Quad6-4r|${section}`)] });
    const texts = { prelude: makePart('Prelude'), sections: [], postMissam: makePart('Post Missam') };
    dates.addMass('2027-03-25', makeMass({ file: 'Tempora/Quad6-4r' }), texts);
    expect(dates.find(makeText('Tempora/Quad6-4r|Prelude'))?.date).toBe('2027-03-25');
    expect(dates.find(makeText('Tempora/Quad6-4r|Post Missam'))?.date).toBe('2027-03-25');
  });
});
