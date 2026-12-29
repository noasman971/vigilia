/**
 * Petit serveur de la page de relecture. Il n'écoute que sur le poste (127.0.0.1), ne demande rien au réseau, et refuse
 * ce qui ne vient pas de sa propre page : un autre site ouvert dans le navigateur ne peut ni lire ni écrire les relectures.
 */
import { readFileSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { stripTypeScriptTypes } from 'node:module';
import { fileURLToPath } from 'node:url';
import * as z from 'zod';
import type { Desk } from './desk.ts';

const HOST = '127.0.0.1';
const MAX_BODY_BYTES = 1_000_000;

const PAGE = new URL('./page/', import.meta.url);
const FONTS = new URL('../../../apps/mobile/assets/fonts/', import.meta.url);

type Served = { readonly file: URL; readonly type: string };
const script = (name: string): Served => ({
  file: new URL(name, PAGE),
  type: 'text/javascript; charset=utf-8',
});
const font = (name: string): Served => ({ file: new URL(name, FONTS), type: 'font/ttf' });

/** Tout ce que le serveur donne, par son adresse exacte. */
const FILES: ReadonlyMap<string, Served> = new Map([
  ['/', { file: new URL('index.html', PAGE), type: 'text/html; charset=utf-8' }],
  ['/page.css', { file: new URL('page.css', PAGE), type: 'text/css; charset=utf-8' }],
  ['/page.ts', script('page.ts')],
  ['/page-logic.ts', script('page-logic.ts')],
  ['/regular.ttf', font('EBGaramond_400Regular.ttf')],
  ['/italic.ttf', font('EBGaramond_400Regular_Italic.ttf')],
  ['/semibold.ttf', font('EBGaramond_600SemiBold.ttf')],
]);

const SAFETY_HEADERS = {
  'content-security-policy':
    "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; connect-src 'self'; " +
    "base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'x-content-type-options': 'nosniff',
  'cross-origin-resource-policy': 'same-origin',
  'referrer-policy': 'no-referrer',
  'cache-control': 'no-store',
};

const placeSchema = z.strictObject({ key: z.string() });
const signed = { key: z.string(), reviewer: z.string() };
const decisionSchema = z.discriminatedUnion('decision', [
  z.strictObject({ ...signed, decision: z.literal('accepted') }),
  z.strictObject({ ...signed, decision: z.literal('withdrawn') }),
  z.strictObject({ ...signed, decision: z.literal('corrected'), corrected: z.string() }),
]);

/** Refus d'une demande, avec son code HTTP. */
class Refusal extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function sendJson(response: ServerResponse, status: number, value: unknown): void {
  response.writeHead(status, { ...SAFETY_HEADERS, 'content-type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(value));
}

function sendFile(response: ServerResponse, { file, type }: Served): void {
  const content = readFileSync(fileURLToPath(file));
  const body = type.startsWith('text/javascript') ? stripTypeScriptTypes(content.toString('utf8')) : content;
  response.writeHead(200, { ...SAFETY_HEADERS, 'content-type': type });
  response.end(body);
}

/** Refuse un autre nom de machine (un nom de domaine peut mener au poste) et une page d'une autre origine. */
function refuseStrangers({ method, headers }: IncomingMessage, ownHost: string): void {
  if (headers.host !== ownHost) throw new Refusal(403, 'Adresse refusée.');
  if (headers.origin !== undefined && headers.origin !== `http://${ownHost}`)
    throw new Refusal(403, 'Origine refusée.');
  if (method === 'POST' && headers['content-type'] !== 'application/json')
    throw new Refusal(415, 'Du JSON est attendu.');
}

async function readBody<T>(request: IncomingMessage, schema: z.ZodType<T>): Promise<T> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request as AsyncIterable<Buffer>) {
    size += chunk.length;
    // On lit jusqu'au bout sans rien garder : couper la connexion cacherait la réponse à la page.
    if (size <= MAX_BODY_BYTES) chunks.push(chunk);
  }
  if (size > MAX_BODY_BYTES) throw new Refusal(413, 'Texte trop long.');
  try {
    return schema.parse(JSON.parse(Buffer.concat(chunks).toString('utf8')));
  } catch {
    throw new Refusal(400, 'Demande illisible.');
  }
}

async function answer(request: IncomingMessage, response: ServerResponse, desk: Desk): Promise<void> {
  const route = `${request.method} ${request.url}`;
  if (route === 'GET /api/serie') return sendJson(response, 200, desk.describe());
  if (route === 'POST /api/decision') {
    const { key, ...asked } = await readBody(request, decisionSchema);
    return sendJson(response, 200, desk.decide(key, asked));
  }
  if (route === 'POST /api/reprise') {
    desk.keepPlace((await readBody(request, placeSchema)).key);
    response.writeHead(204, SAFETY_HEADERS).end();
    return;
  }
  const served = request.method === 'GET' ? FILES.get(request.url ?? '') : undefined;
  if (served === undefined) throw new Refusal(404, 'Page inconnue.');
  sendFile(response, served);
}

export interface RunningServer {
  /** Adresse de la page. */
  readonly url: string;
  close(): Promise<void>;
}

/** Démarre le serveur sur un port libre du poste. */
export async function startServer(desk: Desk): Promise<RunningServer> {
  let ownHost = '';
  const server = createServer((request, response) => {
    const work = async (): Promise<void> => {
      refuseStrangers(request, ownHost);
      await answer(request, response, desk);
    };
    work().catch((error: unknown) => {
      const message = error instanceof Error ? error.message : 'Erreur inconnue.';
      sendJson(response, error instanceof Refusal ? error.status : 400, { message });
    });
  });
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, HOST, resolve);
  });
  ownHost = `${HOST}:${(server.address() as AddressInfo).port}`;
  return {
    url: `http://${ownHost}/`,
    close: () =>
      new Promise((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections();
      }),
  };
}
