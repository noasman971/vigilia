// Office d'une heure (lot L6 ; docs/office.md, sections 2 et 3) : Matines à None, Vêpres et Complies, restrictions du
// soir, règles lues, explication. Instantané de test, titres de remplissage ; aucun texte liturgique.
import { describe, expect, it } from 'vitest';
import { computeCalendarCandidates } from '../../src/calendar/calendar-candidates.ts';
import { computeNextDay, computeNextDayWeek } from '../../src/calendar/next-day-week.ts';
import type { OfficeMoment } from '../../src/calendar/office-string.ts';
import { computeDayOfWeek, formatCivilDate, parseCivilDate } from '../../src/dates/civil-date.ts';
import { computeLiturgicalWeek } from '../../src/dates/liturgical-week.ts';
import { listRecordedSteps } from '../../src/explanation/explanation-step.ts';
import { OFFICE_HOURS } from '../../src/office/office-types.ts';
import { restrictEveningSanctoral } from '../../src/precedence/evening-restrictions.ts';
import { createOccurrenceInput, EMPTY_SIDE } from '../../src/precedence/occurrence-state.ts';
import { createDecisionContext, createTestCalendarData } from '../support/calendar-data.ts';
import { commemoratedHeaders } from '../support/commemorations.ts';
import { computeTestHour, listOfficeRules, saintsOf } from '../support/hour-office.ts';
import { officeHeaders } from '../support/liturgical-day.ts';
import { createTestSide } from '../support/office-view.ts';

// Mercredi 8 juillet 2026 (Pent06-3) et jeudi 9.
const WEEK = [
  ...officeHeaders('Tempora/Pent06-3', 'Feria quarta;;Feria;;1', 'Regula temporis'),
  ...officeHeaders('Tempora/Pent06-4', 'Feria quinta;;Feria;;1'),
];
const DAY_HOURS = OFFICE_HOURS.filter((hour) => hour !== 'vespers' && hour !== 'compline');

