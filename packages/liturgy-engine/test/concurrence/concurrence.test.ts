// Concurrence (lot L6 ; docs/office.md, section 3.2 ; `hc` l. 919-1440) : chaque branche, l'ordre des branches, et
// celles qu'aucun soir de 2020-2050 n'atteint. Offices fabriqués, sans base ; les vrais soirs sont dans
// liturgy-cli/test-content/hour-office.test.ts et dans la comparaison avec DO.
import { describe, expect, it } from 'vitest';
import type { ConcurrenceResult, ConcurrenceRuleId } from '../../src/concurrence/comparison.ts';
import { resolveConcurrence } from '../../src/concurrence/concurrence.ts';
import { computeDayOfWeek, parseCivilDate } from '../../src/dates/civil-date.ts';
import { listRecordedSteps } from '../../src/explanation/explanation-step.ts';
import { EMPTY_SIDE } from '../../src/precedence/occurrence-state.ts';
import { createDecisionContext, rankHeaders, type TestHeader } from '../support/calendar-data.ts';
import { createTestView, type TestOffice } from '../support/office-view.ts';

// 2026-07-08 est un mercredi, 2026-07-11 un samedi, 2026-07-12 un dimanche.
const WEDNESDAY = ['2026-07-08', '2026-07-09'] as const;
const SATURDAY = ['2026-07-11', '2026-07-12'] as const;
const SUNDAY = ['2026-07-12', '2026-07-13'] as const;

type Office = Omit<TestOffice, 'date'>;

const feast = (rank: number, rule = '', file = 'Sancti/07-08'): Office => ({
  file,
  rank: `Festum fictum;;Duplex;;${rank}`,
  rule,
});
const nextFeast = (rank: number, rule = ''): Office => feast(rank, rule, 'Sancti/07-09');
const feria = (rank: number, file = 'Tempora/Pent06-3'): Office => ({ file, rank: `Feria;;Feria;;${rank}` });
const sunday = (rank: number): Office => ({
  file: 'Tempora/Pent07-0',
  rank: `Dominica VII;;Semiduplex;;${rank}`,
});
const LORDS_FEAST = 'Festum Domini';

function resolve(
  [day, nextDay]: readonly [string, string],
  sameDay: Office,
  next: Office,
  headers: readonly TestHeader[] = [],
): ConcurrenceResult {
  const decisions = createDecisionContext();
  const civilDate = parseCivilDate(day);
  const result = resolveConcurrence({
    next: createTestView({ date: nextDay, ...next }, { kind: 'eve', civilDate }, decisions, headers),
    sameDay: createTestView({ date: day, ...sameDay }, { kind: 'second-vespers' }, decisions, headers),
    dayOfWeek: computeDayOfWeek(civilDate),
  });
  const chosen = listRecordedSteps(decisions.recorder).filter(({ ruleId }) => ruleId === result.ruleId);
  expect(chosen).toMatchObject([{ parameters: { sameDay: sameDay.file, next: next.file } }]);
  return result;
}

