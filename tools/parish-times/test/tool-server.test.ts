import type { AddressInfo } from 'node:net';
import { expect, it, onTestFinished } from 'vitest';
import { addSite } from '../src/site-links.ts';
import { Store } from '../src/store.ts';
import { openTool } from '../src/tool-server.ts';
import { addPlace, SATURDAY } from './fake-site.ts';

it('la page s’ouvre, corrige, et refuse toute autre page', async () => {
  const store = new Store(':memory:');
  addPlace(store, 'x:1');
  addSite(store, 'x:1', 'https://paroisse.example/');
  let decisions = 0;
  const server = await openTool(store, { contact: 'x', port: 0, onDecision: () => decisions++ });
  onTestFinished(() => void server.close());
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const page = await (await fetch(base)).text();
  const token = /'x-token': '(\w+)'/u.exec(page)?.[1] ?? '';
  const call = async (action: string, body: object = {}, own = token) => {
    const response = await fetch(`${base}/api/${action}`, {
      ...{ method: 'POST', headers: { 'x-token': own }, body: JSON.stringify(body) },
    });
    return { status: response.status, body: (await response.json()) as unknown };
  };
  expect((await call('state', {}, 'faux')).status).toBe(403);
  expect((await call('search', { text: 'joliette' })).body).toMatchObject([{ id: 'x:1' }]);
  const correction = { place: 'x:1', rules: [[SATURDAY, 960, 1020, 0]], proof: 'appel' };
  expect((await call('correct', correction)).status).toBe(200);
  expect((await call('correct', { ...correction, proof: '' })).status).toBe(400);
  expect((await call('state')).body).toMatchObject({ published: 1, corrections: [{ place: 'x:1' }] });
  expect((await call('times', { place: 'x:1' })).body).toEqual({ rules: correction.rules });
  expect((await call('refuse', { host: 'paroisse.example', isRefused: true })).status).toBe(200);
  expect((await call('inconnu')).status).toBe(404);
  expect(decisions, 'la correction et le refus').toBe(2);
});
