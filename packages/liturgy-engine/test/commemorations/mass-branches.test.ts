// Mémoires de la messe, branches sans cas en 2020-2050 ou que la comparaison ne voit pas seule (lot P11 ;
// relecture) : code 22 sous la IIe classe, plafond 3 de setcc, clés de 999 ou moins écartées (getcc),
// Propagation de la foi le dimanche des Missions (option do de missionSundayCollect), texte inclus d'un
// dimanche. Titres et sections de remplissage, aucun texte liturgique.
import { describe, expect, it } from 'vitest';
import type { TestHeader } from '../support/calendar-data.ts';
import { commemoratedHeaders, computeTestCommemorations } from '../support/commemorations.ts';
import { describeDayDecision, officeHeaders } from '../support/liturgical-day.ts';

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
