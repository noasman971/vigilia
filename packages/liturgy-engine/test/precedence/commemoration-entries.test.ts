// Liste des mémoires après l'occurrence et retraits de la préséance (lot P11 ; hc l. 516-548, 655-777,
// 1804-1820, 1993-2018) : paire « Festum Domini », 28 juin un dimanche, Épiphanie à Laudes (01-12t,
// Epi1-0a), seuil du temporal sous un saint, climit1960. Aucun cas en 2020-2050 pour la plupart : ces
// tests sans base les gardent (relecture de P11). Titres et sections de remplissage, aucun texte
// liturgique.
import { describe, expect, it } from 'vitest';
import { computeCalendarCandidates } from '../../src/calendar/calendar-candidates.ts';
import { parseCivilDate } from '../../src/dates/civil-date.ts';
import { computeCommemorationLimit } from '../../src/precedence/commemoration-limit.ts';
import { createOccurrenceInput } from '../../src/precedence/occurrence-state.ts';
import {
  createDecisionContext,
  createTestCalendarData,
  type TestCalendarInput,
} from '../support/calendar-data.ts';
import { commemoratedHeaders, computeTestCommemorations } from '../support/commemorations.ts';
import { listRuleIds, officeHeaders } from '../support/liturgical-day.ts';

const FERIA = officeHeaders('Tempora/Pent06-2', 'Feria;;Feria;;1');
const SECOND_CLASS_SAINT = 'Festum fictum;;Duplex II classis;;5;;vide C4';

function entries(monthDay: string, ...files: string[]) {
  return files.map((file) => ({ monthDay, file }));
}

/** Les deux domaines : liste de la préséance, mémoires dites, règles notées. */
function computeBoth(date: string, input: TestCalendarInput) {
  return (['horas', 'missa'] as const).map((domain) => computeTestCommemorations(date, input, { domain }));
}

describe('retraits de la préséance (hc l. 1804-1820)', () => {
  function lordsFeastInput(winnerRule: string) {
    return {
      headers: [
        ...FERIA,
        ...commemoratedHeaders('Sancti/07-07', SECOND_CLASS_SAINT, winnerRule),
        ...commemoratedHeaders('Sancti/07-07a', 'Commemoratio ficta;;Duplex;;3;;vide C4', 'festum domini'),
      ],
      fixedEntries: entries('07-07', 'Sancti/07-07', 'Sancti/07-07a'),
    };
  }

  it('paire « Festum Domini » (gagnant et mémoire retenue) : toutes les mémoires ôtées', () => {
    for (const day of computeBoth('2026-07-07', lordsFeastInput('Festum Domini'))) {
      expect(day.day.precedence.commemorationsRemovedBy).toBe('precedence.lords-feast-pair');
      expect(day.day.precedence.commemorations).toEqual([]);
      expect(day.day.precedence.retainedCommemoration).toBeNull();
      expect(day.said).toEqual([]);
      const step = day.steps.find((item) => item.ruleId === 'precedence.lords-feast-pair');
      expect(step?.parameters).toEqual({ file: 'Sancti/07-07' });
    }
  });

  it('règle du gagnant lue avec sa casse : « festum domini » ne retire rien', () => {
    for (const day of computeBoth('2026-07-07', lordsFeastInput('festum domini'))) {
      expect(day.day.precedence.commemorationsRemovedBy).toBeNull();
      expect(day.day.precedence.retainedCommemoration).toBe('Sancti/07-07a');
      expect(day.said).toEqual(['Sancti/07-07a']);
    }
  });

  function juneInput(file: string) {
    return {
      headers: [
        ...officeHeaders('Tempora/Pent05-0', 'Dominica V;;Semiduplex;;5'),
        ...commemoratedHeaders(file, SECOND_CLASS_SAINT),
      ],
      fixedEntries: entries('06-28', file),
    };
  }

  it('28 juin un dimanche (2026-06-28) : la mémoire retenue Sancti/06-28 ôte toutes les mémoires', () => {
    for (const day of computeBoth('2026-06-28', juneInput('Sancti/06-28'))) {
      expect(day.day.precedence.winnerFile).toBe('Tempora/Pent05-0');
      expect(day.day.precedence.commemorationsRemovedBy).toBe('precedence.june-28-on-sunday');
      expect(day.said).toEqual([]);
      expect(listRuleIds(day)).toContain('precedence.june-28-on-sunday');
    }
  });

  it('même dimanche, autre fichier retenu : la mémoire reste', () => {
    for (const day of computeBoth('2026-06-28', juneInput('Sancti/06-27b'))) {
      expect(day.day.precedence.commemorationsRemovedBy).toBeNull();
      expect(day.said).toEqual(['Sancti/06-27b']);
    }
  });
});

