/** La base de l'outil : un horaire y garde toujours sa source, et le jour où on l'a revu sur le site. */
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import type { Site, SitePlace } from './types.ts';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS places (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, address TEXT NOT NULL DEFAULT '', town TEXT NOT NULL DEFAULT '',
  region TEXT NOT NULL DEFAULT '', country TEXT NOT NULL DEFAULT '', lat REAL, lon REAL, zone TEXT NOT NULL DEFAULT '',
  origin TEXT NOT NULL DEFAULT '',
  is_wanted INTEGER NOT NULL DEFAULT 1 -- 0 : ses confessions sont déjà connues ailleurs
);
CREATE TABLE IF NOT EXISTS sites (
  host TEXT PRIMARY KEY, start TEXT NOT NULL, is_diocese INTEGER NOT NULL DEFAULT 0,
  refused_at TEXT NOT NULL DEFAULT '', pause REAL NOT NULL DEFAULT 2, visited_at TEXT NOT NULL DEFAULT '',
  state TEXT NOT NULL DEFAULT '', listed_at TEXT NOT NULL DEFAULT '' -- dernière lecture de sa liste de paroisses
);
-- page : celle de cette église sur un site partagé ; vide : le site entier. origin : d'où vient l'adresse.
CREATE TABLE IF NOT EXISTS site_places (
  host TEXT NOT NULL REFERENCES sites(host), place TEXT NOT NULL REFERENCES places(id), page TEXT NOT NULL DEFAULT '',
  origin TEXT NOT NULL DEFAULT '', PRIMARY KEY (host, place)
);
CREATE INDEX IF NOT EXISTS site_places_by_place ON site_places(place);
CREATE TABLE IF NOT EXISTS pages (
  url TEXT PRIMARY KEY, host TEXT NOT NULL REFERENCES sites(host), etag TEXT NOT NULL DEFAULT '',
  modified TEXT NOT NULL DEFAULT '', read_at TEXT NOT NULL DEFAULT '', state TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS pages_by_host ON pages(host);
-- doubts vide : l'horaire sort seul. Sinon l'app renvoie au site.
CREATE TABLE IF NOT EXISTS mentions (
  id INTEGER PRIMARY KEY, page TEXT NOT NULL REFERENCES pages(url), fingerprint TEXT NOT NULL, heading TEXT NOT NULL DEFAULT '',
  text TEXT NOT NULL, rules TEXT NOT NULL, doubts TEXT NOT NULL DEFAULT '[]', is_present INTEGER NOT NULL DEFAULT 1,
  appeared_at TEXT NOT NULL, seen_at TEXT NOT NULL, UNIQUE (page, fingerprint)
);
-- Une correction remplace ce que dit le site. against : ce que le site disait ce jour-là.
CREATE TABLE IF NOT EXISTS corrections (
  place TEXT PRIMARY KEY REFERENCES places(id), rules TEXT NOT NULL, note TEXT NOT NULL DEFAULT '',
  proof TEXT NOT NULL, against TEXT NOT NULL, made_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS settings (name TEXT PRIMARY KEY, value TEXT NOT NULL);
`;

/** À augmenter quand l'outil lit autrement : les pages inchangées sont alors relues une fois en entier. */
const READING = '1';

export class Store {
  readonly database: DatabaseSync;

  constructor(path: string) {
    this.database = new DatabaseSync(path);
    this.database.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA foreign_keys = ON');
    this.database.exec(SCHEMA);
    if (this.readSetting('reading') === READING) return;
    this.run("UPDATE pages SET etag = '', modified = ''");
    this.writeSetting('reading', READING);
  }

  /** Lignes d'une requête. Le type est celui des colonnes demandées : à l'appelant de l'écrire juste. */
  list<Row>(sql: string, ...values: SQLInputValue[]): Row[] {
    return this.database.prepare(sql).all(...values) as unknown as Row[];
  }

  find<Row>(sql: string, ...values: SQLInputValue[]): Row | undefined {
    return this.database.prepare(sql).get(...values) as unknown as Row | undefined;
  }

  /** @returns le nombre de lignes changées. */
  run(sql: string, ...values: SQLInputValue[]): number {
    return Number(this.database.prepare(sql).run(...values).changes);
  }

  /** Tout, ou rien. */
  together<Result>(work: () => Result): Result {
    this.database.exec('BEGIN');
    try {
      const result = work();
      this.database.exec('COMMIT');
      return result;
    } catch (error) {
      this.database.exec('ROLLBACK');
      throw error;
    }
  }

  readSetting(name: string): string {
    return this.find<{ value: string }>('SELECT value FROM settings WHERE name = ?', name)?.value ?? '';
  }

  writeSetting(name: string, value: string): void {
    this.run('INSERT OR REPLACE INTO settings VALUES (?, ?)', name, value);
  }
}

export const readNow = (): string => new Date().toISOString();

type PlaceRow = Omit<SitePlace, 'isWanted' | 'isGuessed'> & {
  readonly is_wanted: number;
  readonly origin: string;
};

export function listSitePlaces(store: Store, host: string): SitePlace[] {
  return store
    .list<PlaceRow>(
      `SELECT p.id, p.name, p.address, p.town, p.lat, p.lon, s.page, s.origin, p.is_wanted FROM site_places s
       JOIN places p ON p.id = s.place WHERE s.host = ? ORDER BY p.id`,
      host,
    )
    .map(({ is_wanted: isWanted, origin, ...place }) => ({
      ...place,
      isWanted: isWanted === 1,
      isGuessed: origin === 'diocese',
    }));
}

export type SiteRow = {
  readonly host: string;
  readonly start: string;
  readonly is_diocese: number;
  readonly refused_at: string;
  readonly pause: number;
  readonly visited_at: string;
  readonly state: string;
};

export function readSite(store: Store, host: string): (Site & { readonly refusedAt: string }) | null {
  const row = store.find<SiteRow>('SELECT * FROM sites WHERE host = ?', host);
  if (row === undefined) return null;
  const { start, pause, refused_at: refusedAt } = row;
  return {
    host,
    start,
    pause,
    refusedAt,
    isDiocese: row.is_diocese === 1,
    places: listSitePlaces(store, host),
  };
}