describe('le lendemain n’a pas d’Ires Vêpres (l. 1042-1083)', () => {
  const NO_FIRST_VESPERS: ConcurrenceRuleId = 'concurrence.no-first-vespers';
  it.each<[string, readonly [string, string], Office, Office]>([
    ['règle « No prima vespera »', WEDNESDAY, feast(3), nextFeast(6, 'No prima vespera')],
    ['fête de IIe classe', WEDNESDAY, feast(3), nextFeast(5.9)],
    ['fête du Seigneur de IIe classe, hors du samedi', WEDNESDAY, feast(3), nextFeast(5, LORDS_FEAST)],
    ['dimanche sous le rang 5', SATURDAY, feast(3), sunday(4.9)],
    ['férie, même de Ire classe', WEDNESDAY, feast(3), feria(6.9)],
    ['vigile', WEDNESDAY, feast(3), { file: 'Sancti/07-09', rank: 'In Vigilia ficta;;Duplex I classis;;6' }],
    [
      'jour d’octave après un jour d’octave, même côté',
      WEDNESDAY,
      { file: 'Tempora/Pasc0-3', rank: 'Die IV infra octavam Paschæ;;Duplex;;7' },
      { file: 'Tempora/Pasc0-4', rank: 'Die V infra octavam Paschæ;;Duplex;;7' },
    ],
    [
      '1er janvier en semaine, lendemain sans Ires Vêpres : la règle ordinaire',
      ['2026-01-01', '2026-01-02'],
      feast(6, '', 'Sancti/01-01'),
      feria(1.2, 'Tempora/Nat02'),
    ],
    [
      'office de la Vierge après un office de la Vierge',
      WEDNESDAY,
      { file: 'Sancti/07-08', rank: 'Festum fictum;;Duplex;;3;;ex C11' },
      { file: 'Commune/C10', rank: 'Titulus;;Duplex;;6;;ex C10' },
    ],
    [
      'Pâques',
      ['2026-04-04', '2026-04-05'],
      feria(7, 'Tempora/Quad6-6r'),
      { file: 'Tempora/Pasc0-0', rank: 'Dominica Resurrectionis;;Duplex I classis;;7' },
    ],
    [
      'jour d’octave sous le rang 6',
      SATURDAY,
      feast(3),
      { file: 'Sancti/07-12', rank: 'Die ficta Octavæ in octava;;Duplex;;5', rule: LORDS_FEAST },
    ],
  ])('%s', (_name, dates, sameDay, next) => {
    const result = resolve(dates, sameDay, next);
    expect(result).toMatchObject({ ruleId: NO_FIRST_VESPERS, said: 'same-day', commemorated: null });
    expect(result.nextDayMemories).toEqual([]);
  });

  it.each<[string, readonly [string, string], Office, Office]>([
    ['fête de Ire classe', WEDNESDAY, feast(3), nextFeast(6)],
    ['dimanche de IIe classe', SATURDAY, feast(3), sunday(5)],
    ['fête du Seigneur de IIe classe, à la place du dimanche', SATURDAY, feast(3), nextFeast(5, LORDS_FEAST)],
    [
      'jour d’octave qui suit un jour du sanctoral',
      WEDNESDAY,
      { file: 'Sancti/07-08', rank: 'Die ficta infra octavam;;Duplex;;6' },
      { file: 'Tempora/Pasc0-4', rank: 'Die V infra octavam Paschæ;;Duplex;;7' },
    ],
  ])('il en a : %s', (_name, dates, sameDay, next) => {
    expect(resolve(dates, sameDay, next).ruleId).not.toBe(NO_FIRST_VESPERS);
  });

  it('le texte de la mémoire ne reste que pour un temps privilégié, ou une mémoire de rang 2.1 (l. 1121-1124)', () => {
    const titleOf = (memoryTitle: string, rank: number | null) =>
      resolve(
        WEDNESDAY,
        { ...feast(3), memoryTitle, retained: rank === null ? null : { file: 'Sancti/07-08cc', rank } },
        nextFeast(3),
      ).memoryTitle;
    expect(titleOf('Commemoratio: Feria II Adventus', 1)).toBe('Commemoratio: Feria II Adventus');
    expect(titleOf('Commemoratio: S. Ficti', 2.1)).toBe('Commemoratio: S. Ficti');
    expect(titleOf('Commemoratio: S. Ficti', 2)).toBe('');
    expect(titleOf('Commemoratio: S. Ficti', null)).toBe('');
    expect(titleOf('Commemoratio ad Laudes tantum: S. Ficti', 3)).toBe('');
    expect(titleOf('Commemoratio: Feria II in Rogationibus', 3)).toBe('');
  });
});