describe('Épiphanie à Laudes (hc l. 534-537, 771-777)', () => {
  const EPIPHANY = commemoratedHeaders('Sancti/01-06', 'Festum fictum;;Duplex I classis;;6.5');

  it('12 janvier, Sancti/01-12t gagnant : l’Épiphanie en tête, à l’office seulement', () => {
    const input = {
      headers: [
        ...officeHeaders('Tempora/Epi1-1', 'Feria;;Feria;;1'),
        ...commemoratedHeaders('Sancti/01-12t', 'Festum fictum;;Duplex;;3;;vide C4'),
        ...EPIPHANY,
      ],
      fixedEntries: entries('01-12', 'Sancti/01-12t'),
    };
    const [laudes, mass] = computeBoth('2026-01-12', input);
    expect(laudes!.day.precedence.winnerFile).toBe('Sancti/01-12t');
    expect(laudes!.day.precedence.commemorations).toEqual(['Sancti/01-06']);
    expect(laudes!.day.precedence.retainedCommemoration).toBe('Sancti/01-06');
    expect(laudes!.said).toEqual(['Sancti/01-06']);
    const step = laudes!.steps.find((item) => item.ruleId === 'commemorations.epiphany-at-lauds');
    expect(step?.parameters).toEqual({ file: 'Sancti/01-06' });
    expect(mass!.day.precedence.commemorations).toEqual([]);
    expect(listRuleIds(mass!)).not.toContain('commemorations.epiphany-at-lauds');
  });

  it('Epi1-0a gagnant : l’Épiphanie en tête, à l’office seulement', () => {
    const input = {
      headers: [...officeHeaders('Tempora/Epi1-0a', 'Dominica ficta;;Semiduplex;;5'), ...EPIPHANY],
      temporalSubstitutions: [['Tempora/Epi1-0', 'Tempora/Epi1-0a']] as const,
    };
    const [laudes, mass] = computeBoth('2026-01-11', input);
    expect(laudes!.day.precedence.winnerFile).toBe('Tempora/Epi1-0a');
    expect(laudes!.day.precedence.commemorations).toEqual(['Sancti/01-06']);
    expect(laudes!.said).toEqual(['Sancti/01-06']);
    expect(listRuleIds(laudes!)).toContain('commemorations.epiphany-at-lauds');
    expect(mass!.day.precedence.commemorations).toEqual([]);
  });
});

describe('temporal sous un saint (hc l. 538-541)', () => {
  function input(temporalRank: string) {
    return {
      headers: [
        ...commemoratedHeaders('Tempora/Pent06-2', temporalRank),
        ...commemoratedHeaders('Sancti/07-07', 'Festum fictum;;Duplex II classis;;5.1;;vide C4'),
      ],
      fixedEntries: entries('07-07', 'Sancti/07-07'),
    };
  }

  it('saint de rang 5 ou plus : temporal en tête à partir de 2.1', () => {
    const kept = computeTestCommemorations('2026-07-07', input('Feria ficta;;Feria major;;2.1'));
    expect(kept.day.precedence.temporalCommemoration).toBe('Tempora/Pent06-2');
    expect(kept.day.precedence.commemorations).toEqual(['Tempora/Pent06-2']);
    const below = computeTestCommemorations('2026-07-07', input('Feria ficta;;Feria major;;2'));
    expect(below.day.precedence.temporalCommemoration).toBeNull();
    expect(below.day.precedence.commemorations).toEqual([]);
  });
});

describe('climit1960 (hc l. 1993-2018)', () => {
  const HEADERS = [
    ...officeHeaders('Tempora/Pent06-0', 'Dominica VI;;Semiduplex;;5'),
    ...officeHeaders('Tempora/Pent06-2', 'Feria;;Feria;;1'),
    ...officeHeaders('Sancti/07-01', 'Festum fictum;;Duplex;;4.9'),
    ...officeHeaders('Sancti/07-02', 'Festum fictum;;Duplex II classis;;5'),
    ...officeHeaders('Sancti/07-03', 'Festum fictum;;Duplex I classis;;6'),
    ...officeHeaders('Sancti/07-04', 'Festum fictum;;Duplex;;2'),
    ...officeHeaders('Sancti/07-05', 'Commemoratio ficta;;Simplex;;1'),
    ...officeHeaders('Sancti/07-16', 'Festum fictum;;Duplex;;3'),
    ...officeHeaders('Sancti/07-17', 'Festum fictum;;Duplex;;3'),
  ];
  const data = createTestCalendarData({ headers: HEADERS });
  const decisions = createDecisionContext();
  const candidates = computeCalendarCandidates(parseCivilDate('2026-07-07'), 'horas', data, decisions);
  const input = createOccurrenceInput(candidates, data, decisions);

  it('mémoire absente, ou hors du sanctoral : 0, puis 1', () => {
    expect(computeCommemorationLimit(null, 'Tempora/Pent06-2', input)).toBe(0);
    expect(computeCommemorationLimit('Tempora/Pent05-3', 'Tempora/Pent06-2', input)).toBe(1);
  });

  it('16 juillet sous l’office du samedi (C10) : omise ; un autre jour de rang 3 : Laudes seulement', () => {
    expect(computeCommemorationLimit('Sancti/07-16', 'Commune/C10', input)).toBe(0);
    expect(computeCommemorationLimit('Sancti/07-17', 'Commune/C10', input)).toBe(2);
  });

  it('gagnant hors du temporal et du commun C10 : admise', () => {
    expect(computeCommemorationLimit('Sancti/07-05', 'Sancti/07-03', input)).toBe(1);
  });

  it('sous un dimanche : rang 5 admis, 4.9 omis', () => {
    expect(computeCommemorationLimit('Sancti/07-02', 'Tempora/Pent06-0', input)).toBe(1);
    expect(computeCommemorationLimit('Sancti/07-01', 'Tempora/Pent06-0', input)).toBe(0);
  });

  it('sous une férie : rang 6 admis ; rang 2 à Laudes seulement ; rang 1 omis', () => {
    expect(computeCommemorationLimit('Sancti/07-03', 'Tempora/Pent06-2', input)).toBe(1);
    expect(computeCommemorationLimit('Sancti/07-04', 'Tempora/Pent06-2', input)).toBe(2);
    expect(computeCommemorationLimit('Sancti/07-05', 'Tempora/Pent06-2', input)).toBe(0);
  });
});
