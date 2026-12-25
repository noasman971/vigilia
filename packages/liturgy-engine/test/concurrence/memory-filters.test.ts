// Filtres des mémoires du soir (lot L7 ; docs/office.md, section 3.2, étape 6 ; `hc` l. 1444-1581) : seuils, féries
// privilégiées, offices sans ces Vêpres. Offices fabriqués, sans base : la plupart des branches n'ont aucun soir en
// 2020-2050. Aucun texte liturgique.
import { describe, expect, it } from 'vitest';
import { computeCalendarCandidates } from '../../src/calendar/calendar-candidates.ts';
import { filterEveningMemories, type EveningMemories } from '../../src/concurrence/memory-filters.ts';
import { parseCivilDate } from '../../src/dates/civil-date.ts';
import { listRecordedSteps } from '../../src/explanation/explanation-step.ts';
import { createOccurrenceInput, EMPTY_SIDE } from '../../src/precedence/occurrence-state.ts';
import { createDecisionContext, createTestCalendarData, type TestHeader } from '../support/calendar-data.ts';
import { officeHeaders } from '../support/liturgical-day.ts';
import { createTestSide } from '../support/office-view.ts';

type Given = Partial<Pick<EveningMemories, 'said' | 'rank' | 'title' | 'temporal'>>;

const SAINT = 'Sancti/07-08cc';
const FERIA = 'Tempora/Pent06-3';
const NEXT_SUNDAY = 'Tempora/Pent07-0';

/** Mémoires gardées un soir (IIes Vêpres d'une fête de IIIe classe par défaut), et offices écartés, notés. */
function filter(
  memories: Partial<Pick<EveningMemories, 'dayMemories' | 'nextDayMemories'>>,
  headers: readonly TestHeader[],
  given: Given = {},
) {
  const decisions = createDecisionContext();
  const data = createTestCalendarData({ headers });
  const read = (date: string) => {
    const candidates = computeCalendarCandidates(parseCivilDate(date), 'horas', data, decisions);
    return createOccurrenceInput(candidates, data, decisions);
  };
  const kept = filterEveningMemories({
    said: 'same-day',
    rank: 3,
    title: 'S. Ficti',
    temporal: EMPTY_SIDE,
    dayMemories: [],
    nextDayMemories: [],
    ...memories,
    ...given,
    dayInput: read('2026-07-08'),
    nextInput: read('2026-07-09'),
  });
  const removed = listRecordedSteps(decisions.recorder)
    .filter(({ ruleId }) => ruleId === 'concurrence.day-memory-without-vespers')
    .map(({ parameters }) => parameters.file);
  return { ...kept, removed };
}

/** Vrai si un office du jour, de ce rang, garde sa mémoire. */
function keepsDay(rank: string, given: Given = {}, rule?: string, file = SAINT): boolean {
  const { dayMemories, removed } = filter({ dayMemories: [file] }, officeHeaders(file, rank, rule), given);
  expect(removed).toEqual(dayMemories.length === 0 ? [file] : []);
  return dayMemories.length === 1;
}

/** Vrai si un office du lendemain garde sa mémoire. */
function keepsNext(rank: string, given: Given = {}, rule?: string): boolean {
  const headers = officeHeaders(NEXT_SUNDAY, rank, rule);
  return (
    filter({ nextDayMemories: [NEXT_SUNDAY] }, headers, { said: 'next', ...given }).nextDayMemories.length ===
    1
  );
}

const saint = (rank: number) => `S. Alii;;Duplex;;${rank}`;

describe('mémoires du jour : seuil de l’office dit (l. 1475-1480, 1509-1514)', () => {
  it.each<[string, Given, number]>([
    ['office de IIIe classe', { rank: 3 }, 2],
    ['IIes Vêpres d’un office de IIe classe', { rank: 5 }, 2.1],
    ['Ires Vêpres d’un office de IIe classe', { rank: 5, said: 'next' }, 2.99],
    ['office de Ire classe', { rank: 6 }, 4.2],
    ['dimanche de Ire classe', { rank: 6.9, title: 'Dominica I ficta' }, 2],
    ['férie de Ire classe', { rank: 6, title: 'Feria IV ficta' }, 2],
    ['jour dans une octave', { rank: 5, title: 'Dies III in ficta Octava' }, 2],
  ])('%s', (_case, given, limit) => {
    expect(keepsDay(saint(limit), given)).toBe(true);
    // 1,9 : sous tout seuil, et ni rang d'une férie privilégiée ni d'un dimanche.
    expect(keepsDay(saint(limit === 2 ? 1.9 : limit - 0.05), given)).toBe(false);
  });

  it('férie privilégiée ou dimanche (rangs 1,15, 2,1, 2,99 et 3,9) : gardés sous tout seuil (CR n. 108)', () => {
    for (const rank of [1.15, 2.1, 2.99, 3.9]) expect(keepsDay(saint(rank), { rank: 6 })).toBe(true);
    for (const rank of [1.2, 2.2, 3, 4]) expect(keepsDay(saint(rank), { rank: 6 })).toBe(false);
  });
});

