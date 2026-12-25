// Contenu de l'écran d'une heure : la tête, les encarts, et ce qui reste quand l'heure ne se prépare pas.
import { DEFAULT_ENGINE_SETTINGS } from '@vigilia/liturgy-engine';
import { createMemoryCalendarData } from '@vigilia/content-reader';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createAppEngine } from '../../../src/liturgy/engine.ts';
import { buildHourBlocks, type HourBlocksOptions } from '../../../src/screens/office/hour-blocks.ts';
import { readHourContent } from '../../../src/screens/office/hour-content.ts';
import { announceHour } from '../../../src/screens/office/hour-heading.ts';
import { LOREM, NO_TEXTS, SETTINGS } from '../mass/mass-fixtures.ts';
import { buildPage, hourPart, omittedPart, piece } from './hour-fixtures.ts';

const ADDRESS = { date: '2026-12-23', hour: 'compline' } as const;

describe('une heure qui ne se prépare pas', () => {
  beforeEach(() => void vi.spyOn(console, 'warn').mockImplementation(() => undefined));
  afterEach(() => void vi.restoreAllMocks());

  test('garde son jour et son nom ; le détail ne dit rien de la prière', () => {
    const engine = {
      hour: () => {
        throw new RangeError('Texte secret du 2026-12-23');
      },
    };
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
