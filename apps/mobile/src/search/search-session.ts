/**
 * Vie de l'index dans l'app : préparé pour la base ouverte, refait s'il ne répond plus. Hors de React, pour
 * n'en garder qu'un seul ouvert et se tester sans lui.
 *
 * Les erreurs ne sont ni notées ni montrées : celles de SQLite peuvent citer ce que la personne cherche.
 */
import type { SqlRows } from '@vigilia/content-reader';
import { openSearchIndex, readContentPath, removeSearchIndex } from './build-index.ts';
import type { SearchQuery } from './query.ts';
import { searchTexts, type SearchSource } from './search.ts';
import type { SearchDatabase, SearchFolder, SearchOutcome } from './types.ts';

export type IndexStatus = 'preparing' | 'ready' | 'unavailable';

export type SearchSession = {
  getStatus(): IndexStatus;
  /** @returns De quoi se désabonner. */
  subscribe(listener: () => void): () => void;
  /** Prépare l'index de cette base ; celui d'avant est fermé. */
  open(content: SqlRows): void;
  /** Ferme l'index, ou arrête sa construction. */
  close(): void;
  /** Efface l'index et le refait. */
  retry(): void;
  /**
   * @param signal Recherche abandonnée : elle ne lit plus rien.
   * @returns `null` si elle est abandonnée, ou si l'index n'est pas prêt, a été fermé entre-temps, ou ne répond plus.
   */
  search(
    query: SearchQuery,
    source: Omit<SearchSource, 'database'>,
    signal?: StopSignal,
  ): Promise<SearchOutcome | null>;
};

type StopSignal = { readonly aborted: boolean };
const STILL_WANTED: StopSignal = { aborted: false };

/** La même base, qui ne répond plus à une recherche abandonnée. */
const serveWhileWanted = (database: SearchDatabase, signal: StopSignal): SearchDatabase => ({
  execute: (sql) => database.execute(sql),
  all: async (sql, parameters) => {
    if (signal.aborted) throw new Error('Recherche abandonnée.');
    return database.all(sql, parameters);
  },
  close: () => database.close(),
});

/** Index d'une base : en construction, puis ouvert. `aborted` arrête la construction. */
type Attempt = { readonly content: SqlRows; aborted: boolean; database: SearchDatabase | null };

export function createSearchSession(folder: SearchFolder): SearchSession {
  let status: IndexStatus = 'preparing';
  let current: Attempt | null = null;
  let queue: Promise<unknown> = Promise.resolve();
  const listeners = new Set<() => void>();

  const publish = (next: IndexStatus) => {
    status = next;
    for (const listener of listeners) listener();
  };
  /** Un travail à la fois sur le dossier. Une fermeture ou un ménage manqué se refait au suivant. */
  const enqueue = (work: () => Promise<void> | void) => {
    queue = queue.then(work).catch(() => undefined);
  };
  const release = (attempt: Attempt) => {
    attempt.aborted = true;
    enqueue(() => attempt.database?.close());
  };
  const fail = (attempt: Attempt) => {
    if (attempt.aborted) return;
    release(attempt);
    // Abîmé peut-être : le garder ferait échouer aussi le prochain démarrage.
    enqueue(() => removeSearchIndex(folder));
    publish('unavailable');
  };
  const prepare = async (attempt: Attempt) => {
    if (attempt.aborted) return;
    try {
      const contentPath = readContentPath(attempt.content);
      attempt.database = await openSearchIndex({ folder, contentPath, signal: attempt });
      if (!attempt.aborted) publish('ready');
    } catch {
      fail(attempt);
    }
  };
  const open = (content: SqlRows) => {
    if (current !== null) release(current);
    const attempt: Attempt = { content, aborted: false, database: null };
    current = attempt;
    publish('preparing');
    enqueue(() => prepare(attempt));
  };

  return {
    getStatus: () => status,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    open,
    close() {
      if (current !== null) release(current);
      current = null;
      publish('preparing');
    },
    retry() {
      if (current !== null) open(current.content);
    },
    async search(query, source, signal = STILL_WANTED) {
      const attempt = current;
      if (attempt === null || attempt.database === null || attempt.aborted) return null;
      try {
        const database = serveWhileWanted(attempt.database, signal);
        const outcome = await searchTexts(query, { ...source, database });
        return attempt.aborted || signal.aborted ? null : outcome;
      } catch {
        // Abandonnée, elle ne dit rien de l'index.
        if (!signal.aborted) fail(attempt);
        return null;
      }
    },
  };
}
