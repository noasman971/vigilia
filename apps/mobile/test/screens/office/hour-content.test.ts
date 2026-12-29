// Contenu de l'écran d'une heure : la tête, les encarts, et ce qui reste quand l'heure ne se prépare pas.
import {
  DEFAULT_ENGINE_SETTINGS,
  parseCivilDate,
  type ComposedHour,
  type HourOffice,
  type LiturgicalDay,
  type LittleOffice,
} from '@vigilia/liturgy-engine';
import { createMemoryCalendarData } from '@vigilia/content-reader';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createAppEngine } from '../../../src/liturgy/engine.ts';
import { buildHourBlocks, type HourBlocksOptions } from '../../../src/screens/office/hour-blocks.ts';
import { readHourContent } from '../../../src/screens/office/hour-content.ts';
import { announceHour, describeHourHeading } from '../../../src/screens/office/hour-heading.ts';
import { LOREM, NO_TEXTS, SETTINGS } from '../mass/mass-fixtures.ts';
import { buildPage, hourPart, omittedPart, piece } from './hour-fixtures.ts';

const ADDRESS = { date: '2026-12-23', hour: 'compline', book: 'day' } as const;
const LITTLE_ADDRESS = { ...ADDRESS, book: 'little-office' } as const;

describe('une heure qui ne se prépare pas', () => {
  beforeEach(() => void vi.spyOn(console, 'warn').mockImplementation(() => undefined));
  afterEach(() => void vi.restoreAllMocks());

  test('garde son jour et son nom ; le détail ne dit rien de la prière', () => {
    const fail = () => {
      throw new RangeError('Texte secret du 2026-12-23');
    };
    const engine = { day: fail, hour: fail, littleOfficeHour: fail, hourOffice: fail };
    const sources = { engine, data: createMemoryCalendarData({}), texts: NO_TEXTS };
    const content = readHourContent(sources, ADDRESS, SETTINGS);
    expect(content).toMatchObject({ status: 'failed', heading: { ...ADDRESS, office: null } });
    const detail = content.status === 'failed' ? content.detail : '';
    expect(detail).toMatch(/Préparation de l’heure[\s\S]*RangeError/);
    expect(detail).not.toMatch(/secret|2026/);
  });

  test('sans texte dans la base, le moteur s’arrête, l’écran le dit', () => {
    const data = createMemoryCalendarData({});
    const engine = createAppEngine(data, NO_TEXTS, DEFAULT_ENGINE_SETTINGS);
    expect(readHourContent({ engine, data, texts: NO_TEXTS }, ADDRESS, SETTINGS).status).toBe('failed');
  });
});

describe('le Petit Office', () => {
  const fail = () => {
    throw new Error('Demandé à l’office du jour.');
  };
  const composed: ComposedHour = {
    office: { kind: 'little-office' } as LittleOffice,
    parts: [hourPart('oration', [piece(LOREM)])],
    explanation: { steps: [], decisions: [] },
  };
  const engine = { day: fail, hour: fail, hourOffice: fail, littleOfficeHour: () => composed };
  const sources = { engine, data: createMemoryCalendarData({}), texts: NO_TEXTS };

  test('se compose par sa propre entrée du moteur ; sa tête n’a rien du jour', () => {
    const content = readHourContent(sources, LITTLE_ADDRESS, SETTINGS);
    expect(content).toMatchObject({ status: 'ready', heading: announceHour(LITTLE_ADDRESS) });
    expect(content.heading).toMatchObject({ office: null, lampColor: 'black' });
  });
});

describe('announceHour', () => {
  test('avant la composition : le jour, l’heure, la lampe éteinte', () => {
    expect(announceHour(ADDRESS)).toEqual({
      ...ADDRESS,
      ...{ office: null, lampColor: 'black', isVerifiedYear: true },
    });
  });

  test('hors de 2020-2050, l’avis « non vérifié » se montre', () => {
    const isVerified = (date: string) => announceHour({ ...ADDRESS, date }).isVerifiedYear;
    expect(['2019-12-31', '2020-01-01', '2050-12-31', '2051-01-01'].map(isVerified)).toEqual([
      ...[false, true, true, false],
    ]);
  });
});

