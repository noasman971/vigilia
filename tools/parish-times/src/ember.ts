/**
 * La liste des églises et l'adresse de leur site, prises dans l'annuaire d'Ember (https://ember.dpgu.me/developers/), qui permet d'en
 * garder un miroir avec la mention « Mass times from Ember ». On n'en garde ni téléphone, ni courriel, ni nom de personne.
 */
import { isExcluded } from './address.ts';
import { linkSite } from './site-links.ts';
import type { Store } from './store.ts';
import { nameAgent } from './visitor.ts';

const API = 'https://ember-mass-times.dpgu.workers.dev/churches/index';
const PAGE_SIZE = '1000';
const TRIES = 5;
const TIMEOUT_MS = 90_000;
const SETTING = 'ember';

/** Ce que l'on lit d'une fiche d'Ember. */
export type EmberChurch = {
  readonly id: string;
  readonly name: string;
  readonly longName?: string | null;
  readonly institute?: string | null;
  readonly address?: string | null;
  readonly city?: string | null;
  readonly region?: string | null;
  readonly countryCode?: string | null;
  readonly timezone?: string | null;
  readonly url?: string | null;
  readonly lat: number;
  readonly lng: number;
  readonly services?: readonly { readonly kind: string }[] | null;
  readonly texts?: readonly { readonly kind: string }[] | null;
  readonly links?: readonly { readonly kind: string; readonly url: string }[] | null;
};

type EmberPage = {
  readonly churches: readonly EmberChurch[];
  readonly removed?: readonly (string | { readonly id: string })[];
  readonly next?: string | null;
  readonly asOf: string;
};

export type DirectoryCount = { churches: number; sites: number };

const hasConfessions = ({ services, texts }: EmberChurch): boolean =>
  [...(services ?? []), ...(texts ?? [])].some(({ kind }) => kind === 'confession');

function keepPlace(store: Store, church: EmberChurch): string {
  const id = `ember:${church.id}`;
  store.run(
    `INSERT INTO places (id, name, address, town, region, country, lat, lon, zone, origin, is_wanted)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET
       name = excluded.name, address = excluded.address, town = excluded.town, region = excluded.region, lat = excluded.lat,
       lon = excluded.lon, zone = excluded.zone, is_wanted = excluded.is_wanted`,
    ...[id, church.longName ?? church.name, church.address ?? '', church.city ?? '', church.region ?? ''],
    ...[church.countryCode ?? '', church.lat, church.lng, church.timezone ?? '', church.url ?? ''],
    hasConfessions(church) ? 0 : 1,
  );
  return id;
}

/** Range un paquet d'églises. Une adresse mise à la main, ou trouvée chez le diocèse, n'est jamais remplacée. */
export function keepChurches(store: Store, churches: readonly EmberChurch[]): DirectoryCount {
  const count = { churches: 0, sites: 0 };
  store.together(() => {
    for (const church of churches) {
      if (isExcluded(church.name, church.longName, church.institute)) continue;
      const id = keepPlace(store, church);
      count.churches++;
      const site = church.links?.find(({ kind }) => kind === 'website');
      const isKept = store.find(
        "SELECT 1 FROM site_places WHERE place = ? AND origin IN ('main', 'diocese')",
        id,
      );
      if (site === undefined || isKept !== undefined) continue;
      store.run('DELETE FROM site_places WHERE place = ?', id);
      if (linkSite(store, id, site.url, 'ember') !== null) count.sites++;
    }
  });
  return count;
}

async function fetchPage(url: URL, contact: string): Promise<EmberPage> {
  let reason = 'réseau';
  for (let attempt = 1; attempt <= TRIES; attempt++) {
    try {
      const response = await fetch(url, {
        headers: { 'user-agent': nameAgent(contact) },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (response.ok) return (await response.json()) as EmberPage;
      reason = String(response.status);
    } catch {
      // On réessaie : l'annuaire est long, une coupure ne doit pas tout perdre.
    }
    await new Promise((resolve) => setTimeout(resolve, 3000 * attempt));
  }
  throw new Error(`annuaire d’Ember injoignable (${reason})`);
}

export type DirectoryOptions = { readonly contact: string; readonly report?: (line: string) => void };

/** Tout la première fois, seulement ce qui a changé ensuite. */
export async function readEmber(
  store: Store,
  { contact, report }: DirectoryOptions,
): Promise<DirectoryCount> {
  const since = store.readSetting(SETTING);
  const total = { churches: 0, sites: 0 };
  let asOf = '';
  let after: string | null = '';
  while (after !== null) {
    const url = new URL(API);
    url.search = new URLSearchParams({
      ...{ full: '1', limit: PAGE_SIZE },
      ...(after === '' ? {} : { after }),
      ...(since === '' ? {} : { changedSince: since }),
    }).toString();
    const page = await fetchPage(url, contact);
    const count = keepChurches(store, page.churches);
    total.churches += count.churches;
    total.sites += count.sites;
    if (asOf === '') asOf = page.asOf;
    for (const one of page.removed ?? [])
      store.run('DELETE FROM site_places WHERE place = ?', `ember:${typeof one === 'string' ? one : one.id}`);
    report?.(`Ember : ${total.churches} églises, ${total.sites} sites`);
    after = page.next ?? null;
  }
  store.writeSetting(SETTING, asOf);
  return total;
}