describe('1er janvier : le jour l’emporte, même devant un office qui a des Ires Vêpres (l. 1072)', () => {
  const NEW_YEAR_EVENING = ['2022-01-01', '2022-01-02'] as const;
  const newYear = feast(6, '', 'Sancti/01-01');
  const holyName: Office = { ...sunday(5), file: 'Tempora/Nat2-0' };

  it.each<[string, Office]>([
    ['un dimanche', holyName],
    ['une fête de Ire classe', feast(6.9, '', 'Sancti/01-02')],
  ])('%s : règle à part, sans mémoire de lui', (_name, next) => {
    const result = resolve(NEW_YEAR_EVENING, newYear, next);
    expect(result).toMatchObject({
      ruleId: 'concurrence.new-year-day-kept',
      said: 'same-day',
      commemorated: null,
      nextDayMemories: [],
    });
  });

  it('le texte de la mémoire suit la même règle que sans Ires Vêpres (l. 1121-1124)', () => {
    const titleOf = (memoryTitle: string) =>
      resolve(NEW_YEAR_EVENING, { ...newYear, memoryTitle }, holyName).memoryTitle;
    expect(titleOf('Commemoratio: Dominica ficta')).toBe('Commemoratio: Dominica ficta');
    expect(titleOf('Commemoratio: S. Ficti')).toBe('');
  });
});

describe('samedi, avant un dimanche : le temporal du jour disparaît (l. 1014-1041)', () => {
  const MEMORY = 'Sancti/07-11cc';
  const HEADERS = rankHeaders(MEMORY, 'Commemoratio ficta;;Simplex;;2.99');

  it('férie : le dimanche l’emporte, quel que soit son rang', () => {
    const result = resolve(SATURDAY, feria(7, 'Tempora/Pent06-6'), sunday(5));
    expect(result).toMatchObject({ ruleId: 'concurrence.temporal-next-day', said: 'next' });
  });

  it('saint : il garde son office, la mémoire du temps tombe, la suivante est retenue avec son rang', () => {
    const memories = ['Tempora/Pent06-6', MEMORY];
    const saint = { ...feast(3), memories, retained: { file: 'Tempora/Pent06-6', rank: 5 } };
    const result = resolve(SATURDAY, saint, sunday(5), HEADERS);
    // Rang 2.99 : mémoire privilégiée, gardée sous « rien du jour » (l. 1297).
    expect(result).toMatchObject({
      ruleId: 'concurrence.sunday-or-lords-feast-next',
      retained: { file: MEMORY, rank: 2.99 },
      dayMemories: [MEMORY],
    });
  });

  it('une seule mémoire, du temps : plus rien', () => {
    const file = 'Tempora/Pent06-6';
    const saint = { ...feast(3), memories: [file], retained: { file, rank: 2.1 } };
    expect(resolve(SATURDAY, saint, sunday(5))).toMatchObject({ retained: null, dayMemories: [] });
    // En semaine, elle reste.
    expect(resolve(WEDNESDAY, saint, nextFeast(6)).retained).toEqual({ file, rank: 2.1 });
  });

  it('jour dans l’octave de Noël, au sanctoral : ôté comme une férie', () => {
    const day: Office = { file: 'Sancti/12-30', rank: 'Diei infra octavam Nativitatis;;Duplex;;5' };
    const result = resolve(SATURDAY, day, sunday(5));
    expect(result.ruleId).toBe('concurrence.same-day-too-low');
    expect(resolve(SATURDAY, feast(5), sunday(5)).ruleId).toBe('concurrence.same-day-with-memory');
  });

  it('« De Dominica » et Pâques n’ôtent rien', () => {
    const memories = ['Tempora/Pent06-6'];
    const saint = { ...feast(3), memories, retained: { file: memories[0]!, rank: 2.1 } };
    const next = { ...nextFeast(6), temporal: { file: 'Tempora/X', rank: 'De Dominica;;Feria;;1' } };
    expect(resolve(SATURDAY, saint, next).dayMemories).toEqual(memories);
    const easter = {
      ...nextFeast(6),
      temporal: { file: 'Tempora/Pasc0-0', rank: 'Dominica Resurrectionis;;D;;7' },
    };
    expect(resolve(SATURDAY, saint, easter).dayMemories).toEqual(memories);
    const trinity = {
      ...nextFeast(6),
      temporal: { file: 'Tempora/Pent01-0', rank: 'Festum Ss. Trinitatis;;D;;7' },
    };
    expect(resolve(SATURDAY, saint, trinity).dayMemories).toEqual([]);
  });
});