describe('de Matines à None : l’office du jour', () => {
  const input = {
    headers: [
      ...WEEK,
      ...officeHeaders('Sancti/07-08', 'S. Ficti;;Duplex;;3;;ex C4', 'Regula sancti'),
      ...officeHeaders('Commune/C4', 'Commune;;Duplex;;3', 'Regula communis'),
    ],
    fixedEntries: saintsOf('Sancti/07-08'),
  };

  it('même office, même côté ; semaine, temps, couleur, commun', () => {
    for (const hour of DAY_HOURS) {
      expect(computeTestHour('2026-07-08', hour, input)).toMatchObject({
        kind: 'day',
        hour,
        side: 2,
        file: 'Sancti/07-08',
        rank: 3,
        origin: 'sanctoral',
        title: 'S. Ficti Duplex',
        officeDate: { year: 2026, month: 7, day: 8 },
        dayOfWeek: 3,
        week: 'Pent06',
        monthWeek: null,
        laudsScheme: 1,
        season: { season: 'per-annum' },
        color: { color: 'white' },
        commune: { type: 'ex', name: 'C4' },
        concurrent: null,
      });
    }
  });

  it('mémoires d’un office empêché : à Laudes ; aucune à une autre heure, ni à des Vêpres qu’il n’a pas', () => {
    const headers = [
      ...input.headers,
      ...commemoratedHeaders('Sancti/07-08cc', 'S. Alii;;Simplex;;1.1', 'Regula'),
    ];
    const fixedEntries = [...input.fixedEntries, { monthDay: '07-08', file: 'Sancti/07-08cc' }];
    const memoriesAt = (hour: (typeof OFFICE_HOURS)[number]) =>
      computeTestHour('2026-07-08', hour, { headers, fixedEntries }).commemorations;
    expect(memoriesAt('lauds')).toMatchObject([
      { file: 'Sancti/07-08cc', origin: 'day', side: 2, key: '8901', ruleLines: { text: 'Regula' } },
    ]);
    for (const hour of OFFICE_HOURS.filter((item) => item !== 'lauds')) expect(memoriesAt(hour)).toEqual([]);
  });

  it('vigile et texte inclus, à Laudes : leur origine est dite', () => {
    // 14 août : une des quatre vigiles que 1960 commémore encore (`or` l. 840-842).
    const office = computeTestHour('2026-08-14', 'lauds', {
      headers: [
        ...officeHeaders('Tempora/Pent11-5', 'Feria;;Feria;;1'),
        ...officeHeaders('Sancti/08-14', 'S. Ficti;;Duplex;;3'),
        {
          domain: 'horas' as const,
          file: 'Sancti/08-14',
          section: 'Commemoratio 2',
          text: '!Commemoratio S. ficti',
        },
        ...commemoratedHeaders('Sancti/08-14cc', 'S. Alii;;Simplex;;1.1', 'Regula'),
        { domain: 'horas' as const, file: 'Sancti/08-14cc', section: 'Oratio Vigilia', text: 'Oratio' },
      ],
      fixedEntries: [
        { monthDay: '08-14', file: 'Sancti/08-14' },
        { monthDay: '08-14', file: 'Sancti/08-14cc' },
      ],
    });
    expect(office.commemorations.map(({ file, origin }) => [file, origin])).toEqual([
      ['Sancti/08-14cc', 'vigil'],
      ['Sancti/08-14cc', 'day'],
      ['Sancti/08-14', 'embedded'],
    ]);
  });

  it('Écriture courante et règles lues : office, commun, « ex », Écriture', () => {
    const { ruleLines, scriptureFile } = computeTestHour('2026-07-08', 'matins', input);
    expect(scriptureFile).toBe('Tempora/Pent06-3');
    expect([ruleLines.office.text, ruleLines.commune?.text]).toEqual(['Regula sancti', 'Regula communis']);
    expect(ruleLines.exCommune).toBe(ruleLines.commune);
    expect(ruleLines.scripture?.text).toBe('Regula temporis');
    expect(ruleLines.commemoration).toBeNull();
    const vide = officeHeaders('Sancti/07-08', 'S. Ficti;;Duplex;;3;;vide C4');
    const other = computeTestHour('2026-07-08', 'matins', { ...input, headers: [...WEEK, ...vide] });
    expect(other.ruleLines.exCommune).toBeNull();
    expect(other.ruleLines.commune).not.toBeNull();
  });

  it('« Tempora none » ôte aussi l’Écriture ; une férie : titre avec la tabulation de DO', () => {
    const headers = [...WEEK, ...officeHeaders('Sancti/07-08', 'S. Ficti;;Duplex;;3', 'Tempora none')];
    const office = computeTestHour('2026-07-08', 'matins', { ...input, headers });
    expect([office.scriptureFile, office.ruleLines.scripture]).toEqual([null, null]);
    const feria = computeTestHour('2026-07-08', 'matins', { headers: WEEK });
    expect(feria.title).toBe(`Feria quarta${String.fromCharCode(9)}Feria`);
  });

  it('Écriture à Matines, même sous une mémoire annoncée', () => {
    const headers = [
      ...officeHeaders('Tempora/Pent06-3', 'Feria quarta;;Feria major;;2.1'),
      ...officeHeaders('Sancti/07-08', 'S. Ficti;;Duplex;;5'),
    ];
    const scriptureAt = (hour: 'matins' | 'terce') =>
      computeTestHour('2026-07-08', hour, { ...input, headers }).scriptureFile;
    expect([scriptureAt('matins'), scriptureAt('terce')]).toEqual(['Tempora/Pent06-3', null]);
  });

  it('aucune étape de la concurrence ; l’office de Laudes est celui du calendrier', () => {
    const office = computeTestHour('2026-07-08', 'lauds', input);
    expect(listOfficeRules(office)).toEqual(['occurrence.saint-above-temporal', 'color.saints-not-martyrs']);
  });
});

