// Vie de l'index : prêt, refusé, refait, fermé en cours de route ; et rien de ce qui est cherché n'est noté.
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createMemoryCalendarData } from '@vigilia/content-reader';
import { createFormularyDates } from '../../src/search/date-of-file.ts';
import { parseSearchQuery, type SearchQuery } from '../../src/search/query.ts';
import { createSearchSession } from '../../src/search/search-session.ts';
import { createFakeContent, createFakeFolder } from './fake-folder.ts';

const CONTENT = createFakeContent('/contenu/contenu-0123.db');
const NAME = 'recherche-contenu-0123-v2.db';
const data = createMemoryCalendarData({});
const source = { data, dates: createFormularyDates(), ordinary: [] };
const query = parseSearchQuery('arbor alta') as SearchQuery;

const LOGS = ['debug', 'error', 'info', 'log', 'warn'] as const;
beforeEach(() => {
  for (const name of LOGS) vi.spyOn(console, name);
});
afterEach(() => {
  for (const name of LOGS) expect(console[name]).not.toHaveBeenCalled();
  vi.restoreAllMocks();
});

describe('createSearchSession', () => {
  test('prépare l’index, puis cherche', async () => {
    const session = createSearchSession(createFakeFolder());
    const seen: string[] = [];
    session.subscribe(() => seen.push(session.getStatus()));
    expect(await session.search(query, source)).toBeNull();
    session.open(CONTENT);
    await vi.waitUntil(() => session.getStatus() === 'ready');
    expect(seen).toEqual(['preparing', 'ready']);
    expect(await session.search(query, source)).toEqual({ results: [], hasMore: false });
  });

  test('dit l’échec, efface tout, et recommence quand on le demande', async () => {
    const folder = createFakeFolder();
    folder.failOn = 'fts5';
    const session = createSearchSession(folder);
    session.open(CONTENT);
    await vi.waitUntil(() => session.getStatus() === 'unavailable');
    expect(folder.files.size).toBe(0);
    folder.failOn = null;
    session.retry();
    await vi.waitUntil(() => session.getStatus() === 'ready');
    expect([...folder.files]).toEqual([NAME]);
  });

  test('refait un index qui ne répond plus', async () => {
    const folder = createFakeFolder();
    const session = createSearchSession(folder);
    session.open(CONTENT);
    await vi.waitUntil(() => session.getStatus() === 'ready');
    folder.failOn = 'MATCH';
    expect(await session.search(query, source)).toBeNull();
    expect(session.getStatus()).toBe('unavailable');
    await vi.waitUntil(() => folder.files.size === 0);
    expect(folder.steps.slice(-2)).toEqual([`close ${NAME}`, `remove ${NAME}`]);
  });

  test('ferme une base remplacée avant d’en indexer une autre', async () => {
    const folder = createFakeFolder();
    const session = createSearchSession(folder);
    folder.onSlice = () => {
      folder.onSlice = () => undefined;
      session.open(createFakeContent('/contenu/contenu-4567.db'));
    };
    session.open(CONTENT);
    await vi.waitUntil(() => session.getStatus() === 'ready');
    expect([...folder.files]).toEqual(['recherche-contenu-4567-v2.db']);
    expect(folder.steps.slice(0, 3)).toEqual([
      `open ${NAME}.partiel`,
      `close ${NAME}.partiel`,
      `remove ${NAME}.partiel`,
    ]);
  });

  test('une recherche abandonnée ne lit plus rien, et ne fait pas refaire l’index', async () => {
    const session = createSearchSession(createFakeFolder());
    session.open(CONTENT);
    await vi.waitUntil(() => session.getStatus() === 'ready');
    const signal = { aborted: false };
    const abandoned = session.search(query, source, signal);
    signal.aborted = true;
    expect(await abandoned).toBeNull();
    expect(await session.search(query, source, signal)).toBeNull();
    expect(session.getStatus()).toBe('ready');
    expect(await session.search(query, source)).toEqual({ results: [], hasMore: false });
  });

  test('ne répond plus une fois fermée', async () => {
    const folder = createFakeFolder();
    const session = createSearchSession(folder);
    session.open(CONTENT);
    await vi.waitUntil(() => session.getStatus() === 'ready');
    session.close();
    expect(session.getStatus()).toBe('preparing');
    expect(await session.search(query, source)).toBeNull();
    await vi.waitUntil(() => folder.steps.at(-1) === `close ${NAME}`);
  });
});
