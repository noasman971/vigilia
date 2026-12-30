// Évangile et oraison du jour, avec un moteur de fantaisie.
import { describe, expect, it, vi } from 'vitest';
import type { AppEngine } from '../../../src/liturgy/engine.ts';
import { readCollect } from '../../../src/screens/day-lectio/collect.ts';
import { listNotes, writePill, writeReview } from '../../../src/screens/day-lectio/day-lectio-words.ts';
import { findLectioMass } from '../../../src/screens/day-lectio/lectio-mass.ts';
import { listWeek, nameGospel, readLectioOfDay } from '../../../src/screens/day-lectio/lectio-of-day.ts';
import { makeMeditation } from '../../companion/meditations-document.ts';

const DATE = '2026-12-30';
const sayGospel = (reference: string) =>
  `Sequéntia ++ sancti Evangélii secúndum Lucam\n!${reference}\nTexte inventé.`;

function makeEngine(gospel: string | null, plan: Partial<{ isFullText: boolean }> | Error = {}): AppEngine {
  return {
    plan: () => {
      if (plan instanceof Error) throw plan;
      return { masses: [{ massNumber: 1, file: 'Tempora/Nat30', isFullText: false, ...plan }], firstMass: 1 };
    },
    mass: () => ({ sections: gospel === null ? [] : [{ section: 'Evangelium', text: sayGospel(gospel) }] }),
  } as unknown as AppEngine;
}
const MEDITATIONS = [makeMeditation('Du jour', 'Tempora/Nat30')];

describe('lectio d’une date', () => {
  it('sa référence et sa méditation', () => {
    expect(readLectioOfDay(makeEngine('Luc 2:15-20'), MEDITATIONS, DATE)).toMatchObject({
      reference: 'Saint Luc 2, 15-20',
      meditation: { title: 'Du jour' },
    });
  });
  it('un autre évangile : la référence, sans méditation', () => {
    expect(readLectioOfDay(makeEngine('Joannes 1:1-14'), MEDITATIONS, DATE)).toEqual({
      ...{ date: DATE, reference: 'Saint Jean 1, 1-14', meditation: null },
    });
  });
  it('une référence qui ne se lit pas : la méditation du formulaire, et sa référence à elle', () => {
    expect(readLectioOfDay(makeEngine('Luc 2:15-10'), MEDITATIONS, DATE).reference).toBe(
      'Saint Luc 2, 15-20',
    );
  });
  it('un jour sans évangile à part, ou qui ne se calcule pas : rien, et pas d’erreur', () => {
    const none = { date: DATE, reference: null, meditation: null };
    expect(readLectioOfDay(makeEngine('Luc 2:21', { isFullText: true }), [], DATE)).toEqual(none);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(readLectioOfDay(makeEngine(null, new Error('panne')), MEDITATIONS, DATE)).toEqual(none);
    expect(warn).toHaveBeenCalledOnce();
    expect(JSON.stringify(warn.mock.calls)).not.toContain(DATE);
    warn.mockRestore();
  });
});

describe('messe de la lectio', () => {
  const day = (...files: string[]) => ({
    masses: files.map((file, index) => ({ massNumber: index + 1, file })),
    shownMassNumber: 1,
  });
  it('le Jeudi saint, la messe du soir, et pas la messe chrismale', () => {
    const holyThursday = day('Tempora/Quad6-4rm1', 'Tempora/Quad6-4rm2');
    expect(findLectioMass(holyThursday)?.file).toBe('Tempora/Quad6-4rm2');
  });
  it('un autre jour, la messe que l’app montre d’abord', () => {
    expect(findLectioMass(day('Sancti/12-25m1', 'Sancti/12-25m2'))?.file).toBe('Sancti/12-25m1');
    expect(findLectioMass(day())).toBeNull();
  });
  it('l’évangile et la méditation sont ceux de cette messe', () => {
    const engine = {
      plan: () => day('Tempora/Quad6-4rm1', 'Tempora/Quad6-4rm2'),
      mass: (_: string, massNumber: number) => ({
        sections: [
          { section: 'Evangelium', text: sayGospel(massNumber === 2 ? 'Joannes 13:1-15' : 'Marc 6:7-13') },
        ],
      }),
    } as unknown as AppEngine;
    const evening = makeMeditation('Du soir', 'Tempora/Quad6-4rm2', {
      gospel: { book: 'jn', ranges: [{ chapter: 13, first: 1, last: 15 }] },
    });
    expect(readLectioOfDay(engine, [evening], '2027-03-25').meditation?.title).toBe('Du soir');
    expect(readLectioOfDay(engine, [], '2027-03-25').reference).toBe('Saint Jean 13, 1-15');
  });
});

