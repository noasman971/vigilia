// Mémoires des Vêpres (lot L7 ; docs/office.md, section 3.4 ; `or` l. 248-601, 651-829) : d'où elles viennent, leur
// côté, leur clé, leur ordre, et ce qui les ôte. Offices fabriqués : en 2020-2050, un soir n'a jamais plus d'une mémoire.
// Titres et sections de remplissage, aucun texte liturgique.
import type { FileId } from '@vigilia/content-schema';
import { describe, expect, it } from 'vitest';
import { computeCalendarCandidates } from '../../src/calendar/calendar-candidates.ts';
import type { CommemorationDay } from '../../src/commemorations/commemoration-sources.ts';
import {
  listVespersCommemorations,
  type VespersOffice,
} from '../../src/commemorations/vespers-commemorations.ts';
import { parseRankLine } from '../../src/data/rank-line.ts';
import { parseRuleLines } from '../../src/data/rule-lines.ts';
import { parseCivilDate } from '../../src/dates/civil-date.ts';
import { listAppliedDecisions, listRecordedSteps } from '../../src/explanation/explanation-step.ts';
import { createOccurrenceInput } from '../../src/precedence/occurrence-state.ts';
import { createDecisionContext, createTestCalendarData, type TestHeader } from '../support/calendar-data.ts';
import { commemoratedHeaders } from '../support/commemorations.ts';

const WINNER = 'Sancti/07-08';
const OTHER = 'Sancti/07-09';
const SIMPLE = 'Commemoratio ficta;;Simplex;;1.1';

type Given = Partial<Omit<VespersOffice, 'day' | 'nextInput'>> & {
  readonly headers?: readonly TestHeader[];
  /** En-têtes que lit l'entrée du lendemain, s'ils ne sont pas ceux du jour. */
  readonly nextHeaders?: readonly TestHeader[];
  readonly date?: string;
  readonly nextDate?: string;
  readonly week?: string;
  readonly file?: FileId;
  readonly rank?: string;
  /** Nombre de l'occurrence, s'il n'est pas celui de la ligne de rang (la limite d'une mémoire lit la ligne). */
  readonly dayRank?: number;
  readonly rule?: string;
};

/** Mémoires d'un soir (IIes Vêpres d'une fête de IIIe classe, le 8 juillet, par défaut), règles et décisions notées. */
function computeEvening(given: Given) {
  const {
    headers = [],
    nextHeaders = headers,
    date = '2026-07-08',
    nextDate = '2026-07-09',
    ...rest
  } = given;
  const { week, ...others } = rest;
  const { file = WINNER, rank = 'S. Ficti;;Duplex;;3', dayRank, rule = '', ...office } = others;
  const decisions = createDecisionContext();
  const read = (day: string, dayHeaders: readonly TestHeader[]) => {
    const data = createTestCalendarData({ headers: dayHeaders });
    const candidates = computeCalendarCandidates(parseCivilDate(day), 'horas', data, decisions);
    const input = createOccurrenceInput(candidates, data, decisions);
    return week === undefined ? input : { ...input, week };
  };
  const winnerRank = parseRankLine(rank);
  const day: CommemorationDay = {
    input: read(date, headers),
    winnerFile: file,
    winnerRank,
    rank: dayRank ?? winnerRank.rank,
    rule: parseRuleLines(rule),
    isFeriaDayName: false,
  };
  const vespers: VespersOffice = {
    day,
    nextInput: read(nextDate, nextHeaders),
    side: 3,
    concurrent: null,
    nextDayMemories: [],
    dayMemories: [],
    temporal: null,
    ...office,
  };
  const said = listVespersCommemorations(vespers, decisions);
  const steps = listRecordedSteps(decisions.recorder);
  const filesOf = (rule: string) =>
    steps
      .filter(({ ruleId }) => ruleId === `concurrence.${rule}`)
      .map(({ parameters }) => parameters.file ?? parameters.list);
  return {
    said,
    listed: filesOf('vespers-memories'),
    notSaid: filesOf('announced-memory-not-said'),
    underHighestRank: filesOf('no-memory-under-highest-rank'),
    decisionIds: listAppliedDecisions(decisions.recorder).map(({ decisionId }) => decisionId),
  };
}