describe('mémoire « à Laudes seulement »', () => {
  // Vendredi 6 mars 2026 (Quad2-5) : férie de Carême, saint de IIIe classe commémoré.
  const input = {
    headers: [
      ...officeHeaders('Tempora/Quad2-5', 'Feria sexta;;Feria major;;4.9'),
      ...officeHeaders('Tempora/Quad2-6', 'Sabbato;;Feria major;;4.9'),
      ...officeHeaders('Sancti/03-06', 'S. Ficti Doctoris;;Duplex;;3', 'Regula sancti'),
    ],
    fixedEntries: saintsOf('Sancti/03-06'),
  };

  it('retenue à Laudes ; à une autre heure, son texte reste chez DO, sans office commémoré', () => {
    const lauds = computeTestHour('2026-03-06', 'lauds', input);
    expect(lauds.commemorated).toEqual({ file: 'Sancti/03-06', side: 2 });
    expect(lauds.ruleLines.commemoration?.text).toBe('Regula sancti');
    for (const hour of DAY_HOURS.filter((item) => item !== 'lauds')) {
      const office = computeTestHour('2026-03-06', hour, input);
      expect([office.commemorated, office.commemorationTitle]).toEqual([
        null,
        'Commemoratio  ad Laudes tantum: S. Ficti Doctoris',
      ]);
      expect(office.ruleLines.commemoration).toBeNull();
    }
  });

  it('schéma de Laudes de pénitence, à toute heure', () => {
    for (const hour of OFFICE_HOURS) expect(computeTestHour('2026-03-06', hour, input).laudsScheme).toBe(2);
  });
});

describe('Vêpres et Complies', () => {
  const input = {
    headers: [
      ...WEEK,
      ...officeHeaders('Sancti/07-08', 'S. Ficti;;Duplex;;3'),
      ...officeHeaders('Sancti/07-09', 'S. Majoris;;Duplex I classis;;6;;ex C4', 'Regula majoris'),
      ...officeHeaders('Commune/C4', 'Commune;;Duplex;;3', 'Regula communis'),
    ],
    fixedEntries: saintsOf('Sancti/07-08', 'Sancti/07-09'),
  };

  it('premières Vêpres : jour de l’office, côté 1, règles du lendemain, date et férie civiles', () => {
    const office = computeTestHour('2026-07-08', 'vespers', input);
    expect(office).toMatchObject({
      file: 'Sancti/07-09',
      side: 1,
      rank: 6,
      date: { year: 2026, month: 7, day: 8 },
      officeDate: { year: 2026, month: 7, day: 9 },
      dayOfWeek: 3,
      title: 'S. Majoris Duplex I classis',
      commemorated: null,
      concurrent: null,
    });
    expect(office.ruleLines.office.text).toBe('Regula majoris');
  });

  it('explication : lendemain, jour, puis la règle qui choisit, avec les deux offices', () => {
    const office = computeTestHour('2026-07-08', 'vespers', input);
    const rules = listOfficeRules(office).filter((rule) => rule.startsWith('concurrence.'));
    expect(rules).toEqual(['concurrence.next-day', 'concurrence.same-day', 'concurrence.first-class-next']);
    expect(listOfficeRules(office)[0]).toBe('concurrence.next-day');
    const step = office.explanation.steps.find((item) => item.ruleId === 'concurrence.first-class-next');
    expect(step?.parameters).toEqual({ sameDay: 'Sancti/07-08', next: 'Sancti/07-09' });
  });

  it('Complies : le même office, sans le texte de la mémoire', () => {
    const files = [
      ...input.headers.filter(({ file }) => !file.startsWith('Sancti/')),
      ...officeHeaders('Sancti/07-08', 'S. Ficti;;Duplex I classis;;6'),
      ...commemoratedHeaders('Sancti/07-09', 'S. Majoris;;Duplex I classis;;6', undefined, 'Ant 1'),
    ];
    const vespers = computeTestHour('2026-07-08', 'vespers', { ...input, headers: files });
    const compline = computeTestHour('2026-07-08', 'compline', { ...input, headers: files });
    expect(vespers).toMatchObject({
      file: 'Sancti/07-08',
      side: 3,
      commemorationTitle: 'Commemoratio: S. Majoris',
      commemorated: { file: 'Sancti/07-09', side: 3 },
      concurrent: { file: 'Sancti/07-09', side: 1, rank: 6, isCommemoratedAtVespers: true },
      commemorations: [{ file: 'Sancti/07-09', origin: 'concurrent', side: 1, key: '1000' }],
    });
    expect(compline).toMatchObject({
      file: 'Sancti/07-08',
      side: 3,
      commemorationTitle: '',
      commemorated: vespers.commemorated,
      concurrent: vespers.concurrent,
      commemorations: [],
    });
  });

  /** Un jour de IIe classe, puis une fête de Ire classe. */
  const secondClassDay = (rank: string) => ({
    ...input,
    headers: [
      ...input.headers.filter((header) => header.file !== 'Sancti/07-08'),
      ...commemoratedHeaders('Sancti/07-08', rank, 'Regula sancti', 'Ant 3'),
    ],
  });

  it('mémoire du jour sous une fête de Ire classe : côté 3 pour DO comme pour l’autre office', () => {
    // « Dominica » : mémoire privilégiée (CR n. 108a, 111a).
    const office = computeTestHour('2026-07-08', 'vespers', secondClassDay('Dominica ficta;;Duplex;;5'));
    expect(office).toMatchObject({
      file: 'Sancti/07-09',
      commemorated: { file: 'Sancti/07-08', side: 3 },
      concurrent: { file: 'Sancti/07-08', side: 3, rank: 5, isCommemoratedAtVespers: true },
      commemorations: [{ origin: 'concurrent', side: 3, ruleLines: { text: 'Regula sancti' } }],
    });
    expect(office.ruleLines.commemoration?.text).toBe('Regula sancti');
  });

  it('fête de IIe classe sous une fête de Ire classe : annoncée, mais pas dite (l. 670-677 ; CR n. 111a)', () => {
    const office = computeTestHour('2026-07-08', 'vespers', secondClassDay('S. Ficti;;Duplex;;5'));
    expect(office).toMatchObject({
      commemorated: { file: 'Sancti/07-08', side: 3 },
      commemorationTitle: 'Commemoratio: S. Ficti',
      concurrent: { file: 'Sancti/07-08', isCommemoratedAtVespers: false },
      commemorations: [],
    });
  });

  it('la règle de l’office choisi peut ôter cette mémoire : l’autre office reste, non commémoré', () => {
    const headers = [
      ...input.headers.filter((header) => header.section !== 'Rule' && header.file !== 'Sancti/07-08'),
      ...officeHeaders('Sancti/07-08', 'S. Ficti;;Duplex II classis;;5'),
      { domain: 'horas' as const, file: 'Sancti/07-09', section: 'Rule', text: 'Tempora none' },
    ];
    const office = computeTestHour('2026-07-08', 'vespers', { ...input, headers });
    expect(office).toMatchObject({
      commemorated: null,
      commemorationTitle: '',
      concurrent: { file: 'Sancti/07-08', isCommemoratedAtVespers: false },
    });
    expect(listOfficeRules(office)).toContain('precedence.tempora-none');
  });
});

