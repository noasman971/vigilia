import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { downloadConfessio } from '../../src/churches/confessio-download.ts';
import { downloadMapPlaces } from '../../src/churches/overpass-download.ts';
import { createPoliteClient, USER_AGENT } from '../../src/churches/polite-client.ts';

let directory = '';
beforeEach(() => void (directory = mkdtempSync(join(tmpdir(), 'vigilia-eglises-'))));
afterEach(() => rmSync(directory, { recursive: true, force: true }));

const id = (rank: number) => `00000000-0000-4000-8000-${String(rank).padStart(12, '0')}`;
const NOW = new Date('2026-12-28T10:00:00Z');
const quiet = { report: () => undefined, now: () => NOW };

/** Serveur de Confessio en mémoire : 150 sites, et rien d'autre. */
function serveConfessio() {
  const asked: string[] = [];
  const sites = Array.from({ length: 150 }, (_, rank) => ({
    uuid: id(rank),
    home_url: `https://p${rank}.example`,
  }));
  const readJson = ({ url }: { readonly url: string }) => {
    asked.push(url);
    const { pathname, searchParams } = new URL(url);
    const offset = Number(searchParams.get('offset'));
    return Promise.resolve(pathname.endsWith('/websites') ? sites.slice(offset, offset + 100) : []);
  };
  return { asked, client: { readJson } };
}

describe('downloadConfessio', () => {
  it('lit chaque liste jusqu’au bout, et garde chaque page', async () => {
    const { asked, client } = serveConfessio();
    const { startedAt, rows } = await downloadConfessio({ directory, client, ...quiet });
    expect([startedAt, rows.websites.length]).toEqual([NOW.toISOString(), 150]);
    expect(asked.map((url) => new URL(url).pathname + new URL(url).search)).toEqual([
      '/api/churches?limit=100&offset=0',
      '/api/parishes?limit=100&offset=0',
      '/api/websites?limit=100&offset=0',
      '/api/websites?limit=100&offset=100',
      '/api/schedulings?limit=100&offset=0',
    ]);
  });

  it('relancé dans la journée, ne redemande rien et garde sa date ; le surlendemain, recommence', async () => {
    const first = serveConfessio();
    await downloadConfessio({ directory, client: first.client, ...quiet });
    const again = serveConfessio();
    const later = { ...quiet, now: () => new Date('2026-12-28T20:00:00Z') };
    const resumed = await downloadConfessio({ directory, client: again.client, ...later });
    expect([again.asked, resumed.startedAt, resumed.rows.websites.length]).toEqual([
      [],
      NOW.toISOString(),
      150,
    ]);
    const old = { ...quiet, now: () => new Date('2026-12-30T10:00:00Z') };
    expect((await downloadConfessio({ directory, client: again.client, ...old })).startedAt).toBe(
      '2026-12-30T10:00:00.000Z',
    );
    expect(again.asked).toHaveLength(5);
  });
});

const answer = (elements: readonly object[], more: object = {}) => ({
  ...{ osm3s: { timestamp_osm_base: '2026-12-28T09:00:00Z' }, elements, ...more },
});

describe('downloadMapPlaces', () => {
  it('demande chaque pays une fois, et rend un lieu de frontière une seule fois', async () => {
    const asked: string[] = [];
    const border = { type: 'way', id: 1, center: { lat: 49, lon: 6 }, tags: { name: 'Frontière' } };
    const client = {
      readJson: ({ body = '' }: { readonly body?: string }) => {
        asked.push(/ISO3166-1"="(..)"/u.exec(new URLSearchParams(body).get('data') ?? '')?.[1] ?? '');
        return Promise.resolve(answer([border, { type: 'node', id: 2 }]));
      },
    };
    const { date, places } = await downloadMapPlaces({ directory, client, ...quiet }, ['LU', 'FR']);
    expect([date, asked]).toEqual(['2026-12-28', ['LU', 'FR']]);
    expect(places).toEqual([
      { type: 'way', id: 1, lat: 49, lon: 6, tags: { name: 'Frontière' }, country: 'LU' },
    ]);
    await downloadMapPlaces({ directory, client, ...quiet }, ['LU', 'FR']);
    expect(asked).toHaveLength(2);
    expect(readFileSync(join(directory, 'LU.json'), 'utf8')).toContain('Frontière');
  });

  it('une réponse coupée par le serveur est une erreur, pas un pays sans église', async () => {
    const client = { readJson: () => Promise.resolve(answer([], { remark: 'runtime error: timed out' })) };
    await expect(downloadMapPlaces({ directory, client, ...quiet }, ['LU'])).rejects.toThrow('timed out');
  });
});

describe('createPoliteClient', () => {
  const createClient = (statuses: number[]) => {
    const waits: number[] = [];
    const sent: { url: string; init: RequestInit }[] = [];
    let running = 0;
    let most = 0;
    const client = createPoliteClient({
      report: () => undefined,
      pauseMs: 7,
      wait: (delay) => Promise.resolve(void waits.push(delay)),
      fetch: async (url, init) => {
        sent.push({ url, init });
        most = Math.max(most, ++running);
        await Promise.resolve();
        running--;
        const status = statuses.shift() ?? 200;
        const headers: Record<string, string> = status === 429 ? { 'retry-after': '60' } : {};
        return new Response(JSON.stringify([status]), { status, headers });
      },
    });
    return { client, waits, sent, countMost: () => most };
  };

  it('attend ce que le serveur demande, puis réessaie', async () => {
    const { client, waits } = createClient([429, 503]);
    expect(await client.readJson({ url: 'https://api.example/a' })).toEqual([200]);
    expect(waits).toEqual([7, 60_000, 7, 10_000, 7]);
  });

  it('donne aussi une page telle quelle, sans la lire', async () => {
    const { client, sent } = createClient([]);
    expect(await client.readText({ url: 'https://site.example/page' })).toBe('[200]');
    expect(sent[0]?.init.headers).toMatchObject({ accept: 'text/html' });
  });

  it('n’envoie qu’une requête à la fois, sous un nom générique', async () => {
    const { client, sent, countMost } = createClient([]);
    const urls = ['a', 'b', 'c'].map((name) => `https://api.example/${name}`);
    await Promise.all(urls.map((url) => client.readJson({ url })));
    expect([countMost(), sent.map(({ url }) => url)]).toEqual([1, urls]);
    expect(sent[0]?.init.headers).toEqual({ 'user-agent': USER_AGENT, accept: 'application/json' });
  });

  it('une adresse fausse n’est pas redemandée', async () => {
    const { client, sent } = createClient([404]);
    await expect(client.readJson({ url: 'https://api.example/a' })).rejects.toThrow('réponse 404');
    expect(sent).toHaveLength(1);
  });
});
