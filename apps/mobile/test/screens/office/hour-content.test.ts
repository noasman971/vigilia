// Contenu de l'écran d'une heure : la tête, les encarts, et ce qui reste quand l'heure ne se prépare pas.
import {
  DEFAULT_ENGINE_SETTINGS,
  parseCivilDate,
  type HourOffice,
  type LiturgicalDay,
} from '@vigilia/liturgy-engine';
import { createMemoryCalendarData } from '@vigilia/content-reader';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createAppEngine } from '../../../src/liturgy/engine.ts';
import { buildHourBlocks, type HourBlocksOptions } from '../../../src/screens/office/hour-blocks.ts';
import { readHourContent } from '../../../src/screens/office/hour-content.ts';
import { announceHour, describeHourHeading } from '../../../src/screens/office/hour-heading.ts';
import { LOREM, NO_TEXTS, SETTINGS } from '../mass/mass-fixtures.ts';
import { buildPage, hourPart, omittedPart, piece } from './hour-fixtures.ts';

const ADDRESS = { date: '2026-12-23', hour: 'compline' } as const;

describe('une heure qui ne se prépare pas', () => {
  beforeEach(() => void vi.spyOn(console, 'warn').mockImplementation(() => undefined));
  afterEach(() => void vi.restoreAllMocks());

  test('garde son jour et son nom ; le détail ne dit rien de la prière', () => {
    const fail = () => {
      throw new RangeError('Texte secret du 2026-12-23');
    };
    const engine = { day: fail, hour: fail };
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
  });
  const office = {
    ...{ kind: 'day', file: 'Tempora/Lorem', title: 'Lorem ipsum\tSemiduplex', color: null },
    officeDate: parseCivilDate('2026-12-24'),
  } as unknown as HourOffice;
  const readOffice = (winnerFile: string, title: string) =>
    describeHourHeading({ engine: createEngine(winnerFile, title), data }, ADDRESS, { office }).office;

  test('le titre complété par le moteur, au jour de l’office, sans son ancien rang', () => {
    expect(readOffice('Tempora/Lorem', 'Lorem ipsum I. Dolor ')).toEqual({
      ...{ title: 'Lorem ipsum I. Dolor', nextDay: '2026-12-24', colorLine: null },
    });
  });

  test('un autre office gagne ce jour-là : le titre du fichier, jamais celui de l’autre', () => {
    expect(readOffice('Sancti/Dolor', 'Dolor sit')?.title).toBe('Lorem ipsum');
  });

  test('sans titre dans la base : `null`, que l’écran dit', () => {
    expect(readOffice('Tempora/Lorem', '')?.title).toBeNull();
  });
});

describe('buildHourBlocks', () => {
  const page = buildPage([hourPart('oration', [piece(LOREM)]), omittedPart('hymn')]);
  const list = (options: Partial<HourBlocksOptions> = {}) =>
    buildHourBlocks({
      ...{ heading: announceHour(ADDRESS), page, language: 'latin', keepsPreviousVersion: false },
      ...options,
    });
  const kinds = (options?: Partial<HourBlocksOptions>) => list(options).blocks.map(({ kind }) => kind);

  test('la tête, le texte, puis sa source ; une partie omise n’en a pas', () => {
    expect(kinds()).toEqual(['hourHeading', 'partTitle', 'text', 'source', 'omission']);
    expect(list().marks).toBe(page.marks);
  });

  test('textes d’avant gardés, traduction demandée : chacun son encart, une fois', () => {
    expect(kinds({ keepsPreviousVersion: true, language: 'both' }).slice(0, 4)).toEqual([
      ...['previousVersion', 'hourHeading', 'translationNote', 'partTitle'],
    ]);
  });

  test('chaque bloc a son identifiant, et la tête n’est d’aucune partie', () => {
    const { blocks, marks } = list({ keepsPreviousVersion: true, language: 'both' });
    expect(new Set(blocks.map(({ id }) => id)).size).toBe(blocks.length);
    const parts = new Set(marks.map(({ id }) => id));
    expect(blocks.slice(0, 3).some(({ partId }) => parts.has(partId))).toBe(false);
  });
});