describe('restrictions du soir', () => {
  /** Règles de la concurrence d'un soir, sans les deux séparateurs, avec leurs paramètres. */
  const restrictionsOf = (date: string, input: Parameters<typeof computeTestHour>[2]) =>
    computeTestHour(date, 'vespers', input)
      .explanation.steps.filter(({ ruleId }) => /^concurrence\.(eve-of|vigil|low|all|epiph)/.test(ruleId))
      .map(({ ruleId, parameters }) => [ruleId, parameters.file]);

  it('une vigile finit avant Vêpres, sauf celle du 9 août', () => {
    const vigil = (file: string, week: string) => ({
      headers: [
        ...officeHeaders(file, 'In Vigilia ficta;;Simplex;;5'),
        ...officeHeaders(`Tempora/${week}`, 'Feria;;Feria;;1'),
      ],
      fixedEntries: saintsOf(file),
    });
    // 2023-08-14 et 2023-08-09.
    const assumption = vigil('Sancti/08-14', 'Pent11-1');
    expect(restrictionsOf('2023-08-14', assumption)).toEqual([
      ['concurrence.vigil-ends-before-vespers', 'Sancti/08-14'],
    ]);
    expect(computeTestHour('2023-08-14', 'vespers', assumption).file).toBe('Tempora/Pent11-1');
    expect(computeTestHour('2023-08-14', 'none', assumption).file).toBe('Sancti/08-14');
    const laurence = vigil('Sancti/08-09', 'Pent10-3');
    expect(restrictionsOf('2023-08-09', laurence)).toEqual([]);
    expect(computeTestHour('2023-08-09', 'vespers', laurence).file).toBe('Sancti/08-09');
  });

  it('un rang inférieur à 2 finit avant Vêpres, s’il y a un office du temps, sauf du 7 au 12 janvier', () => {
    const low = {
      headers: [...WEEK, ...officeHeaders('Sancti/07-08', 'S. Ficti;;Simplex;;1.9')],
      fixedEntries: saintsOf('Sancti/07-08'),
    };
    expect(restrictionsOf('2026-07-08', low)).toEqual([
      ['concurrence.low-rank-ends-before-vespers', 'Sancti/07-08'],
    ]);
    const withoutTemporal = { ...low, headers: officeHeaders('Sancti/07-08', 'S. Ficti;;Simplex;;1.9') };
    expect(restrictionsOf('2026-07-08', withoutTemporal)).toEqual([]);
    const january = (day: string, week: string) => ({
      headers: [
        ...officeHeaders(`Sancti/01-${day}`, 'Feria;;Feria;;1.9'),
        ...officeHeaders(`Tempora/${week}`, 'Feria;;Feria;;1'),
      ],
      fixedEntries: saintsOf(`Sancti/01-${day}`),
    });
    // Lundi 12 et mardi 13 janvier 2026.
    expect(restrictionsOf('2026-01-12', january('12', 'Epi1-1'))).toEqual([]);
    expect(restrictionsOf('2026-01-13', january('13', 'Epi1-2'))).toEqual([
      ['concurrence.low-rank-ends-before-vespers', 'Sancti/01-13'],
    ]);
  });

  it('l’office des défunts, hors de novembre : gardé, même un samedi', () => {
    const july = {
      headers: [
        ...officeHeaders('Sancti/07-11', 'Omnium Fidelium Defunctorum;;Duplex;;6'),
        ...officeHeaders('Tempora/Pent06-6', 'Sabbato;;Feria;;1'),
      ],
      fixedEntries: saintsOf('Sancti/07-11'),
    };
    expect(restrictionsOf('2026-07-11', july)).toEqual([]);
  });

  const allSouls = {
    headers: [
      ...officeHeaders('Sancti/11-01', 'Omnium Sanctorum ficta;;Duplex I classis;;6'),
      ...officeHeaders('Sancti/11-02', 'Omnium Fidelium Defunctorum;;Duplex I classis;;6.5'),
      ...officeHeaders('Tempora/Pent23-0', 'Dominica;;Semiduplex;;5'),
      ...officeHeaders('Tempora/Epi4-0', 'Dominica;;Semiduplex;;5'),
      ...officeHeaders('Tempora/Pent21-0', 'Dominica;;Semiduplex;;5'),
      ...['Pent24-6', 'Pent24-1', 'Epi4-1', 'Pent23-6', 'Pent23-1'].flatMap((week) =>
        officeHeaders(`Tempora/${week}`, 'Feria;;Feria;;1'),
      ),
    ],
    fixedEntries: saintsOf('Sancti/11-01', 'Sancti/11-02'),
  };

  it('1er novembre au soir : l’office des défunts n’a pas de premières Vêpres', () => {
    const office = computeTestHour('2022-11-01', 'vespers', allSouls);
    expect(office).toMatchObject({ file: 'Sancti/11-01', side: 3 });
    expect(restrictionsOf('2022-11-01', allSouls)).toEqual([
      ['concurrence.eve-of-all-souls', 'Sancti/11-02'],
    ]);
  });

  it('office ôté par un transfert, ou sans [Rank] : aucune étape, elle nommerait un fichier vide', () => {
    // Samedi 1er novembre 2025 : les défunts sont au lundi 3, le 2 n'a plus de saint (T9, `Sancti/X-X`).
    expect(computeTestHour('2025-11-01', 'vespers', allSouls)).toMatchObject({
      file: 'Sancti/11-01',
      side: 3,
      concurrent: { file: 'Tempora/Pent21-0' },
    });
    expect(restrictionsOf('2025-11-01', allSouls)).toEqual([]);
    // Dimanche 2 novembre 2025, au soir : même fichier, vu du jour.
    expect(restrictionsOf('2025-11-02', allSouls)).toEqual([]);
    // Mercredi : un saint sans [Rank], comme `Commune/Propaganda` à l'office.
    expect(restrictionsOf('2026-07-08', { headers: WEEK, fixedEntries: saintsOf('Sancti/07-08') })).toEqual(
      [],
    );
  });

  it('sans étape notée, l’effet reste celui de DO : rang 1 la veille du 2 novembre, sanctoral vide le soir même', () => {
    const data = createTestCalendarData({ headers: allSouls.headers });
    const removed = { ...EMPTY_SIDE, file: 'Sancti/X-X' };
    const temporal = createTestSide('Tempora/Pent21-0', 'Dominica;;Semiduplex;;5');
    const restrict = (date: string, moment: OfficeMoment) => {
      const decisions = createDecisionContext();
      const candidates = computeCalendarCandidates(parseCivilDate(date), 'horas', data, decisions, {
        moment,
      });
      const input = createOccurrenceInput(candidates, data, decisions);
      const state = { temporal, sanctoral: removed, commemorations: ['Sancti/11-02cc'] };
      const { sanctoral, commemorations } = restrictEveningSanctoral(state, input);
      const steps = listRecordedSteps(decisions.recorder).filter(({ ruleId }) => /^concurrence/.test(ruleId));
      return [sanctoral.file, sanctoral.value, commemorations, steps];
    };
    const civilDate = parseCivilDate('2025-11-01');
    const memories = ['Sancti/11-02cc'];
    expect(restrict('2025-11-02', { kind: 'eve', civilDate })).toEqual(['Sancti/X-X', 1, memories, []]);
    expect(restrict('2025-11-02', { kind: 'second-vespers' })).toEqual([null, 0, memories, []]);
  });

  it('2 novembre un samedi : le dimanche ; un autre jour, l’office des défunts jusqu’à Complies', () => {
    expect(restrictionsOf('2024-11-02', allSouls)).toEqual([
      ['concurrence.all-souls-on-saturday', 'Sancti/11-02'],
    ]);
    expect(computeTestHour('2024-11-02', 'compline', allSouls)).toMatchObject({
      file: 'Tempora/Epi4-0',
      side: 1,
    });
    expect(computeTestHour('2024-11-02', 'none', allSouls).file).toBe('Sancti/11-02');
    expect(computeTestHour('2022-11-02', 'compline', allSouls)).toMatchObject({
      file: 'Sancti/11-02',
      side: 3,
    });
  });

  it('23 décembre au soir : la vigile de Noël n’a pas de premières Vêpres', () => {
    const vigil = {
      headers: [
        ...officeHeaders('Sancti/12-24', 'In Vigilia ficta;;Duplex I classis;;6.9'),
        ...officeHeaders('Tempora/Adv4-0', 'Dominica IV Adventus;;Semiduplex I classis;;6'),
        ...officeHeaders('Tempora/Adv3-6', 'Sabbato;;Feria major;;4.9'),
      ],
      fixedEntries: saintsOf('Sancti/12-24'),
    };
    // Dimanche 24 décembre 2023.
    expect(computeTestHour('2023-12-23', 'vespers', vigil)).toMatchObject({
      file: 'Tempora/Adv4-0',
      side: 1,
    });
    expect(restrictionsOf('2023-12-23', vigil)).toEqual([
      ['concurrence.eve-of-christmas-vigil', 'Sancti/12-24s'],
    ]);
  });

  it('dimanche dans l’octave de l’Épiphanie : l’Épiphanie à ses secondes Vêpres, sauf le 12 janvier', () => {
    // Aucun soir de 2020-2050 : la Sainte-Famille gagne. Un remplacement du calendrier met ici `Epi1-0a`.
    const octave = {
      headers: [
        ...officeHeaders('Tempora/Epi1-0a', 'Dominica infra Octavam;;Semiduplex;;5.61'),
        ...officeHeaders('Sancti/01-06', 'In Epiphania ficta;;Duplex I classis;;7'),
      ],
      temporalSubstitutions: [['Tempora/Epi1-0', 'Tempora/Epi1-0a']] as const,
    };
    const office = computeTestHour('2026-01-11', 'vespers', octave);
    expect(office).toMatchObject({
      file: 'Tempora/Epi1-0a',
      commemorated: { file: 'Sancti/01-06', side: 3 },
    });
    expect(restrictionsOf('2026-01-11', octave)).toEqual([
      ['concurrence.epiphany-at-second-vespers', 'Sancti/01-06'],
    ]);
    expect(computeTestHour('2026-01-11', 'terce', octave).commemorated).toBeNull();
    // Dimanche 12 janvier 2025.
    expect(computeTestHour('2025-01-12', 'vespers', octave).file).toBe('Tempora/Epi1-0a');
    expect(restrictionsOf('2025-01-12', octave)).toEqual([]);
  });
});