/** Mémoires dites. L'explication les nomme ; elle nomme l'autre office si sa mémoire, annoncée, ne se dit pas. */
function listMemories(given: Given) {
  const { said, listed, notSaid, underHighestRank } = computeEvening(given);
  expect(listed).toEqual(said.length === 0 ? [] : [said.map(({ id }) => id).join(', ')]);
  const { concurrent = null } = given;
  const isLost = concurrent !== null && !said.some(({ origin }) => origin === 'concurrent');
  expect([...notSaid, ...underHighestRank]).toEqual(isLost ? [concurrent.file] : []);
  return said;
}

const section = (file: string, name: string, text = name): TestHeader => ({
  domain: 'horas',
  file,
  section: name,
  text,
});
const embedded = (file: string, name = 'Commemoratio'): TestHeader =>
  section(file, name, '!Commemoratio S. ficti\nAnt.');
const evening = (file: string, rank = SIMPLE, rule?: string, antiphon = 'Ant 3') =>
  commemoratedHeaders(file, rank, rule, antiphon);

describe('l’autre office de la concurrence (l. 353-396)', () => {
  const next = { file: OTHER, side: 1 } as const;
  const headers = evening(OTHER, 'S. Majoris;;Duplex I classis;;6', 'Regula', 'Ant 1');

  it('clé 1000, sa règle, son côté ; la première, devant un office empêché', () => {
    const memory = 'Sancti/07-08cc';
    const said = listMemories({
      concurrent: next,
      dayMemories: [memory],
      headers: [...headers, ...evening(memory)],
    });
    expect(said).toMatchObject([
      { file: OTHER, origin: 'concurrent', side: 1, key: '1000', ruleLines: { text: 'Regula' } },
      { file: memory, origin: 'day', side: 3, key: '8902' },
    ]);
  });

  it('jour dans l’octave de l’Épiphanie : clé 4400', () => {
    const rule = 'infra Octavam Epiphaniæ';
    expect(listMemories({ concurrent: next, headers: evening(OTHER, SIMPLE, rule, 'Ant 1') })).toMatchObject([
      { key: '4400' },
    ]);
  });

  it('ni oraison ni antienne à ce côté : aucune mémoire', () => {
    expect(listMemories({ concurrent: next, headers: evening(OTHER, SIMPLE, undefined, 'Ant 2') })).toEqual(
      [],
    );
    const withoutOration = headers.filter((header) => header.section !== 'Oratio');
    expect(listMemories({ concurrent: next, headers: withoutOration })).toEqual([]);
  });

  it('aucune mémoire : règle « omit … commemoratio », ou jour du rang le plus haut (l. 259)', () => {
    expect(listMemories({ concurrent: next, headers, rule: 'omit Suffragium commemoratio' })).toEqual([]);
    expect(listMemories({ concurrent: next, headers, rank: 'S. Ficti;;Duplex;;7' })).toEqual([]);
    expect(listMemories({ concurrent: next, headers, rank: 'S. Ficti;;Duplex;;6.9' })).toHaveLength(1);
  });

  it('un office du lendemain se lit avec l’entrée du lendemain ; un office du jour, avec celle du jour', () => {
    const count = (side: 1 | 3, given: Given) =>
      listMemories({ concurrent: { file: OTHER, side }, ...given }).length;
    for (const side of [1, 3] as const) {
      const own = evening(OTHER, 'S. Alii;;Duplex;;3', undefined, `Ant ${side}`);
      expect(count(side, { headers: own, nextHeaders: [] })).toBe(side === 3 ? 1 : 0);
      expect(count(side, { headers: [], nextHeaders: own })).toBe(side === 1 ? 1 : 0);
    }
  });

  it('mémoire annoncée, non dite : une étape le dit, sous les deux côtés ; la question, aux IIes Vêpres seulement', () => {
    const sameDay = { file: OTHER, side: 3 } as const;
    const others = evening(OTHER, 'S. Alii;;Duplex II classis;;5');
    const lost = { said: [], listed: [], notSaid: [OTHER], underHighestRank: [], decisionIds: [] };
    // Ires Vêpres d'un jour du rang le plus haut (31 mai 2051), ou d'un jour de Ire classe (l. 259, 670-677).
    for (const value of [7, 6]) {
      const rank = `S. Ficti;;Duplex I classis;;${value}`;
      expect(computeEvening({ side: 1, concurrent: sameDay, headers: others, rank })).toEqual(lost);
    }
    // Deux jours de Ire classe (1er mai 2391) : la mémoire serait composée ; DO n'en dit pas, sans question.
    const firstClass = evening(OTHER, 'S. Alii;;Duplex I classis;;6');
    const ascension = 'S. Ficti;;Duplex I classis;;7';
    expect(computeEvening({ side: 1, concurrent: sameDay, headers: firstClass, rank: ascension })).toEqual(
      lost,
    );
    // IIes Vêpres : la question, qui a sa règle ; sinon la mémoire n'est pas composée, ou la [Rule] les ôte toutes.
    const highest = 'S. Ficti;;Duplex I classis;;7';
    expect(computeEvening({ concurrent: next, headers, rank: highest })).toEqual({
      ...lost,
      notSaid: [],
      underHighestRank: [OTHER],
      decisionIds: ['concurrentUnderHighestRank'],
    });
    expect(computeEvening({ concurrent: next, rank: highest })).toEqual(lost);
    expect(computeEvening({ concurrent: next })).toEqual(lost);
    expect(computeEvening({ concurrent: next, headers, rule: 'omit Suffragium commemoratio' })).toEqual(lost);
    // Dite, ou jamais annoncée : rien à noter.
    expect(computeEvening({ concurrent: next, headers }).notSaid).toEqual([]);
    expect(computeEvening({ rank: highest })).toEqual({ ...lost, notSaid: [] });
  });

  it('« no commemoratio » du jour : n’ôte pas la mémoire du lendemain (l. 661-666)', () => {
    const rule = 'no commemoratio';
    expect(listMemories({ concurrent: next, headers, rule })).toHaveLength(1);
    // Aux Ires Vêpres, la même règle ôte la mémoire du jour.
    const concurrent = { file: OTHER, side: 3 } as const;
    const others = evening(OTHER, 'S. Alii;;Duplex;;5');
    expect(listMemories({ side: 1, concurrent, headers: others })).toHaveLength(1);
    expect(listMemories({ side: 1, concurrent, headers: others, rule })).toEqual([]);
  });

  it('sous un jour de Ire classe : une fête du jour est ôtée, un dimanche reste (l. 670-677 ; CR n. 111a)', () => {
    const concurrent = { file: OTHER, side: 3 } as const;
    const under = (rank: string) =>
      listMemories({ side: 1, concurrent, rank: 'S. Ficti;;Duplex;;6', headers: evening(OTHER, rank) });
    expect(under('S. Alii;;Duplex;;5')).toEqual([]);
    expect(under('Dominica ficta;;Semiduplex;;5')).toHaveLength(1);
    expect(under('Feria ficta Quadragesimæ;;Feria major;;3.9')).toHaveLength(1);
  });
});

