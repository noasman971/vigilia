/** Listes entières de Confessio, page par page. Chaque page est gardée aussitôt : un arrêt ne fait rien refaire. */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import * as z from 'zod';
import { CONFESSIO_LISTS, readRows, type ConfessioListName, type ConfessioRows } from './confessio-rows.ts';
import type { PoliteClient } from './polite-client.ts';

export const CONFESSIO_API = 'https://confessio.fr/api';
/** Le plus que l'API donne d'un coup. */
const PAGE_SIZE = 100;
/** Un téléchargement interrompu se reprend dans la journée ; plus vieux, il repart de zéro. */
const RESUME_MS = 24 * 3_600_000;

const pageSchema = z.object({
  /** Lignes reçues ; moins de cent : la liste est finie. */
  received: z.number(),
  ignored: z.number(),
  rows: z.array(z.unknown()),
});

export type ConfessioDownload = {
  /** Moment où le téléchargement a commencé : l'app demandera ce qui a changé depuis. */
  readonly startedAt: string;
  readonly rows: ConfessioRows;
};

export type DownloadPlace = {
  /** Pages gardées, dans .cache/ : jamais dans Git. */
  readonly directory: string;
  readonly client: PoliteClient;
  readonly now: () => Date;
  readonly report: (line: string) => void;
};

function writeJson(path: string, value: unknown): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(value));
}

/** Début du téléchargement en cours, ou d'un nouveau. */
function openDownload({ directory, now }: DownloadPlace): string {
  const path = join(directory, 'started.json');
  const known = existsSync(path)
    ? z.object({ startedAt: z.iso.datetime() }).safeParse(JSON.parse(readFileSync(path, 'utf8')))
    : null;
  const startedAt = known?.data?.startedAt;
  if (startedAt !== undefined && now().getTime() - Date.parse(startedAt) < RESUME_MS) return startedAt;
  rmSync(directory, { recursive: true, force: true });
  const fresh = now().toISOString();
  writeJson(path, { startedAt: fresh });
  return fresh;
}

async function readPage(place: DownloadPlace, name: ConfessioListName, offset: number) {
  const path = join(place.directory, name, `${String(offset).padStart(6, '0')}.json`);
  if (existsSync(path)) return pageSchema.parse(JSON.parse(readFileSync(path, 'utf8')));
  const url = `${CONFESSIO_API}/${name}?limit=${PAGE_SIZE}&offset=${offset}`;
  const received = await place.client.readJson({ url });
  const { rows, ignored } = readRows(name, received);
  const page = { received: (received as readonly unknown[]).length, ignored, rows: [...rows] };
  writeJson(path, page);
  return page;
}

async function readList(place: DownloadPlace, name: ConfessioListName): Promise<unknown[]> {
  const rows = new Map<string, unknown>();
  let ignored = 0;
  let received = 0;
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const page = await readPage(place, name, offset);
    received += page.received;
    ignored += page.ignored;
    for (const row of page.rows) rows.set((row as { readonly uuid: string }).uuid, row);
    if (offset > 0 && offset % (50 * PAGE_SIZE) === 0) place.report(`${name} : ${received} lignes…`);
    if (page.received < PAGE_SIZE) break;
  }
  place.report(
    `${name} : ${received} lignes, ${rows.size} gardées, ${ignored} mal formées, ` +
      `${received - ignored - rows.size} données deux fois.`,
  );
  return [...rows.values()];
}

/** Télécharge les quatre listes, ou reprend un téléchargement interrompu. */
export async function downloadConfessio(place: DownloadPlace): Promise<ConfessioDownload> {
  const startedAt = openDownload(place);
  const rows: Partial<Record<ConfessioListName, unknown[]>> = {};
  for (const name of Object.keys(CONFESSIO_LISTS) as ConfessioListName[]) {
    rows[name] = await readList(place, name);
  }
  // Chaque ligne est passée par `readRows` avant d'être gardée.
  return { startedAt, rows: rows as unknown as ConfessioRows };
}
