// Effets d'`officestring` (lot P09 ; SS l. 860-917) : féries de l'Avent à 4.9 après le 16 décembre,
// semaine et mois au titre d'août à novembre, sections de `Tempora/<semaine du mois>` versées.
import { describe, expect, it } from 'vitest';
import type { CalendarData, TextDomain } from '@vigilia/content-schema';
import {
  computeOfficeMonthWeek,
  createHeaderConditionContext,
  describeMonthWeekTitle,
  listAppliedDecisions,
  parseCivilDate,
  readOfficeHeaders,
  readOfficeString,
  type OfficeStringInput,
} from '../../src/index.ts';
import { createDecisionContext, createTestCalendarData, rankHeaders } from '../support/calendar-data.ts';

const COMMENT = { Hebdomadae: 'I.\nII.\nIII.\nIV.\nV.', Menses: 'Augusti\nSeptembris\nOctobris\nNovembris' };

function inputOf(data: CalendarData, date: string, domain: TextDomain = 'horas'): OfficeStringInput {
  const civil = parseCivilDate(date);
  return {
    data,
    domain,
    date: civil,
    conditions: createHeaderConditionContext(civil, domain),
    decisions: createDecisionContext(),
  };
}

describe('readOfficeHeaders (setupstring)', () => {
  const data = createTestCalendarData({
    headers: [
      ...rankHeaders('Sancti/05-05', 'Titulus;;Duplex;;3;;ex C4a'),
      { domain: 'horas', file: 'Sancti/05-05', section: 'Rule', text: 'ex C4a;\n9 lectiones' },
      ...rankHeaders('Commune/Propaganda', 'Titulus;;Feria;;1', ['missa']),
    ],
  });

  it('rang analysé, règle en lignes, domaine de lecture', () => {
    const headers = readOfficeHeaders(data, 'horas', 'Sancti/05-05', {});
    expect(headers).toMatchObject({ file: 'Sancti/05-05', readingDomain: 'horas', monthWeek: null });
    expect(headers?.rank?.rank).toBe(3);
    expect(headers?.rule.lines).toEqual(['ex C4a;', '9 lectiones']);
    expect(readOfficeHeaders(data, 'missa', 'Sancti/05-05', {})?.rule.lines).toEqual([]);
  });

  it('« dossier/../ » ôté ; fichier absent : null', () => {
    expect(readOfficeHeaders(data, 'missa', 'Sancti/../Commune/Propaganda', {})?.file).toBe(
      'Commune/Propaganda',
    );
    expect(readOfficeHeaders(data, 'horas', 'Sancti/../Commune/Propaganda', {})).toBeNull();
  });
});

describe('féries de l’Avent (SS l. 877-879 ; CR n. 24a)', () => {
  const data = createTestCalendarData({
    headers: [
      ...rankHeaders('Tempora/Adv3-4', 'Feria V infra Hebd III Adv;;Feria major;;2.1'),
      ...rankHeaders('Tempora/Adv3-3', 'Feria IV infra Hebd III Adv;;Feria major;;2.1'),
      ...rankHeaders('Tempora/Adv2-4', 'Feria V infra Hebd II Adv;;Feria major;;2.1'),
    ],
  });

  it('du 17 décembre : rang 4.9', () => {
    const office = readOfficeString('Tempora/Adv3-4', inputOf(data, '2026-12-17'));
    expect(office?.rank?.line).toBe('Feria V infra Hebd III Adv;;Feria major;;4.9');
    expect(office?.isAdventFeriaRaised).toBe(true);
  });

  it('jusqu’au 16 décembre, ou hors des IIIe et IVe semaines : inchangé', () => {
    expect(readOfficeString('Tempora/Adv3-3', inputOf(data, '2026-12-16'))?.rank?.rank).toBe(2.1);
    expect(readOfficeString('Tempora/Adv2-4', inputOf(data, '2026-12-17'))?.isAdventFeriaRaised).toBe(false);
  });
});

describe('semaine du mois (SS l. 885-915)', () => {
  const data = createTestCalendarData({
    comment: COMMENT,
    headers: [
      ...rankHeaders('Tempora/Pent17-3', 'Feria IV;;Feria;;1;;'),
      ...rankHeaders('Tempora/093-3', 'Feria IV Quattuor Temporum;;Feria major;;2.1'),
      { domain: 'horas', file: 'Tempora/093-3', section: 'Rule', text: 'Lectio Prophetiae' },
      ...rankHeaders('Tempora/Pent15-2', 'Feria III;;Feria;;1;;'),
      ...rankHeaders('Tempora/Pent03-2', 'Feria III;;Feria;;1;;'),
    ],
  });

  it('semaine partagée avec le titre de la messe (lot P13)', () => {
    expect(computeOfficeMonthWeek(parseCivilDate('2026-09-23'))).toBe('093-3');
    expect(computeOfficeMonthWeek(parseCivilDate('2026-07-07'))).toBeNull();
    expect(describeMonthWeekTitle(data, '093-3')).toBe(' III. Septembris');
  });

  it('Quatre-Temps de septembre : sections de 093-3 versées, septemberEmberDays consultée', () => {
    const input = inputOf(data, '2026-09-23');
    const office = readOfficeString('Tempora/Pent17-3', input);
    expect(office?.rank?.line).toBe('Feria IV Quattuor Temporum;;Feria major;;2.1');
    expect(office?.rule.lines).toEqual(['Lectio Prophetiae']);
    expect(office?.monthWeek).toBe('093-3');
    expect(office?.monthWeekDecision?.decisionId).toBe('septemberEmberDays');
    expect(listAppliedDecisions(input.decisions.recorder)).toHaveLength(1);
  });

  it('autre semaine : titre suivi de la semaine et du mois, sans décision', () => {
    const office = readOfficeString('Tempora/Pent15-2', inputOf(data, '2026-09-08'));
    expect(office?.rank?.line).toBe('Feria III I. Septembris;;Feria;;1');
    expect(office).toMatchObject({ monthWeek: '091-2', monthWeekDecision: null });
  });

  it('Pent01 à Pent05 et jours avant août : inchangés', () => {
    expect(readOfficeString('Tempora/Pent03-2', inputOf(data, '2026-09-08'))?.monthWeek).toBeNull();
    expect(readOfficeString('Tempora/Pent15-2', inputOf(data, '2026-07-07'))?.rank?.line).toBe(
      'Feria III;;Feria;;1;;',
    );
  });
});
