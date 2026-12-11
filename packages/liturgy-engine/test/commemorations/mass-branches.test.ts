// Mémoires de la messe, branches sans cas en 2020-2050 ou que la comparaison ne voit pas seule (lot P11 ;
// relecture) : code 22 sous la IIe classe, plafond 3 de setcc, clés de 999 ou moins écartées (getcc),
// Propagation de la foi le dimanche des Missions (option do de missionSundayCollect), texte inclus d'un
// dimanche ; texte inclus du gagnant refusé (vigile, « no Vigil1960 », octave ; nocomm1960 dans
// laudes-branches.test.ts) ou gardé (octave de Noël, quatre vigiles de 1960) ; règles « no commemoratio »
// et « omit … commemoratio » ; temporal de rang 2 à 4 admis sous la Ire classe ; férie de rang 1.5
// refusée ; limite d'une férie de rang 4 ; grandes litanies déjà incluses. Titres et sections de
// remplissage, aucun texte liturgique. Ligne T17 du 20 octobre un dimanche (`Sancti/../Commune/Propaganda`,
// code 2) admise sous l'option do, avant le texte inclus de `Tempora/10-DUP` (correction de P11 au lot P13).
import { describe, expect, it } from 'vitest';
import { computeMassCommemorations } from '../../src/commemorations/mass-commemorations.ts';
import { computeDayInDomain } from '../../src/compute-day.ts';
import { parseCivilDate } from '../../src/dates/civil-date.ts';
import { createDecisionContext, createTestCalendarData } from '../support/calendar-data.ts';
import type { TestCalendarInput, TestHeader } from '../support/calendar-data.ts';
import { commemoratedHeaders, computeTestCommemorations } from '../support/commemorations.ts';
import { CLASS_COMMENT, describeDayDecision, officeHeaders } from '../support/liturgical-day.ts';

const FERIA = officeHeaders('Tempora/Pent06-2', 'Feria;;Feria;;1');
const THIRD_CLASS = 'Festum fictum;;Duplex;;3;;vide C4';
const SIMPLE = 'Commemoratio ficta;;Simplex;;1.1;;vide C2';
const MISSA = { domain: 'missa' } as const;

function entries(monthDay: string, ...files: string[]) {
  return files.map((file) => ({ monthDay, file }));
}

function embedded(file: string): TestHeader {
  return { domain: 'missa', file, section: 'Commemoratio Oratio', text: '!Commemoratio ficta\nOratio' };
}

describe('insertion (pr l. 293-333)', () => {
  it('code 22 : texte inclus de la mémoire retenue, sous la IIe classe', () => {
    const input = {
      headers: [
        ...FERIA,
        ...commemoratedHeaders('Sancti/07-07', THIRD_CLASS),
        ...commemoratedHeaders('Sancti/07-07a', SIMPLE),
        embedded('Sancti/07-07a'),
      ],
      fixedEntries: entries('07-07', 'Sancti/07-07', 'Sancti/07-07a'),
    };
    const day = computeTestCommemorations('2026-07-07', input, MISSA);
    expect(day.day.precedence.retainedCommemoration).toBe('Sancti/07-07a');
    expect(day.said).toEqual(['Sancti/07-07a', 'Sancti/07-07a#Commemoratio']);
  });

  it('texte inclus d’un dimanche gagnant : pas dit (pr l. 466)', () => {
    const input = {
      headers: [
        ...officeHeaders('Tempora/Pent06-0', 'Dominica VI;;Semiduplex;;5'),
        embedded('Tempora/Pent06-0'),
      ],
    };
    expect(computeTestCommemorations('2026-07-05', input, MISSA).said).toEqual([]);
  });

  it('dimanche des Missions : Propagation sous l’option do, rien sous sub-unica (réglage courant)', () => {
    const input = {
      headers: [
        ...officeHeaders('Tempora/Pent19-0', 'Dominica XIX;;Semiduplex;;5'),
        embedded('Tempora/10-DUP'),
      ],
    };
    const fidelity = computeTestCommemorations('2025-10-19', input, MISSA);
    expect(fidelity.day.precedence.winnerFile).toBe('Tempora/Pent19-0');
    expect(fidelity.said).toEqual(['pro-fidei-propagatione']);
    const current = computeTestCommemorations('2025-10-19', input, { ...MISSA, policy: 'current' });
    expect(current.said).toEqual([]);
  });

  it('20 octobre un dimanche, option do : Sancti/../Commune/Propaganda (T17, code 2) admise ; rien sous sub-unica', () => {
    const headers: TestHeader[] = [
      ...officeHeaders('Tempora/Pent22-0', 'Dominica XXII;;Semiduplex;;5'),
      { domain: 'missa', file: 'Commune/Propaganda', section: 'Rank', text: 'Pro Fide ficta;;Duplex;;5' },
      { domain: 'missa', file: 'Commune/Propaganda', section: 'Oratio', text: 'Oratio' },
      embedded('Tempora/10-DUP'),
    ];
    const data = createTestCalendarData({ headers, comment: CLASS_COMMENT });
    const compute = (policy: 'divinum-officium' | 'current') => {
      const context = createDecisionContext(policy);
      const day = computeDayInDomain(parseCivilDate('2024-10-20'), 'missa', data, context);
      const said = computeMassCommemorations(day, 1, data, context);
      return {
        list: day.precedence.commemorations,
        said: said.map(({ id, file, origin }) => [id, file, origin]),
      };
    };
    expect(compute('divinum-officium')).toEqual({
      list: ['Sancti/../Commune/Propaganda'],
      said: [['pro-fidei-propagatione', 'Sancti/../Commune/Propaganda', 'commemorated-office']],
    });
    expect(compute('current')).toEqual({ list: [], said: [] });
  });
});

