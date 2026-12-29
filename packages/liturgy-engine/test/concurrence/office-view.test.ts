// Office d'un jour vu à un moment (lot L6 ; docs/office.md, section 3.2, étapes 1 et 2) : ce que change la date de la
// veille, que Divinum Officium garde dans une dizaine de tests, et ce que change le soir. Instantané de test.
import { describe, expect, it } from 'vitest';
import type { OfficeMoment } from '../../src/calendar/office-string.ts';
import { viewOffice, type OfficeView } from '../../src/concurrence/office-view.ts';
import { parseCivilDate } from '../../src/dates/civil-date.ts';
import {
  createDecisionContext,
  createTestCalendarData,
  type TestCalendarInput,
} from '../support/calendar-data.ts';
import { saintsOf } from '../support/hour-office.ts';
import { officeHeaders } from '../support/liturgical-day.ts';

function view(date: string, input: TestCalendarInput, moment?: OfficeMoment, isMatins = false): OfficeView {
  const context = { data: createTestCalendarData(input), decisions: createDecisionContext(), isMatins };
  return viewOffice(parseCivilDate(date), { ...context, moment });
}

/** Le jour, vu de la veille. */
const eve = (civilDate: string): OfficeMoment => ({ kind: 'eve', civilDate: parseCivilDate(civilDate) });
const SECOND_VESPERS: OfficeMoment = { kind: 'second-vespers' };
const DAY_HOUR: OfficeMoment = { kind: 'day-hour' };

describe('la date de la veille', () => {
  it('29 décembre un dimanche : le 28 au soir, il ne prend pas encore la place du saint', () => {
    const input = {
      headers: [
        ...officeHeaders('Tempora/Nat1-0', 'Dominica infra Octavam;;Semiduplex;;5'),
        ...officeHeaders('Tempora/Nat29', 'Die V infra octavam Nativitatis;;Duplex;;2'),
        ...officeHeaders('Sancti/12-29', 'S. Ficti;;Duplex;;5.6'),
      ],
      fixedEntries: saintsOf('Sancti/12-29'),
    };
    expect(view('2024-12-29', input).occurrence.state.sanctoral.file).toBe('Tempora/Nat29');
    expect(view('2024-12-29', input, eve('2024-12-28')).occurrence.state.sanctoral.file).toBe('Sancti/12-29');
  });

  it('samedi 2 février : la veille au soir, le commun de la Vierge est encore celui de janvier', () => {
    const input = {
      headers: [
        ...officeHeaders('Tempora/Epi3-6', 'Sabbato;;Feria;;1'),
        ...['C10', 'C10b', 'C10c'].flatMap((name) =>
          officeHeaders(`Commune/${name}`, 'Sanctæ Mariæ Sabbato;;Simplex;;1.3;;vide C11'),
        ),
      ],
    };
    expect(view('2030-02-02', input).winning.file).toBe('Commune/C10c');
    expect(view('2030-02-02', input, eve('2030-02-01')).winning.file).toBe('Commune/C10b');
  });

  it('vigile un dimanche 1er décembre : le 30 novembre au soir, elle est ôtée', () => {
    const input = {
      headers: [
        ...officeHeaders('Tempora/Adv1-0', 'Dominica I Adventus;;Semiduplex;;5'),
        ...officeHeaders('Sancti/12-01', 'In Vigilia ficta;;Simplex;;5'),
      ],
      fixedEntries: saintsOf('Sancti/12-01'),
    };
    const saintOf = (moment?: OfficeMoment) =>
      view('2024-12-01', input, moment).occurrence.state.sanctoral.file;
    expect(saintOf(eve('2024-11-30'))).toBeNull();
    expect(saintOf()).toBe('Sancti/12-01');
  });

  it('garde de S. Matthias, année bissextile : d’après la veille aussi', () => {
    // La garde ôte `02-23o` les 22 et 23 février. Entrée fictive au 22, pour séparer la veille du jour.
    const input = {
      headers: [
        ...officeHeaders('Tempora/Quadp2-4', 'Feria;;Feria;;1'),
        ...officeHeaders('Sancti/02-23o', 'S. Ficti;;Duplex;;3'),
      ],
      fixedEntries: [{ monthDay: '02-22', file: 'Sancti/02-23o' }],
    };
    expect(view('2024-02-22', input).candidates.sanctoral.file).toBeNull();
    expect(view('2024-02-22', input, eve('2024-02-21')).candidates.sanctoral.file).toBe('Sancti/02-23o');
  });
});

