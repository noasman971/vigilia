/** La page pour ajouter une paroisse et corriger un horaire. Elle n'écoute que cet ordinateur. */
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { correctTimes, forgetCorrection } from './corrections.ts';
import { exportTimes, readSiteTimes } from './export-times.ts';
import { visitAll } from './round.ts';
import { addSite, refuseSite } from './site-links.ts';
import type { SiteRow, Store } from './store.ts';
import { visitSite, type VisitOptions } from './visit.ts';

export const PORT = 4170;
const LONGEST_BODY = 100_000;
const SHOWN_SITES = 200;
const SHOWN_PLACES = 40;

type Body = Readonly<Record<string, unknown>>;
type Action = (body: Body) => unknown;

const read = (body: Body, name: string): string =>
  typeof body[name] === 'string' ? (body[name] as string) : '';

type Row = Readonly<Record<string, unknown>> & { readonly rules: string };
const openRules = <Kept extends Row>(row: Kept) => ({ ...row, rules: JSON.parse(row.rules) as unknown });

function describeSite(store: Store, site: SiteRow) {
  const places = store.list(
    `SELECT p.id, p.name, p.town FROM site_places s JOIN places p ON p.id = s.place WHERE s.host = ? ORDER BY p.name LIMIT ?`,
    ...[site.host, SHOWN_PLACES],
  );
  const mentions = store
    .list<Row & { readonly doubts: string }>(
      `SELECT m.page, m.text, m.rules, m.doubts FROM mentions m JOIN pages p ON p.url = m.page
       WHERE p.host = ? AND m.is_present ORDER BY m.id LIMIT ?`,
      ...[site.host, SHOWN_PLACES],
    )
    .map((mention) => ({ ...openRules(mention), doubts: JSON.parse(mention.doubts) as unknown }));
  return { ...site, places, mentions };
}

function describeAll(store: Store) {
  const count = (table: 'places' | 'sites') =>
    store.find<{ n: number }>(`SELECT count(*) AS n FROM ${table}`)?.n ?? 0;
  return {
    ...{ places: count('places'), count: count('sites') },
    published: exportTimes(store).churches.filter(({ rules }) => rules.length > 0).length,
    corrections: store
      .list<Row>(
        'SELECT c.*, p.name, p.town FROM corrections c JOIN places p ON p.id = c.place ORDER BY c.made_at DESC',
      )
      .map(openRules),
    sites: store
      .list<SiteRow>('SELECT * FROM sites ORDER BY visited_at DESC, host LIMIT ?', SHOWN_SITES)
      .map((site) => describeSite(store, site)),
  };
}

function searchPlaces(store: Store, text: string): unknown[] {
  const words = text.trim().split(/\s+/u).filter(Boolean).slice(0, 5);
  if (words.length === 0) return [];
  const filter = words.map(() => "(name || ' ' || town) LIKE ?").join(' AND ');
  return store.list(
    `SELECT id, name, town FROM places WHERE id = ? OR (${filter}) ORDER BY name LIMIT ?`,
    ...[text.trim(), ...words.map((word) => `%${word}%`), SHOWN_PLACES],
  );
}

function readTimes(store: Store, place: string) {
  const correction = store.find<{ rules: string }>('SELECT rules FROM corrections WHERE place = ?', place);
  return {
    rules: correction
      ? (JSON.parse(correction.rules) as unknown)
      : (readSiteTimes(store).get(place)?.rules ?? []),
  };
}

/** Une seule visite à la fois : deux tournées ensemble iraient deux fois trop vite chez les mêmes sites. */
function guardVisits() {
  let isBusy = false;
  return async <Result>(work: () => Promise<Result>): Promise<Result> => {
    if (isBusy) throw new Error('Une visite est déjà en cours.');
    isBusy = true;
    try {
      return await work();
    } finally {
      isBusy = false;
    }
  };
}

function listActions(store: Store, options: VisitOptions): ReadonlyMap<string, Action> {
  const guard = guardVisits();
  const visitEverything = async () => {
    const reports = [...(await visitAll(store, options)).values()];
    return { sites: reports.length, published: reports.reduce((sum, { published }) => sum + published, 0) };
  };
  return new Map<string, Action>([
    ['state', () => describeAll(store)],
    ['search', (body) => searchPlaces(store, read(body, 'text'))],
    ['times', (body) => readTimes(store, read(body, 'place'))],
    ['site', (body) => ({ host: addSite(store, read(body, 'place'), read(body, 'address')) })],
    ['refuse', (body) => refuseSite(store, read(body, 'host'), body['isRefused'] !== false)],
    [
      'correct',
      (body) =>
        correctTimes(store, {
          ...{ place: read(body, 'place'), rules: body['rules'] },
          ...{ note: read(body, 'note'), proof: read(body, 'proof') },
        }),
    ],
    ['forget', (body) => forgetCorrection(store, read(body, 'place'))],
    ['visit', (body) => guard(() => visitSite(store, read(body, 'host'), options))],
    ['round', () => guard(visitEverything)],
  ]);
}

function reply(response: ServerResponse, status: number, body: string, type = 'application/json'): void {
  response.writeHead(status, {
    ...{ 'content-type': `${type}; charset=utf-8`, 'cache-control': 'no-store' },
    ...{ 'x-frame-options': 'DENY', 'x-content-type-options': 'nosniff' },
  });
  response.end(body);
}

const refuse = (response: ServerResponse, status: number, message: string): void =>
  reply(response, status, JSON.stringify({ error: message }));

async function readBody(request: IncomingMessage): Promise<Body> {
  let text = '';
  for await (const chunk of request) {
    text += String(chunk);
    if (text.length > LONGEST_BODY) throw new Error('trop long');
  }
  return JSON.parse(text === '' ? '{}' : text) as Body;
}

export type ToolOptions = VisitOptions & {
  readonly port?: number;
  /** Appelé après chaque décision : correction, refus, site ajouté. */
  readonly onDecision?: () => void;
};
/** Actions qui changent ce qu'une personne a décidé. */
const DECISIONS = new Set(['site', 'refuse', 'correct', 'forget']);

export async function openTool(store: Store, options: ToolOptions): Promise<Server> {
  const { port = PORT, onDecision } = options;
  const token = randomBytes(18).toString('hex');
  const page = readFileSync(new URL('./page.html', import.meta.url), 'utf8').replace('__TOKEN__', token);
  const actions = listActions(store, options);
  const answer = async (request: IncomingMessage, response: ServerResponse): Promise<void> => {
    // Une autre page du navigateur ne peut pas parler à l'outil : ni par un faux nom, ni sans le jeton de la page.
    if (!/^(127\.0\.0\.1|localhost):\d+$/u.test(request.headers.host ?? ''))
      return refuse(response, 403, 'refusé');
    if (request.method === 'GET' && request.url === '/') return reply(response, 200, page, 'text/html');
    const name = /^\/api\/(\w+)$/u.exec(request.url ?? '')?.[1] ?? '';
    const action = request.method === 'POST' ? actions.get(name) : undefined;
    if (action === undefined) return refuse(response, 404, 'inconnu');
    if (request.headers['x-token'] !== token) return refuse(response, 403, 'Rechargez la page.');
    try {
      const result = (await action(await readBody(request))) ?? {};
      if (DECISIONS.has(name)) onDecision?.();
      reply(response, 200, JSON.stringify(result));
    } catch (error) {
      refuse(response, 400, error instanceof Error ? error.message : String(error));
    }
  };
  const server = createServer((request, response) => void answer(request, response));
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });
  return server;
}