describe('clés et limites (pr l. 379-443)', () => {
  it('IIIe classe, quatre mémoires, option do : les trois premières insérées (plafond de setcc)', () => {
    const files = ['Sancti/07-07a', 'Sancti/07-07b', 'Sancti/07-07c', 'Sancti/07-07d'];
    const input = {
      headers: [
        ...FERIA,
        ...commemoratedHeaders('Sancti/07-07', THIRD_CLASS),
        ...files.flatMap((file) => commemoratedHeaders(file, SIMPLE)),
      ],
      fixedEntries: entries('07-07', 'Sancti/07-07', ...files),
    };
    const day = computeTestCommemorations('2026-07-07', input, MISSA);
    expect(day.said).toEqual(files.slice(0, 3));
    expect(describeDayDecision(day, 'commemorationCountLowerClasses')).toEqual([
      {
        option: 'do',
        outcomes: { do: files.slice(0, 3).join(', '), two: files.slice(0, 2).join(', ') },
        optionsDisagree: true,
      },
    ]);
    expect(computeTestCommemorations('2026-07-07', input).said).toEqual(files);
  });

  it('clé de 999 ou moins (Comkey=7, clé « 700 ») : écartée par getcc', () => {
    const input = {
      headers: [
        ...FERIA,
        ...commemoratedHeaders('Sancti/07-07', THIRD_CLASS),
        ...commemoratedHeaders('Sancti/07-07a', SIMPLE, 'Comkey=7'),
        ...commemoratedHeaders('Sancti/07-07b', SIMPLE),
      ],
      fixedEntries: entries('07-07', 'Sancti/07-07', 'Sancti/07-07a', 'Sancti/07-07b'),
    };
    expect(computeTestCommemorations('2026-07-07', input, MISSA).said).toEqual(['Sancti/07-07b']);
  });
});

describe('texte inclus du gagnant (pr l. 312-323, 466-502)', () => {
  /** Gagnant (saint sur une férie, ou férie seule) avec un texte inclus donné à la messe. */
  function winnerInput(winner: string, rank: string, text: string, rule?: string) {
    const included: TestHeader = { domain: 'missa', file: winner, section: 'Commemoratio Oratio', text };
    if (!winner.startsWith('Sancti/')) return { headers: [...officeHeaders(winner, rank, rule), included] };
    const feria = winner === 'Sancti/08-14' ? 'Tempora/Pent11-5' : 'Tempora/Pent06-2';
    const saint = commemoratedHeaders(winner, rank, rule);
    return {
      headers: [...officeHeaders(feria, 'Feria;;Feria;;1'), ...saint, included],
      fixedEntries: entries(winner.slice(7, 12), winner),
    };
  }
  const said = (date: string, input: TestCalendarInput) => computeTestCommemorations(date, input, MISSA).said;
  const VIGIL = '!Commemoratio Vigiliæ fictæ\nOratio';

  it('vigile incluse : refusée sous « no Vigil1960 »', () => {
    expect(said('2026-07-07', winnerInput('Tempora/Pent06-2', 'Feria;;Feria;;1', VIGIL))).toEqual([
      'Tempora/Pent06-2#Commemoratio',
    ]);
    const refused = winnerInput('Tempora/Pent06-2', 'Feria;;Feria;;1', VIGIL, 'no Vigil1960');
    expect(said('2026-07-07', refused)).toEqual([]);
  });

  it('vigile incluse dans un saint : refusée, sauf les quatre vigiles de 1960 (14 août)', () => {
    expect(said('2026-08-14', winnerInput('Sancti/08-14', THIRD_CLASS, VIGIL))).toEqual([
      'Sancti/08-14#Commemoratio',
    ]);
    expect(said('2026-07-07', winnerInput('Sancti/07-07', THIRD_CLASS, VIGIL))).toEqual([]);
  });

  it('octave dans le texte du gagnant de rang 5 ou plus : rien, même sans titre « ! »', () => {
    const text = '!Commemoratio S. Ficti\nOratio Octavæ';
    expect(said('2026-07-07', winnerInput('Sancti/07-07', THIRD_CLASS, text))).toEqual([
      'Sancti/07-07#Commemoratio',
    ]);
    const second = winnerInput('Sancti/07-07', 'Festum fictum;;Duplex II classis;;5.1;;vide C4', text);
    expect(said('2026-07-07', second)).toEqual([]);
  });

  it('octave de Noël nommée dans un titre : dite (exception « Octav… Nativ… »)', () => {
    const text = '!Commemoratio Octavæ Nativitatis fictæ\nOratio';
    expect(said('2026-07-07', winnerInput('Sancti/07-07', THIRD_CLASS, text))).toEqual([
      'Sancti/07-07#Commemoratio',
    ]);
  });
});