describe('offices empêchés des deux jours (l. 473-501)', () => {
  it('le lendemain, puis le jour ; côté 1, puis 3 ; triés par leur clé', () => {
    const sunday = 'Tempora/Pent07-0';
    const memory = 'Sancti/07-08cc';
    const said = listMemories({
      side: 1,
      nextDayMemories: [sunday],
      dayMemories: [memory],
      headers: [...evening(memory), ...evening(sunday, 'Dominica VII;;Semiduplex;;5', undefined, 'Ant 1')],
    });
    expect(said.map(({ file, origin, side, key }) => [file, origin, side, key])).toEqual([
      [sunday, 'next-day', 1, '3001'],
      [memory, 'day', 3, '8902'],
    ]);
  });

  it('une seule mémoire aux jours de IIe classe ou plus (l. 591-601 ; CR n. 111)', () => {
    const files = ['Sancti/07-08cc', 'Sancti/07-08cd'];
    const headers = files.flatMap((file) => evening(file));
    expect(listMemories({ dayMemories: files, headers })).toHaveLength(2);
    expect(listMemories({ dayMemories: files, headers, rank: 'S. Ficti;;Duplex;;5' })).toHaveLength(1);
  });
});

describe('mémoires incluses dans un office', () => {
  const memory = 'Tempora/Pent06-3';

  it('dans l’office dit : [Commemoratio 3] aux IIes Vêpres ; [Commemoratio] pour le temporal ou une octave', () => {
    const said = (headers: readonly TestHeader[], given: Given = {}) =>
      listMemories({ headers, ...given }).map(({ file, origin, side }) => [file, origin, side]);
    expect(said([embedded(WINNER, 'Commemoratio 3')])).toEqual([[WINNER, 'embedded', 3]]);
    expect(said([embedded(WINNER)])).toEqual([]);
    expect(said([embedded(WINNER)], { side: 1 })).toEqual([[WINNER, 'embedded', 1]]);
    expect(said([embedded(memory)], { file: memory })).toEqual([[memory, 'embedded', 3]]);
    // Un titre d'octave ouvre la section ; la pièce elle-même n'est gardée que dans l'octave de Noël.
    const octave = section(WINNER, 'Commemoratio', '!Commemoratio Octava ficta\nAnt.');
    expect(said([octave])).toEqual([]);
    expect(said([{ ...octave, file: 'Sancti/12-29' }], { file: 'Sancti/12-29', date: '2026-12-29' })).toEqual(
      [['Sancti/12-29', 'embedded', 3]],
    );
  });

  it('ôtées sous un office de Ire classe, sauf Pâques, Pentecôte et Trinité ; et par « nocomm1960 »', () => {
    const headers = [embedded(memory)];
    const count = (given: Given) => listMemories({ file: memory, headers, ...given }).length;
    expect(count({ rank: 'Titulus;;Duplex;;5.9' })).toBe(1);
    expect(count({ rank: 'Titulus;;Duplex;;6' })).toBe(0);
    for (const week of ['Pasc0', 'Pasc7', 'Pent01'])
      expect(count({ rank: 'Titulus;;Duplex;;6', week })).toBe(1);
    expect(count({ rule: 'nocomm1960' })).toBe(0);
  });

  it('dans l’autre office : sous un jour de Ire classe, seulement à Pâques, à la Pentecôte et le 6 janvier', () => {
    const count = (given: Given) =>
      listMemories({
        concurrent: { file: OTHER, side: 1 },
        headers: [embedded(OTHER), section(OTHER, 'Rank', SIMPLE), section(OTHER, 'Rule', '')],
        ...given,
      }).length;
    expect(count({})).toBe(1);
    expect(count({ rank: 'S. Ficti;;Duplex;;6' })).toBe(0);
    for (const week of ['Pasc0', 'Pasc7', 'Nat06', 'Nat6'])
      expect(count({ rank: 'S. Ficti;;Duplex;;6', week })).toBe(1);
    expect(count({ rule: 'no commemoratio' })).toBe(0);
    const refusing = [embedded(OTHER), ...evening(OTHER, SIMPLE, 'nocomm1960', 'Ant 1')];
    expect(count({ headers: refusing })).toBe(1);
    expect(listMemories({ concurrent: { file: OTHER, side: 1 }, headers: refusing })[0]?.origin).toBe(
      'concurrent',
    );
  });

  it('dans un office empêché : seulement s’il est lui-même dit', () => {
    const file = 'Sancti/07-08cc';
    const own = [...evening(file), embedded(file, 'Commemoratio 3')];
    const origins = (given: Given) =>
      listMemories({ dayMemories: [file], headers: own, ...given }).map(({ origin }) => origin);
    expect(origins({})).toEqual(['day', 'embedded']);
    expect(origins({ headers: own.filter((header) => header.section !== 'Ant 3') })).toEqual([]);
    const refused = own.map((header) =>
      header.section === 'Rank' ? { ...header, text: 'Dominica ficta;;Semiduplex;;5' } : header,
    );
    expect(origins({ headers: refused, rank: 'S. Ficti;;Duplex;;6' })).toEqual(['day']);
    expect(origins({ headers: [...own, section(file, 'Rule', 'nocomm1960')] })).toEqual(['day']);
  });

  it('dans un office empêché : ôtées sous un nombre de 6 ou plus, sauf à Pâques et à la Pentecôte (l. 506-508)', () => {
    const file = 'Tempora/Pent06-0';
    const headers = [...evening(file, 'Dominica ficta;;Semiduplex;;5'), embedded(file, 'Commemoratio 3')];
    // La ligne de rang reste de IIIe classe : la limite d'une mémoire ne joue pas, seul le nombre refuse.
    const origins = (given: Given) =>
      listMemories({ dayMemories: [file], headers, ...given }).map(({ origin }) => origin);
    expect(origins({ dayRank: 5.9 })).toEqual(['day', 'embedded']);
    expect(origins({ dayRank: 6 })).toEqual(['day']);
    for (const week of ['Pasc0', 'Pasc7']) expect(origins({ dayRank: 6, week })).toEqual(['day', 'embedded']);
    for (const week of ['Pasc1', 'Pent01', 'Nat06']) expect(origins({ dayRank: 6, week })).toEqual(['day']);
  });

  it('dans un office empêché du lendemain : « no commemoratio » du jour ôte ses mémoires incluses, pas la sienne', () => {
    const headers = [...evening(OTHER, SIMPLE, undefined, 'Ant 1'), embedded(OTHER)];
    const origins = (rule: string) =>
      listMemories({ nextDayMemories: [OTHER], headers, rule }).map(({ origin }) => origin);
    expect(origins('')).toEqual(['next-day', 'embedded']);
    expect(origins('no commemoratio')).toEqual(['next-day']);
  });

  it('[Commemoratio] aux IIes Vêpres d’un office : le temporal ; C12 aussi, dans l’office dit seulement', () => {
    const count = (given: Given) => listMemories(given).filter(({ origin }) => origin === 'embedded').length;
    const inWinner = (file: string) => count({ file, headers: [embedded(file)] });
    const inConcurrent = (file: string) =>
      count({ side: 1, concurrent: { file, side: 3 }, headers: [...evening(file), embedded(file)] });
    const inDay = (file: string) =>
      count({ dayMemories: [file], headers: [...evening(file), embedded(file)] });
    const temporal = 'Tempora/Quad1-3';
    expect([inWinner, inConcurrent, inDay].map((read) => read(temporal))).toEqual([1, 1, 1]);
    expect([inWinner, inConcurrent, inDay].map((read) => read('Commune/C12'))).toEqual([1, 0, 0]);
    expect([inWinner, inConcurrent, inDay].map((read) => read(OTHER))).toEqual([0, 0, 0]);
    // Aux Ires Vêpres d'un office, la section se lit toujours.
    const eve = { concurrent: { file: OTHER, side: 1 } as const, headers: [embedded(OTHER)] };
    expect(count({ ...eve, headers: [...eve.headers, ...evening(OTHER, SIMPLE, undefined, 'Ant 1')] })).toBe(
      1,
    );
  });

  it('octave incluse, du 25 au 31 décembre : ouvre [Commemoratio] ; clé 7900, sauf dans l’autre office', () => {
    const DAY = 'Sancti/12-29';
    const FILE = 'Sancti/12-29cc';
    const keys = (title: string, given: Given, file = FILE) => {
      const octave = section(file, 'Commemoratio', `!Commemoratio ${title}\nAnt.`);
      const headers = [...evening(file), octave];
      return listMemories({ file: DAY, date: '2026-12-29', nextDate: '2026-12-30', headers, ...given })
        .filter(({ origin }) => origin === 'embedded')
        .map(({ key }) => key);
    };
    const asConcurrent = { side: 1, concurrent: { file: FILE, side: 3 } } as const;
    expect(keys('Octava ficta', {}, DAY)).toEqual(['7901']);
    expect(keys('Octava ficta', asConcurrent)).toEqual(['9902']);
    expect(keys('Octava ficta', { dayMemories: [FILE] })).toEqual(['7902']);
    // Écrite avec un accent, DO ne la reconnaît que dans un office empêché (`$octavestring`, l. 254, 517).
    expect(keys('Octáva ficta', {}, DAY)).toEqual([]);
    expect(keys('Octáva ficta', asConcurrent)).toEqual([]);
    expect(keys('Octáva ficta', { dayMemories: [FILE] })).toEqual(['7902']);
  });
});