describe('le lendemain, vu de la veille', () => {
  const weekAt = (date: string) => computeNextDayWeek(parseCivilDate(date), 'horas');

  it('nom de la semaine : celui du lendemain, sauf le 31 décembre (« Nat32 », sans fichier)', () => {
    expect(weekAt('2026-12-31')).toBe('Nat32');
    for (const date of ['2026-12-30', '2026-04-04', '2026-01-05', '2026-01-31', '2024-02-29']) {
      const next = computeNextDay(parseCivilDate(date));
      expect(weekAt(date)).toBe(computeLiturgicalWeek(next, 'horas'));
    }
    expect(formatCivilDate(computeNextDay(parseCivilDate('2026-12-31')))).toBe('2027-01-01');
    expect(formatCivilDate(computeNextDay(parseCivilDate('2024-02-28')))).toBe('2024-02-29');
  });

  it('5 janvier au soir : l’Épiphanie est dite dans la semaine « Nat5 »', () => {
    const input = {
      headers: [
        ...officeHeaders('Sancti/01-06', 'In Epiphania ficta;;Duplex I classis;;7'),
        ...officeHeaders('Sancti/01-05', 'Feria;;Feria;;1.8'),
      ],
      fixedEntries: saintsOf('Sancti/01-05', 'Sancti/01-06'),
    };
    const eve = computeTestHour('2026-01-05', 'vespers', input);
    expect(eve).toMatchObject({ file: 'Sancti/01-06', side: 1, week: 'Nat5' });
    expect(computeTestHour('2026-01-06', 'vespers', input)).toMatchObject({ side: 3, week: 'Nat6' });
  });

  it('16 décembre au soir : la férie du 17 garde son rang bas ; le 17, elle est de IIe classe', () => {
    const headers = officeHeaders(
      'Tempora/Adv3-4',
      'Feria V infra Hebdomadam III Adventus;;Feria major;;2.1',
    );
    const data = createTestCalendarData({ headers });
    const next = parseCivilDate('2026-12-17');
    const civilDate = parseCivilDate('2026-12-16');
    const rankAt = (moment?: { kind: 'eve'; civilDate: typeof civilDate }) =>
      computeCalendarCandidates(next, 'horas', data, createDecisionContext(), { moment }).temporal.office
        ?.rank?.rank;
    expect(computeDayOfWeek(next)).toBe(4);
    expect(rankAt({ kind: 'eve', civilDate })).toBe(2.1);
    expect(rankAt()).toBe(4.9);
  });

  it('semaine du mois : celle de la dernière lecture de DO, le samedi soir (322 soirs de 2020-2050)', () => {
    const input = {
      headers: [
        ...officeHeaders('Tempora/Pent12-6', 'Sabbato;;Feria;;1'),
        ...officeHeaders('Tempora/Pent13-0', 'Dominica XIII;;Semiduplex;;5'),
        ...officeHeaders('Commune/C10', 'Sanctæ Mariæ Sabbato;;Simplex;;1.3;;vide C11'),
      ],
    };
    // Samedi 22 août 2026.
    const lauds = computeTestHour('2026-08-22', 'lauds', input);
    const vespers = computeTestHour('2026-08-22', 'vespers', input);
    expect(vespers).toMatchObject({ file: 'Tempora/Pent13-0', side: 1 });
    expect([lauds.monthWeek, vespers.monthWeek]).toEqual(['083-6', '083-6']);
    // Un saint le samedi, un dimanche aussi : l'Écriture du samedi n'est pas relue, le dimanche l'est en dernier.
    const withoutScripture = { headers: input.headers.filter(({ file }) => file !== 'Tempora/Pent12-6') };
    expect(computeTestHour('2026-08-22', 'vespers', withoutScripture).monthWeek).toBe('084-0');
  });

  it('dernier jour accepté : Vêpres et Complies refusées, faute de lendemain', () => {
    const input = {
      headers: officeHeaders('Sancti/12-31', 'S. Ficti;;Duplex;;5'),
      fixedEntries: saintsOf('Sancti/12-31'),
    };
    expect(() => computeTestHour('4099-12-31', 'vespers', input)).toThrow(RangeError);
    expect(() => computeTestHour('4099-12-31', 'compline', input)).toThrow(RangeError);
    expect(computeTestHour('4099-12-31', 'none', input).file).toBe('Sancti/12-31');
  });
});