describe('mémoires du jour : offices sans ces Vêpres', () => {
  const feria = (rank: string, given: Given = {}) =>
    keepsDay(rank, { temporal: createTestSide(FERIA, rank), ...given }, undefined, FERIA);

  it('férie mineure empêchée : écartée ; privilégiée : gardée (l. 1484-1487, 1519-1524)', () => {
    expect(feria('Feria ficta;;Feria;;1')).toBe(false);
    expect(feria('Feria ficta;;Feria major;;2.1')).toBe(true);
  });

  it('Rogations et Quatre-Temps de septembre : écartés, même privilégiés (l. 1485, 1522)', () => {
    for (const said of ['same-day', 'next'] as const) {
      expect(feria('Feria II in Rogationibus;;Feria major;;4', { said })).toBe(false);
      expect(feria('Feria IV Quattuor Temporum Septembris;;Feria major;;4', { said })).toBe(false);
      expect(feria('Feria IV Quattuor Temporum Adventus;;Feria major;;4', { said })).toBe(true);
    }
  });

  it('rang 1,15 : gardé sous les Ires Vêpres du lendemain ; aux IIes Vêpres, le titre compte encore', () => {
    expect(feria('Feria II in Rogationibus;;Feria;;1.15', { said: 'next' })).toBe(true);
    expect(feria('Feria II in Rogationibus;;Feria;;1.15')).toBe(false);
    expect(feria('Feria ficta;;Feria;;1.15')).toBe(true);
  });

  it('ces titres n’écartent que le temporal : un saint du même jour reste', () => {
    const temporal = createTestSide(FERIA, 'Feria II in Rogationibus;;Feria major;;4');
    expect(keepsDay(saint(3), { temporal })).toBe(true);
  });

  it('règle « No secunda vespera » : écarté (l. 1499, 1534)', () => {
    expect(keepsDay(saint(3), {}, 'No secunda vespera')).toBe(false);
  });

  it('septième jour dans une octave : écarté sous les Ires Vêpres du lendemain (l. 1501)', () => {
    const seventh = 'De VII die infra Octavam;;Semiduplex;;3';
    expect(keepsDay(seventh, { said: 'next' })).toBe(false);
    expect(keepsDay(seventh)).toBe(true);
  });

  it('office absent de la base : écarté', () => {
    expect(filter({ dayMemories: [SAINT] }, []).dayMemories).toEqual([]);
  });
});

describe('mémoires du lendemain (l. 1470, 1546-1581)', () => {
  const sunday = (rank: number) => `Dominica VII;;Semiduplex;;${rank}`;

  it('un dimanche, sous les Ires Vêpres d’un autre office ; jamais aux IIes Vêpres du jour', () => {
    expect(keepsNext(sunday(5), { rank: 6 })).toBe(true);
    expect(keepsNext(sunday(5), { rank: 6, said: 'same-day' })).toBe(false);
  });

  it('un saint empêché le lendemain : jamais', () => {
    expect(keepsNext(saint(5), { rank: 6 })).toBe(false);
  });

  it.each<[string, Given, number]>([
    ['Ires Vêpres de Ire classe', { rank: 6 }, 4.2],
    ['Ires Vêpres de IIe classe', { rank: 5 }, 2.2],
    ['sous le rang 5', { rank: 4 }, 1.1],
    ['dimanche', { rank: 6, title: 'Dominica ficta' }, 1.1],
  ])('seuil : %s', (_case, given, limit) => {
    expect(keepsNext(sunday(limit), given)).toBe(true);
    expect(keepsNext(sunday(limit - 0.05), given)).toBe(false);
  });

  it('règle « No prima vespera » : écarté ; aucune étape, l’office n’a pas encore commencé', () => {
    expect(keepsNext(sunday(5), { rank: 6 }, 'No prima vespera')).toBe(false);
    const memories = { nextDayMemories: ['Sancti/07-09cc'] };
    expect(filter(memories, officeHeaders('Sancti/07-09cc', saint(3)), { said: 'next' })).toEqual({
      dayMemories: [],
      nextDayMemories: [],
      removed: [],
    });
  });
});