describe('antienne d’une mémoire aux Vêpres (l. 763-796)', () => {
  const antiphonless = (file: string, rank: string, rule = ''): TestHeader[] => [
    section(file, 'Rank', rank),
    section(file, 'Oratio'),
    section(file, 'Rule', rule),
  ];

  it('du 17 au 23 décembre : l’antienne « O », pour le temporal seulement', () => {
    const file = 'Tempora/Adv3-4';
    const count = (date: string, memory = file) =>
      listMemories({
        date,
        file: 'Sancti/12-21',
        dayMemories: [memory],
        headers: antiphonless(memory, 'Feria ficta Adventus;;Feria major;;4.9'),
      }).length;
    for (const date of ['2026-12-17', '2026-12-22', '2026-12-23']) expect(count(date)).toBe(1);
    for (const date of ['2026-12-16', '2026-12-24']) expect(count(date)).toBe(0);
    expect(count('2026-12-17', 'Sancti/12-17cc')).toBe(0);
  });

  it('souverain pontife confesseur : l’antienne de son commun, aux IIes Vêpres seulement', () => {
    const file = 'Sancti/07-08cc';
    const headers = antiphonless(file, SIMPLE, 'OPapaC=Ficti;');
    expect(listMemories({ dayMemories: [file], headers })).toHaveLength(1);
    expect(listMemories({ side: 1, nextDayMemories: [file], headers })).toEqual([]);
    const martyr = antiphonless(file, SIMPLE, 'OPapaM=Ficti;');
    expect(listMemories({ dayMemories: [file], headers: martyr })).toEqual([]);
  });

  it('dimanche dans l’octave de l’Épiphanie et 12 janvier : l’antienne propre du côté lu est passée (l. 764)', () => {
    const file = 'Sancti/01-06';
    const count = (winner: string, antiphon: string, side: 1 | 3 = 3) =>
      listMemories({
        file: winner,
        side,
        concurrent: { file, side: 3 },
        headers: evening(file, 'In Epiphania ficta;;Duplex;;6', undefined, antiphon),
      }).length;
    for (const winner of ['Tempora/Epi1-0a', 'Sancti/01-12t']) {
      expect(count(winner, 'Ant 3')).toBe(0);
      expect(count(winner, 'Ant 1')).toBe(1);
      expect(count(winner, 'Ant 3', 1)).toBe(1);
    }
    expect(count(WINNER, 'Ant 3')).toBe(1);
  });
});
