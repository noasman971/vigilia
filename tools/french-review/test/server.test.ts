import { request } from 'node:http';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { SeriesView } from '../src/contract.ts';
import { openDesk } from '../src/desk.ts';
import type { ReviewFiles } from '../src/review-files.ts';
import type { Review } from '../src/reviews.ts';
import { keyOfText } from '../src/series.ts';
import { startServer, type RunningServer } from '../src/server.ts';
import { FILLER_LATIN, fillerSeries, fillerSource, fillerText } from './support/filler.ts';

const text = fillerText('Oratio');
const key = keyOfText(text);
const accept = { key, reviewer: 'Relectrice d’essai', decision: 'accepted' };

let reviews: Review[];
let place: string | null;
let server: RunningServer;

beforeEach(async () => {
  reviews = [];
  place = null;
  const files: ReviewFiles = {
    readReviews: () => reviews,
    addReview: (review) => void reviews.push(review),
    readPlace: () => place,
    keepPlace: (kept) => void (place = kept),
  };
  const today = () => '2026-12-29';
  const parts = {
    series: fillerSeries([text]),
    source: fillerSource,
    latinOf: () => FILLER_LATIN,
    files,
    today,
  };
  server = await startServer(openDesk(parts));
});
afterEach(() => server.close());

const post = (path: string, body: unknown, headers: Record<string, string> = {}): Promise<Response> =>
  fetch(new URL(path, server.url), {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });

/** `fetch` refuse de changer « Host » : la demande se fait à la main. */
const statusForHost = (host: string): Promise<number | undefined> =>
  new Promise((resolve, reject) => {
    request(server.url, { headers: { host } }, (response) => {
      response.resume();
      resolve(response.statusCode);
    })
      .on('error', reject)
      .end();
  });

describe('startServer', () => {
  it('n’écoute que sur le poste', () => {
    expect(new URL(server.url).hostname).toBe('127.0.0.1');
  });

  it('donne la série', async () => {
    const view = (await (await fetch(new URL('/api/serie', server.url))).json()) as SeriesView;
    expect(view.items.map((item) => item.key)).toEqual([key]);
  });

  it('note une décision et rend le texte tel qu’il est maintenant', async () => {
    const response = await post('/api/decision', accept);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ key, status: 'accepted' });
    expect(reviews).toHaveLength(1);
  });

  it('dit pourquoi une décision est refusée', async () => {
    const response = await post('/api/decision', { ...accept, reviewer: ' ' });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ message: expect.stringContaining('nom') });
    expect(reviews).toEqual([]);
  });

  it.each([{ ...accept, decision: 'published' }, { ...accept, decision: 'corrected' }, 'texte', null])(
    'refuse une demande mal faite : %j',
    async (body) => {
      expect((await post('/api/decision', body)).status).toBe(400);
      expect(reviews).toEqual([]);
    },
  );

  it('retient le texte ouvert', async () => {
    expect((await post('/api/reprise', { key })).status).toBe(204);
    expect(place).toBe(key);
  });

  it('refuse une page d’un autre site, qui voudrait écrire ici', async () => {
    expect((await post('/api/decision', accept, { origin: 'https://example.org' })).status).toBe(403);
    expect((await post('/api/decision', accept, { 'content-type': 'text/plain' })).status).toBe(415);
    expect(reviews).toEqual([]);
  });

  it('refuse un autre nom de machine, même s’il mène au poste', async () => {
    expect(await statusForHost('example.org')).toBe(403);
    expect(await statusForHost(new URL(server.url).host)).toBe(200);
  });

  it('refuse un envoi démesuré', async () => {
    const response = await post('/api/decision', {
      ...accept,
      decision: 'corrected',
      corrected: 'x'.repeat(2e6),
    });
    expect(response.status).toBe(413);
  });

  it('sert la page, son style, son code et ses polices, et rien d’autre', async () => {
    const page = await fetch(server.url);
    expect(page.headers.get('content-type')).toBe('text/html; charset=utf-8');
    const html = await page.text();
    const linked = [...html.matchAll(/(?:src|href)="(\/[^"]+)"/g)].map(([, path]) => path!);
    expect(linked.length).toBeGreaterThan(1);
    for (const path of linked) expect((await fetch(new URL(path, server.url))).status, path).toBe(200);
    for (const path of ['/package.json', '/..%2fpackage.json', '/src/cli.ts', '/api/autre'])
      expect((await fetch(new URL(path, server.url))).status, path).toBe(404);
  });

  it('rend du JavaScript, sans types', async () => {
    const response = await fetch(new URL('/page.ts', server.url));
    expect(response.headers.get('content-type')).toBe('text/javascript; charset=utf-8');
    expect(await response.text()).not.toContain('import type');
  });

  it('la page ne peut rien demander ailleurs', async () => {
    const policy = (await fetch(server.url)).headers.get('content-security-policy');
    expect(policy).toContain("default-src 'none'");
    expect(policy).toContain("connect-src 'self'");
    expect(policy).not.toContain('http');
  });
});
