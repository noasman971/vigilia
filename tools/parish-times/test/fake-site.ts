/** Un faux site, sur cette machine, pour jouer une visite entière. */
import { createServer, type IncomingHttpHeaders, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { onTestFinished } from 'vitest';
import { Store } from '../src/store.ts';

type Page = string | Uint8Array | ((response: ServerResponse, headers: IncomingHttpHeaders) => void);

export type FakeSite = {
  readonly base: string;
  readonly host: string;
  readonly pages: Record<string, Page>;
  readonly asked: string[];
  readonly agents: Set<string>;
};

export async function openSite(pages: Record<string, Page>): Promise<FakeSite> {
  const asked: string[] = [];
  const agents = new Set<string>();
  const server = createServer((request, response) => {
    asked.push(request.url ?? '');
    agents.add(request.headers['user-agent'] ?? '');
    const page = pages[request.url ?? ''];
    if (typeof page === 'function') return page(response, request.headers);
    const type = page instanceof Uint8Array ? 'application/pdf' : 'text/html; charset=utf-8';
    response.writeHead(page === undefined ? 404 : 200, {
      'content-type': type,
      ...(page instanceof Uint8Array ? { 'last-modified': new Date().toUTCString() } : {}),
    });
    response.end(page);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  onTestFinished(() => void server.close());
  const host = `127.0.0.1:${(server.address() as AddressInfo).port}`;
  return { base: `http://${host}`, host, pages, asked, agents };
}

export const redirectTo =
  (address: string): Page =>
  (response) => {
    response.writeHead(301, { location: address });
    response.end();
  };

export const answerWith =
  (status: number, body = ''): Page =>
  (response) => {
    response.writeHead(status);
    response.end(body);
  };

export const describeConfessions = (text: string): string => `<h2>Confessions</h2><p>${text}</p>`;

export function addPlace(store: Store, id: string, name = 'Saint-Test', lat = 46, address = ''): void {
  store.run(
    `INSERT INTO places (id, name, town, country, lat, lon, zone, address) VALUES (?, ?, 'Joliette', 'CA', ?, -73, 'America/Toronto', ?)`,
    ...[id, name, lat, address],
  );
}

export const OPTIONS = { contact: 'https://exemple.test/contact', isLocal: true };
export const SATURDAY = 64;
export const SUNDAY = 1;