describe('deux offices du temps (l. 1140-1176)', () => {
  // Rogations, puis Ascension : deux jours du temporal hors du samedi.
  const ascension = (rank: number, rule = ''): Office => ({
    file: 'Tempora/Pasc5-4',
    rank: `In Ascensione ficta;;Duplex I classis;;${rank}`,
    rule,
  });

  it('le lendemain, à rang égal ou supérieur', () => {
    const result = resolve(WEDNESDAY, feria(6), ascension(6));
    expect(result).toMatchObject({ ruleId: 'concurrence.temporal-next-day', said: 'next', retained: null });
  });

  it('aucun soir de 1960 : le jour, s’il est plus fort ; sauf « No secunda vespera »', () => {
    expect(resolve(WEDNESDAY, feria(6.5), ascension(6))).toMatchObject({
      ruleId: 'concurrence.temporal-same-day',
      said: 'same-day',
      commemorated: null,
    });
    const day = { ...feria(6.5), rule: 'No secunda vespera' };
    expect(resolve(WEDNESDAY, day, ascension(6)).ruleId).toBe('concurrence.temporal-next-day');
  });

  it('la mémoire du jour reste sous un lendemain de IIe classe, au-dessus du rang 2', () => {
    const memories = ['Sancti/07-11cc'];
    const keep = (rank: number, next: Office) =>
      resolve(
        SATURDAY,
        { ...feria(1, 'Tempora/Pent06-6'), memories, retained: { file: memories[0]!, rank } },
        next,
      ).dayMemories;
    expect(keep(3, sunday(5))).toEqual(memories);
    expect(keep(2, sunday(5))).toEqual([]);
    expect(keep(3, sunday(6))).toEqual([]);
    expect(keep(3, sunday(6.5))).toEqual([]);
    expect(keep(3, sunday(6.9))).toEqual(memories);
    expect(keep(3, sunday(7))).toEqual([]);
    expect(keep(3, { ...sunday(5), rule: 'no commemoratio' })).toEqual([]);
  });

  it('le texte de la mémoire est celui du lendemain', () => {
    const next = { ...ascension(6), memoryTitle: 'Commemoratio: S. Ficti' };
    expect(resolve(WEDNESDAY, feria(1), next).memoryTitle).toBe('Commemoratio: S. Ficti');
  });

  it('office de la Vierge le samedi : pas un office du temps', () => {
    const saturday = { file: 'Commune/C10', rank: 'Titulus;;Duplex;;6;;ex C11' };
    expect(resolve(WEDNESDAY, feria(1), saturday).ruleId).toBe('concurrence.same-day-too-low');
  });
});