describe('préséance, avec le jour civil', () => {
  it('28 décembre un dimanche : « no Te Deum » ne vaut pas (l. 1780-1782)', () => {
    const input = {
      headers: officeHeaders('Sancti/12-28', 'Ss. Innocentium;;Duplex;;5.9', 'no Te Deum;\nAlia regula'),
      fixedEntries: saintsOf('Sancti/12-28'),
    };
    const ruleOn = (date: string) => computeTestHour(date, 'matins', input).ruleLines.office.text;
    expect(ruleOn('2025-12-28')).toBe(';\nAlia regula');
    expect(ruleOn('2026-12-28')).toBe('no Te Deum;\nAlia regula');
  });

  it('samedi de la Vierge : sa règle, son commun, et la férie qu’il remplace pour l’Écriture', () => {
    const input = {
      headers: [
        ...officeHeaders('Tempora/Pent06-6', 'Sabbato;;Feria;;1', 'Regula temporis'),
        ...officeHeaders('Commune/C10', 'Sanctæ Mariæ Sabbato;;Simplex;;1.3;;vide C11', 'Regula sabbati'),
        ...officeHeaders('Commune/C11', 'Commune;;Duplex;;3', 'Regula communis'),
      ],
    };
    const office = computeTestHour('2026-07-11', 'terce', input);
    expect(office).toMatchObject({
      file: 'Commune/C10',
      origin: 'temporal',
      scriptureFile: 'Tempora/Pent06-6',
      laudsScheme: 1,
    });
    expect(office.ruleLines.office.text).toBe('Regula sabbati\nex C10');
    expect(office.ruleLines.exCommune).toBe(office.ruleLines.commune);
    expect(office.ruleLines.scripture?.text).toBe('Regula temporis');
    // La veille au soir, l'office de la Vierge n'a pas de premières Vêpres.
    const friday = { headers: [...input.headers, ...officeHeaders('Tempora/Pent06-5', 'Feria;;Feria;;1')] };
    expect(computeTestHour('2026-07-10', 'vespers', friday).file).toBe('Tempora/Pent06-5');
  });
});

describe('décisions du soir', () => {
  it('celles des deux jours : une décision du samedi est consultée aussi le vendredi soir', () => {
    const input = {
      headers: [
        ...officeHeaders('Tempora/Epi1-0', 'Sanctæ Familiæ;;Duplex;;5', 'Festum Domini'),
        ...officeHeaders('Sancti/01-09', 'Feria;;Feria;;1'),
        ...officeHeaders('Sancti/01-10', 'Feria;;Feria;;1'),
        ...officeHeaders('Commune/C10b', 'Sanctæ Mariæ Sabbato;;Simplex;;1.3;;vide C11'),
        ...officeHeaders('Tempora/Nat10', 'Feria;;Feria;;1'),
      ],
      fixedEntries: saintsOf('Sancti/01-09', 'Sancti/01-10'),
    };
    const decisionsAt = (date: string) =>
      computeTestHour(date, 'vespers', input).explanation.decisions.map((item) => item.decisionId);
    // Samedi 10 janvier 2026, puis la veille au soir : la décision est celle du samedi.
    expect(decisionsAt('2026-01-10')).toContain('saturdayOfOurLadyInChristmastide');
    expect(decisionsAt('2026-01-09')).toContain('saturdayOfOurLadyInChristmastide');
  });
});