describe('describeHourHeading', () => {
  const rank = { section: 'Rank', text: 'Lorem ipsum;;Semiduplex;;5' };
  const data = createMemoryCalendarData({ texts: [{ domain: 'horas', file: 'Tempora/Lorem', ...rank }] });
  /** Moteur dont l'office du 24 décembre est celui-ci. */
  const createEngine = (winnerFile: string, title: string) => ({
    day(date: string) {
      if (date !== '2026-12-24') throw new Error(`Jour inattendu : ${date}`);
      const rankLine = title === '' ? null : { title };
      return { office: { precedence: { winnerFile, rankLine } } } as unknown as LiturgicalDay;
    },
    hourOffice(): HourOffice {
      throw new Error('Office de la veille demandé hors des Vêpres.');
    },
  });
  const office = {
    ...{ kind: 'day', file: 'Tempora/Lorem', title: 'Lorem ipsum\tSemiduplex', color: null },
    officeDate: parseCivilDate('2026-12-24'),
  } as unknown as HourOffice;
  const readOffice = (winnerFile: string, title: string) =>
    describeHourHeading({ engine: createEngine(winnerFile, title), data }, ADDRESS, { office }).office;

  test('le titre complété par le moteur, au jour de l’office, sans son ancien rang', () => {
    expect(readOffice('Tempora/Lorem', 'Lorem ipsum I. Dolor ')).toEqual({
      ...{ title: 'Lorem ipsum I. Dolor', nextDay: '2026-12-24', vespers: null, colorLine: null },
    });
  });

  test('un autre office gagne ce jour-là : le titre du fichier, jamais celui de l’autre', () => {
    expect(readOffice('Sancti/Dolor', 'Dolor sit')?.title).toBe('Lorem ipsum');
  });

  test('Vêpres : premières le soir d’avant ; secondes si la veille a eu les premières ; sinon, rien', () => {
    const file = 'Tempora/Lorem';
    /** Office des Vêpres du 24 : son côté, et celles que le moteur fait dire la veille. */
    type Evening = {
      readonly side: 1 | 3;
      readonly file: string;
      readonly commemorations?: readonly Evening[];
    };
    const rank = (side: 1 | 3, eve: Evening, date = '2026-12-24') => {
      const engine = {
        ...createEngine(file, 'Lorem ipsum'),
        hourOffice: (day: string) => {
          expect(day).toBe('2026-12-23');
          return { commemorations: [], ...eve } as unknown as HourOffice;
        },
      };
      const said = { ...office, side } as HourOffice;
      return describeHourHeading({ engine, data }, { date, hour: 'vespers', book: 'day' }, { office: said })
        .office?.vespers;
    };
    expect(rank(1, { side: 3, file }, '2026-12-23')).toBe('first');
    expect(rank(3, { side: 1, file })).toBe('second');
    expect(rank(3, { side: 1, file: 'Sancti/Dolor' })).toBeNull();
    expect(rank(3, { side: 3, file })).toBeNull();
    // Empêchées la veille, mais rappelées en mémoire : l'office a eu ses premières Vêpres.
    const other = { side: 3, file: 'Sancti/Dolor' } as const;
    expect(rank(3, { ...other, commemorations: [other, { side: 1, file }] })).toBe('second');
    // La mémoire d'un autre office, ou celle des secondes Vêpres d'un office du même fichier, ne compte pas.
    expect(rank(3, { ...other, commemorations: [{ side: 1, file: 'Sancti/Amet' }] })).toBeNull();
    expect(rank(3, { ...other, commemorations: [{ side: 3, file }] })).toBeNull();
    // Aucune veille avant le premier jour du moteur.
    expect(rank(3, { side: 1, file }, '1583-01-01')).toBeNull();
  });

  test('sans titre dans la base : `null`, que l’écran dit', () => {
    expect(readOffice('Tempora/Lorem', '')?.title).toBeNull();
  });
});

describe('buildHourBlocks', () => {
  const page = buildPage([hourPart('oration', [piece(LOREM)]), omittedPart('hymn')]);
  const list = (options: Partial<HourBlocksOptions> = {}) =>
    buildHourBlocks({
      ...{ heading: announceHour(ADDRESS), page, language: 'latin' },
      ...{ showEngravings: false, keepsPreviousVersion: false },
      ...options,
    });
  const kinds = (options?: Partial<HourBlocksOptions>) => list(options).blocks.map(({ kind }) => kind);

  test('la tête, puis le texte seul ; une partie omise n’a que sa ligne', () => {
    expect(kinds()).toEqual(['hourHeading', 'partTitle', 'text', 'omission']);
    expect(list().marks).toBe(page.marks);
  });

  test('avec les gravures : celle de l’heure sous le titre de son hymne, sans repère à elle', () => {
    const complines = buildPage([hourPart('hymn', [piece(LOREM)]), hourPart('oration', [piece(LOREM)])]);
    const { blocks, marks } = list({ page: complines, showEngravings: true });
    expect(blocks.map(({ kind }) => kind)).toEqual([
      ...['hourHeading', 'partTitle', 'engraving', 'text', 'partTitle', 'text'],
    ]);
    expect(blocks[2]).toMatchObject({ partId: 'hymn', name: 'nuit' });
    expect(marks).toBe(complines.marks);
  });

  test('textes d’avant gardés : un encart, une fois, sous la tête', () => {
    expect(kinds({ keepsPreviousVersion: true })).toEqual([
      ...['hourHeading', 'previousVersion'],
      ...kinds().slice(1),
    ]);
  });

  test('chaque bloc a son identifiant, et la tête n’est d’aucune partie', () => {
    const { blocks, marks } = list({ keepsPreviousVersion: true });
    expect(new Set(blocks.map(({ id }) => id)).size).toBe(blocks.length);
    const parts = new Set(marks.map(({ id }) => id));
    expect(blocks.slice(0, 2).map(({ kind }) => kind)).not.toContain('partTitle');
    expect(blocks.slice(0, 2).some(({ partId }) => parts.has(partId))).toBe(false);
  });
});