describe('avec un saint : quel office, et quelle mémoire (l. 1213-1440)', () => {
  it('Ire classe avant un dimanche plus fort : la fête, mémoire du dimanche (CR n. 105)', () => {
    const next = { ...sunday(6.9), memories: ['Sancti/07-12cc'] };
    expect(resolve(SATURDAY, feast(6), next)).toEqual({
      ruleId: 'concurrence.first-class-feast-before-sunday',
      said: 'same-day',
      commemorated: 'next',
      retained: { file: 'Tempora/Pent07-0', rank: 6.9 },
      memoryTitle: 'Commemoratio: Dominica VII',
      dayMemories: [],
      nextDayMemories: ['Sancti/07-12cc'],
      dayTemporal: EMPTY_SIDE,
    });
  });

  it('« rien du suivant » : Noël un samedi exclut le dimanche ; ailleurs, le lendemain est trop faible (l. 1231-1233)', () => {
    const christmasEvening = ['2021-12-25', '2021-12-26'] as const;
    const christmas = feast(7, '', 'Sancti/12-25');
    const result = resolve(christmasEvening, christmas, sunday(5.4));
    expect(result).toMatchObject({
      ruleId: 'concurrence.christmas-before-sunday',
      said: 'same-day',
      commemorated: null,
    });
    const tooLow = 'concurrence.next-day-too-low';
    expect(resolve(christmasEvening, christmas, nextFeast(5, LORDS_FEAST)).ruleId).toBe(tooLow);
    expect(resolve(SATURDAY, feast(7), sunday(5.4)).ruleId).toBe(tooLow);
  });

  it('cette branche passe avant « rien du jour », même entre deux fêtes du Seigneur', () => {
    const next = { ...sunday(6.9), rule: LORDS_FEAST };
    expect(resolve(SATURDAY, feast(6, LORDS_FEAST), next).ruleId).toBe(
      'concurrence.first-class-feast-before-sunday',
    );
  });

  it('elle demande un saint, un dimanche, et la Ire classe', () => {
    // 5.9 : sous un dimanche de Ire classe, une fête de IIe classe n'a rien.
    expect(resolve(SATURDAY, feast(5.9), sunday(6.9)).ruleId).toBe('concurrence.sunday-or-lords-feast-next');
    expect(resolve(WEDNESDAY, feast(6), nextFeast(6.9)).ruleId).toBe('concurrence.next-day-with-memory');
    expect(resolve(WEDNESDAY, feria(6), nextFeast(6.9)).ruleId).toBe('concurrence.next-day-with-memory');
    // Un « dimanche » du sanctoral, ou un dimanche de même rang, n'en est pas un.
    const fromSaints = { file: 'Sancti/07-12', rank: 'Dominica ficta;;Duplex;;6.9' };
    expect(resolve(SATURDAY, feast(6), fromSaints).ruleId).toBe('concurrence.next-day-with-memory');
    expect(resolve(SATURDAY, feast(6), sunday(6)).ruleId).toBe('concurrence.same-day-with-memory');
  });

  it('Ire classe, lendemain de IIe : rien ; un samedi, il faut le rang 7', () => {
    // Un dimanche de IIe classe n'est « le lendemain » qu'un samedi ; le 25 décembre peut tomber un autre jour.
    const lesserSunday = sunday(5);
    expect(resolve(WEDNESDAY, feast(6), lesserSunday).ruleId).toBe('concurrence.next-day-too-low');
    expect(resolve(SATURDAY, feast(6), lesserSunday).ruleId).toBe('concurrence.same-day-with-memory');
    expect(resolve(SATURDAY, feast(7), lesserSunday).ruleId).toBe('concurrence.next-day-too-low');
    expect(resolve(WEDNESDAY, feast(5.9), lesserSunday).ruleId).toBe('concurrence.same-day-with-memory');
  });

  it('deux fêtes du Seigneur : la première, si elle est de Ire classe et plus forte (CR n. 112a)', () => {
    const { ruleId, commemorated, nextDayMemories } = resolve(WEDNESDAY, feast(6.5, LORDS_FEAST), {
      ...nextFeast(6, LORDS_FEAST),
      memories: ['Sancti/07-09cc'],
    });
    expect([ruleId, commemorated]).toEqual(['concurrence.lords-feasts-first-kept', null]);
    expect(nextDayMemories).toEqual([]);
    expect(resolve(WEDNESDAY, feast(6.5), nextFeast(6, LORDS_FEAST)).ruleId).toBe(
      'concurrence.same-day-with-memory',
    );
    expect(resolve(WEDNESDAY, feast(6.5, LORDS_FEAST), nextFeast(6)).ruleId).toBe(
      'concurrence.same-day-with-memory',
    );
    // À rang égal, le lendemain est une fête du Seigneur : la branche suivante le dit.
    expect(resolve(WEDNESDAY, feast(6, LORDS_FEAST), nextFeast(6, LORDS_FEAST)).ruleId).toBe(
      'concurrence.sunday-or-lords-feast-next',
    );
  });

  it('fête du Seigneur avant un dimanche de IIe classe : elle, sans mémoire (CR n. 112b)', () => {
    const lordsFeast = feast(5, LORDS_FEAST);
    // Avant « rien du jour », que la même marque et le même dimanche appelleraient.
    expect(resolve(SATURDAY, lordsFeast, sunday(5)).ruleId).toBe('concurrence.lords-feast-before-sunday');
    expect(resolve(SATURDAY, feast(5), sunday(5)).ruleId).toBe('concurrence.same-day-with-memory');
    expect(resolve(SATURDAY, feast(4.9, LORDS_FEAST), sunday(5)).ruleId).toBe(
      'concurrence.sunday-or-lords-feast-next',
    );
    expect(resolve(SATURDAY, lordsFeast, sunday(5.1)).ruleId).toBe('concurrence.sunday-or-lords-feast-next');
    // Semaine de Noël du jour (« Nat1 ») : la règle ne joue pas.
    expect(resolve(SATURDAY, { ...lordsFeast, week: 'Nat1' }, sunday(5)).ruleId).toBe(
      'concurrence.sunday-or-lords-feast-next',
    );
  });

  it('Sacré-Cœur avant le Précieux Sang : rien du Précieux Sang (aucun soir de 2020-2050)', () => {
    const dates = ['2079-06-30', '2079-07-01'] as const;
    const sacredHeart = { file: 'Tempora/Pent02-5', rank: 'Festum fictum;;Duplex I classis;;6' };
    const preciousBlood = feast(6, '', 'Sancti/07-01');
    expect(resolve(dates, sacredHeart, preciousBlood).ruleId).toBe(
      'concurrence.sacred-heart-before-precious-blood',
    );
    expect(resolve(dates, sacredHeart, feast(6, '', 'Sancti/07-01t')).ruleId).toBe(
      'concurrence.same-day-with-memory',
    );
    expect(resolve(dates, feast(6), preciousBlood).ruleId).toBe('concurrence.same-day-with-memory');
  });

  it('jour sous le rang 2 : rien de lui ; sauf la vigile de rang 1.15 au temporal', () => {
    expect(resolve(WEDNESDAY, feria(1.9), nextFeast(6))).toMatchObject({
      ruleId: 'concurrence.same-day-too-low',
      said: 'next',
      commemorated: null,
      retained: null,
    });
    expect(resolve(WEDNESDAY, feria(1.15), nextFeast(6)).ruleId).toBe('concurrence.next-day-with-memory');
    expect(resolve(WEDNESDAY, feast(1.15), nextFeast(6)).ruleId).toBe('concurrence.same-day-too-low');
  });

  it('dimanche ou fête du Seigneur demain : rien d’une classe plus basse, ni d’un dimanche, ni d’une fête du Seigneur', () => {
    const ruleId = 'concurrence.sunday-or-lords-feast-next';
    expect(resolve(SATURDAY, feast(4.9), sunday(5)).ruleId).toBe(ruleId);
    expect(resolve(SATURDAY, feast(5), sunday(5)).ruleId).toBe('concurrence.same-day-with-memory');
    expect(resolve(SATURDAY, feast(5.9), sunday(6)).ruleId).toBe(ruleId);
    expect(resolve(SUNDAY, sunday(5), nextFeast(6, LORDS_FEAST)).ruleId).toBe(ruleId);
    expect(resolve(SUNDAY, sunday(6), nextFeast(6, LORDS_FEAST)).ruleId).toBe(ruleId);
    // Une fête qui n'est pas du Seigneur fait mémoire du dimanche.
    expect(resolve(SUNDAY, sunday(5), nextFeast(6)).ruleId).toBe('concurrence.next-day-with-memory');
  });

  it('Ire classe demain : mémoire d’une férie privilégiée ou du rang 4.2, rien d’un autre', () => {
    const ruleOf = (rank: number) => resolve(WEDNESDAY, feast(rank), nextFeast(6)).ruleId;
    for (const rank of [2.1, 2.99, 3.9, 4.2, 5])
      expect(ruleOf(rank)).toBe('concurrence.next-day-with-memory');
    for (const rank of [2, 2.2, 3, 4, 4.19]) expect(ruleOf(rank)).toBe('concurrence.first-class-next');
  });

  it('férie ou octave demain, de Ire classe : la règle précédente ne joue pas', () => {
    // Cas sans soir réel : un titre « in … octava » de Ire classe après un saint de rang 3.
    const next = { file: 'Tempora/Pasc0-4', rank: 'Quinta die in octava ficta;;Duplex;;7' };
    expect(resolve(WEDNESDAY, feast(3), next).ruleId).toBe('concurrence.next-day-with-memory');
  });

  it('Noël et 1er janvier : rien du jour, quel que soit son rang ; la mémoire privilégiée tombe aussi', () => {
    const retained = { file: 'Tempora/Nat29', rank: 2.1 };
    const day = { ...feast(5), memories: [retained.file], retained };
    for (const file of ['Sancti/12-25', 'Sancti/01-01']) {
      expect(resolve(WEDNESDAY, day, feast(6, '', file))).toMatchObject({
        ruleId: 'concurrence.christmas-or-new-year-eve',
        retained: null,
        dayMemories: [],
      });
    }
  });

  it('« rien du jour » garde la mémoire d’une férie privilégiée ou d’un dimanche seulement', () => {
    const file = 'Tempora/Adv2-3';
    const keep = (rank: number) =>
      resolve(WEDNESDAY, { ...feast(3), memories: [file], retained: { file, rank } }, nextFeast(6));
    for (const rank of [1.15, 2.1, 2.99, 3.9]) expect(keep(rank).retained).toEqual({ file, rank });
    for (const rank of [1, 2, 3, 5]) expect(keep(rank)).toMatchObject({ retained: null, dayMemories: [] });
  });

  it('1er juillet : pas de mémoire d’un jour de l’octave du Corpus Christi ou du Sacré-Cœur (l. 1299)', () => {
    const retained = { file: 'Tempora/Pent02-6', rank: 2.1 };
    const keep = (title: string, next: string) =>
      resolve(
        ['2026-06-30', '2026-07-01'],
        {
          ...feast(3),
          memories: [retained.file],
          retained,
          temporal: { file: retained.file, rank: `${title};;Feria;;2.1` },
        },
        feast(6, '', next),
      ).retained;
    expect(keep('Infra octavam Cordis', 'Sancti/07-01')).toBeNull();
    expect(keep('Infra octavam Corporis', 'Sancti/07-01')).toBeNull();
    expect(keep('Feria', 'Sancti/07-01')).toEqual(retained);
    expect(keep('Infra octavam Cordis', 'Sancti/07-02')).toEqual(retained);
  });

  it('rang égal : le jour, mémoire du lendemain ; plus fort demain : l’inverse', () => {
    const memories = ['Sancti/07-08cc'];
    expect(resolve(WEDNESDAY, { ...feast(6), memories }, nextFeast(6))).toMatchObject({
      ruleId: 'concurrence.same-day-with-memory',
      said: 'same-day',
      commemorated: 'next',
      retained: { file: 'Sancti/07-09', rank: 6 },
      dayMemories: memories,
    });
    expect(resolve(WEDNESDAY, { ...feast(5), memories }, nextFeast(6))).toMatchObject({
      ruleId: 'concurrence.next-day-with-memory',
      said: 'next',
      commemorated: 'same-day',
      retained: { file: 'Sancti/07-08', rank: 5 },
      memoryTitle: 'Commemoratio: Festum fictum',
      dayMemories: memories,
    });
  });
});

describe('mémoire que l’occurrence n’a pas posée (l. 690-695)', () => {
  it('elle garde celle qu’a donnée l’office du lendemain, calculé le premier', () => {
    const previous = { file: 'Tempora/Adv2-4', rank: 2.1 };
    const next = { ...nextFeast(3), retained: previous };
    const day = { ...feria(1), isRetainedSet: false };
    expect(resolve(WEDNESDAY, day, next).retained).toEqual(previous);
    expect(resolve(WEDNESDAY, feria(1), next).retained).toBeNull();
    // Ni l'un ni l'autre ne l'a posée : aucune.
    expect(resolve(WEDNESDAY, day, { ...next, isRetainedSet: false }).retained).toBeNull();
  });
});