it('la semaine va du lundi au dimanche, même d’une année à l’autre', () => {
  const week = [
    '2026-12-28',
    '2026-12-29',
    '2026-12-30',
    '2026-12-31',
    '2027-01-01',
    '2027-01-02',
    '2027-01-03',
  ];
  for (const date of week) expect(listWeek(date)).toEqual(week);
  expect(listWeek('2027-01-04')[0]).toBe('2027-01-04');
});

it('nomme un évangile en deux morceaux', () => {
  const ranges = [
    { chapter: 15, first: 26, last: 27 },
    { chapter: 16, first: 1, last: 4 },
  ];
  expect(nameGospel({ book: 'jn', ranges })).toBe('Saint Jean 15, 26-27; 16, 1-4');
});

describe('oraison', () => {
  const mass = {
    sections: [
      {
        section: 'Oratio',
        text: '$Oremus\nDeus invénte.\n$Per Dominum\n_\n!Commemoratio\nAltera.\n$Per Dominum',
      },
    ],
  } as unknown as Parameters<typeof readCollect>[0];
  it('le français du missel de 1882, sans la virgule qu’il laisse avant sa conclusion', () => {
    const french = { 'collect|deusinvente': [[null, ['Dieu inventé,']]] } as never;
    expect(readCollect(mass, french)).toEqual({ language: 'fr', text: 'Dieu inventé.' });
  });
  it('ce missel ne l’a pas, ou pas toute : le latin entier', () => {
    const latin = { language: 'la', text: 'Deus invénte.' };
    expect(readCollect(mass, {})).toEqual(latin);
    expect(readCollect(mass, { 'collect|deusinvente': [[null, null]] } as never)).toEqual(latin);
  });
  it('un jour sans collecte à part', () => {
    expect(readCollect({ sections: [] }, {})).toBeNull();
  });
});

describe('mots', () => {
  const meditation = MEDITATIONS[0]!;
  const finished = { meditation, reference: 'Saint Luc 2, 15-20', today: '2027-01-01', now: 7 };
  it('sans note, seule la résolution passe au cahier', () => {
    expect(listNotes({ ...finished, written: { note: ' ', resolution: '' } })).toEqual([
      { id: 'n8', kind: 'Résolution', date: '1er janvier', text: 'Résolution inventée.' },
    ]);
  });
  it('deux notes ont deux identifiants', () => {
    const notes = listNotes({ ...finished, written: { note: 'Oui', resolution: ' À moi. ' } });
    expect(notes.map(({ id }) => id)).toEqual(['n7', 'n8']);
    expect(notes[1]?.text).toBe('À moi.');
  });
  it('dit si un prêtre l’a relue', () => {
    expect(writeReview(meditation)).toMatch(/à faire relire par un prêtre\.$/);
    const review = { by: 'l’abbé Inventé', on: '2027-01-02' };
    expect(writeReview({ ...meditation, review })).toMatch(/relue par l’abbé Inventé\.$/);
  });
  it('la pastille dit le jour', () => {
    expect(writePill('2027-01-01')).toBe('Lectio divina, vendredi 1er janvier');
  });
});