describe('mémoires et texte de la mémoire', () => {
  it('aux Ires Vêpres d’un office du temps de Ire classe, aucune mémoire de ce jour', () => {
    const input = {
      headers: [
        ...officeHeaders('Tempora/Quad2-5', 'Titulus fictus;;Duplex I classis;;6.9'),
        ...officeHeaders('Sancti/03-06', 'S. Ficti;;Duplex;;6'),
      ],
      fixedEntries: saintsOf('Sancti/03-06'),
    };
    const atLauds = view('2026-03-06', input);
    expect([atLauds.memory.entries, atLauds.memoryTitle]).toEqual([
      ['Sancti/03-06'],
      'Commemoratio: S. Ficti',
    ]);
    const atEve = view('2026-03-06', input, eve('2026-03-05'));
    expect([atEve.memory.entries, atEve.memoryTitle]).toEqual([[], '']);
    expect(view('2026-03-06', input, SECOND_VESPERS).memoryTitle).not.toBe('');
  });

  it('sous un dimanche, un saint de rang 5 est commémoré le matin, pas le soir', () => {
    const input = {
      headers: [
        ...officeHeaders('Tempora/Pent07-0', 'Dominica VII;;Semiduplex;;5.6'),
        ...officeHeaders('Sancti/07-12', 'S. Ficti;;Duplex;;5'),
      ],
      fixedEntries: saintsOf('Sancti/07-12'),
    };
    const retainedAt = (moment?: OfficeMoment) => view('2026-07-12', input, moment).memory.retained;
    expect([retainedAt(), retainedAt(DAY_HOUR), retainedAt(SECOND_VESPERS)]).toEqual([
      'Sancti/07-12',
      'Sancti/07-12',
      null,
    ]);
  });

  it('mémoire « à Laudes seulement » : ni dite, ni posée à une autre heure', () => {
    const input = {
      headers: [
        ...officeHeaders('Tempora/Quad2-5', 'Feria sexta;;Feria major;;4.9'),
        ...officeHeaders('Sancti/03-06', 'S. Ficti;;Duplex;;3'),
      ],
      fixedEntries: saintsOf('Sancti/03-06'),
    };
    expect(view('2026-03-06', input).memory).toMatchObject({ retained: 'Sancti/03-06', retainedRank: 3 });
    expect(view('2026-03-06', input, SECOND_VESPERS).memory).toMatchObject({
      entries: [],
      retained: null,
      isRetainedSet: false,
    });
  });

  it('office transféré : dit le jour, tu le soir', () => {
    // 25 mars 2024, Lundi saint : l'Annonciation est transférée.
    const input = {
      headers: [
        ...officeHeaders('Tempora/Quad6-1', 'Feria Secunda Majoris Hebdomadæ;;Feria privilegiata;;7'),
        ...officeHeaders('Sancti/03-25', 'In Annuntiatione ficta;;Duplex I classis;;6'),
      ],
      fixedEntries: saintsOf('Sancti/03-25'),
    };
    expect(view('2024-03-25', input, DAY_HOUR).memoryTitle).toBe('Transfer: In Annuntiatione ficta');
    expect(view('2024-03-25', input, SECOND_VESPERS).memoryTitle).toBe('');
  });

  it('12 janvier (`01-12t`) : à Laudes, DO ne dit rien de la férie', () => {
    const input = {
      headers: [
        ...officeHeaders('Tempora/Epi1-1', 'Feria secunda;;Feria;;2.1'),
        ...officeHeaders('Sancti/01-12t', 'S. Ficti;;Duplex;;5'),
      ],
      fixedEntries: [{ monthDay: '01-12', file: 'Sancti/01-12t' }],
    };
    expect(view('2026-01-12', input).memoryTitle).toBe('');
    expect(view('2026-01-12', input, DAY_HOUR).memoryTitle).toBe('Commemoratio: Feria secunda');
  });
});

describe('Écriture courante', () => {
  const FERIA = 'Tempora/Quad2-5';
  const withSaint = (rank: number) => ({
    headers: [
      ...officeHeaders(FERIA, 'Feria sexta;;Feria major;;2.1'),
      ...officeHeaders('Sancti/03-06', `S. Ficti;;Duplex;;${rank}`),
    ],
    fixedEntries: saintsOf('Sancti/03-06'),
  });
  const ordinary = {
    headers: [
      ...officeHeaders('Tempora/Pent06-3', 'Feria quarta;;Feria;;1'),
      ...officeHeaders('Sancti/07-08', 'S. Ficti;;Duplex;;3'),
    ],
    fixedEntries: saintsOf('Sancti/07-08'),
  };

  it('à Matines, toujours ; à une heure du jour, sans mémoire annoncée ; le soir, jamais', () => {
    expect(view('2026-03-06', withSaint(5), DAY_HOUR, true).scriptureFile).toBe(FERIA);
    expect(view('2026-03-06', withSaint(5), DAY_HOUR).scriptureFile).toBeNull();
    expect(view('2026-07-08', ordinary, DAY_HOUR).scriptureFile).toBe('Tempora/Pent06-3');
    expect(view('2026-07-08', ordinary, SECOND_VESPERS).scriptureFile).toBeNull();
  });

  it('pas sous une fête de rang 7', () => {
    const onFeast = (rank: number) => {
      const headers = [
        ...officeHeaders('Tempora/Pent06-3', 'Feria quarta;;Feria major;;2.1'),
        ...officeHeaders('Sancti/07-08', `S. Ficti;;Duplex;;${rank}`),
      ];
      return view('2026-07-08', { ...ordinary, headers }, DAY_HOUR, true).scriptureFile;
    };
    expect([onFeast(6.9), onFeast(7)]).toEqual(['Tempora/Pent06-3', null]);
  });

  it('samedi de la Vierge : la férie qu’il remplace, le soir même aussi ; pas vu de la veille', () => {
    const input = {
      headers: [
        ...officeHeaders('Tempora/Pent06-6', 'Sabbato;;Feria;;1'),
        ...officeHeaders('Commune/C10', 'Sanctæ Mariæ Sabbato;;Simplex;;1.3;;vide C11'),
      ],
    };
    expect(view('2026-07-11', input, SECOND_VESPERS).scriptureFile).toBe('Tempora/Pent06-6');
    expect(view('2026-07-11', input, eve('2026-07-10')).scriptureFile).toBeNull();
  });
});