describe('règles du jour à la messe (pr l. 257, 467, 519)', () => {
  function ruleInput(rule?: string) {
    return {
      headers: [
        ...FERIA,
        ...commemoratedHeaders('Sancti/07-07', THIRD_CLASS, rule),
        embedded('Sancti/07-07'),
        ...commemoratedHeaders('Sancti/07-07a', SIMPLE),
      ],
      fixedEntries: entries('07-07', 'Sancti/07-07', 'Sancti/07-07a'),
    };
  }
  const said = (rule?: string) => computeTestCommemorations('2026-07-07', ruleInput(rule), MISSA).said;

  it('sans règle : la mémoire de la liste, puis le texte inclus du gagnant', () => {
    expect(said()).toEqual(['Sancti/07-07a', 'Sancti/07-07#Commemoratio']);
  });

  it('« no commemoratio » : ni le texte inclus du gagnant, ni le fichier de la liste', () => {
    expect(said('no commemoratio')).toEqual([]);
  });

  it('« omit … commemoratio » : aucune mémoire', () => {
    expect(said('omit ad Missam commemoratio')).toEqual([]);
  });
});

describe('admission et refus à la messe (pr l. 299-305, 521)', () => {
  it('gagnant de rang 6 : le temporal de rang 2 à 4 admis, pas un saint de IIIe classe', () => {
    const input = {
      headers: [
        ...commemoratedHeaders('Tempora/Pent06-2', 'Feria ficta;;Feria major;;3.9'),
        ...commemoratedHeaders('Sancti/07-07', 'Festum fictum;;Duplex I classis;;6;;vide C4'),
        ...commemoratedHeaders('Sancti/07-07a', THIRD_CLASS),
      ],
      fixedEntries: entries('07-07', 'Sancti/07-07', 'Sancti/07-07a'),
    };
    const day = computeTestCommemorations('2026-07-07', input, MISSA);
    expect(day.day.precedence.commemorations).toEqual(['Tempora/Pent06-2', 'Sancti/07-07a']);
    expect(day.said).toEqual(['Tempora/Pent06-2']);
  });

  it('férie de rang 1.5 commémorée : refusée à la messe comme à Laudes', () => {
    const input = {
      headers: [
        ...commemoratedHeaders('Tempora/Pent06-2', 'Feria ficta;;Feria;;1.5'),
        ...commemoratedHeaders('Sancti/07-07', THIRD_CLASS),
      ],
      fixedEntries: entries('07-07', 'Sancti/07-07'),
    };
    const mass = computeTestCommemorations('2026-07-07', input, MISSA);
    expect(mass.day.precedence.commemorations).toEqual(['Tempora/Pent06-2']);
    expect(mass.said).toEqual([]);
    expect(computeTestCommemorations('2026-07-07', input).said).toEqual([]);
  });

  it('férie de rang 4 gagnante : une seule mémoire, la première insérée (option do)', () => {
    const input = {
      headers: [
        ...officeHeaders('Tempora/Pent06-2', 'Feria ficta;;Feria major;;4'),
        ...commemoratedHeaders('Sancti/07-07', THIRD_CLASS),
        ...commemoratedHeaders('Sancti/07-07a', SIMPLE),
      ],
      fixedEntries: entries('07-07', 'Sancti/07-07', 'Sancti/07-07a'),
    };
    expect(computeTestCommemorations('2026-07-07', input, MISSA).said).toEqual(['Sancti/07-07']);
  });
});

describe('grandes litanies déjà dites (rogationsGreaterLitanies, option privileged)', () => {
  it('S. Marc de IIIe classe gagnant : la mémoire incluse reste à sa place, rien n’est ajouté', () => {
    const input = {
      headers: [
        ...officeHeaders('Tempora/Pasc2-6', 'Feria;;Feria;;1'),
        ...commemoratedHeaders('Sancti/04-25', THIRD_CLASS),
        embedded('Sancti/04-25'),
        ...commemoratedHeaders('Sancti/04-25a', SIMPLE),
      ],
      fixedEntries: entries('04-25', 'Sancti/04-25', 'Sancti/04-25a'),
    };
    for (const policy of ['divinum-officium', 'current'] as const) {
      const day = computeTestCommemorations('2026-04-25', input, { ...MISSA, policy });
      expect(day.said, policy).toEqual(['Sancti/04-25a', 'litaniae-majores']);
    }
  });
});
