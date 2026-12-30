/**
 * Dit, pour chaque jour d'une période, l'évangile de la messe et la méditation que l'app y montrerait : à lancer avant d'écrire un mois.
 * Lit la base publique (`npm run contenu`) et la bibliothèque d'essai (`npm run contenu:bibliotheque -- --prive`), sans rien écrire.
 * Sans bibliothèque, tout est à écrire.
 *
 * Usage, depuis la racine : npm run contenu:lectio -- --mois 2027-02, ou --from 2026-12-28 --to 2027-01-03. Code 2 : période illisible.
 */
import { existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { createTextLookup, readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase } from '@vigilia/content-reader/node';
import type { DayMeditation } from '@vigilia/content-schema';
import { parseEngineSettings } from '@vigilia/liturgy-engine';
import { DAY_LECTIO_BIBLE, readDayMeditations } from '../src/companion/day-meditations.ts';
import type { Library } from '../src/library/library-types.ts';
import { createAppEngine } from '../src/liturgy/engine.ts';
import { listLectioDays, readPeriod, renderLectioDays, type Period } from './lectio-calendar.ts';

const at = (path: string) => fileURLToPath(new URL(`../../../content/${path}`, import.meta.url));
const TEXTS = at('build/public.sqlite');
const LIBRARY = at('private/bibliotheque.sqlite');

/** Méditations de la bibliothèque d'essai, lues comme l'app les lit : une méditation à trous n'y est pas. */
function readMeditations(): readonly DayMeditation[] {
  if (!existsSync(LIBRARY)) {
    console.error(`Pas de bibliothèque d’essai (${LIBRARY}) : tout est à écrire.`);
    return [];
  }
  const database = new DatabaseSync(LIBRARY, { readOnly: true });
  try {
    const read = database.prepare('SELECT content FROM documents WHERE name = ?');
    const library: Pick<Library, 'bibles' | 'readDocument'> = {
      bibles: [{ id: DAY_LECTIO_BIBLE }] as unknown as Library['bibles'],
      readDocument: (name) => JSON.parse(String(read.get(name)?.content ?? 'null')) as unknown,
    };
    return readDayMeditations(library as Library);
  } finally {
    database.close();
  }
}

function showPeriod(period: Period): void {
  const texts = openContentDatabase(TEXTS);
  try {
    const engine = createAppEngine(
      readCalendarData(texts.rows),
      createTextLookup(texts.rows),
      parseEngineSettings({}),
    );
    for (const line of renderLectioDays(listLectioDays(engine, readMeditations(), period))) console.log(line);
  } finally {
    texts.close();
  }
}

const period = readPeriod(process.argv.slice(2));
if (period === null) {
  console.error('Période attendue : --mois 2027-02, ou --from 2026-12-28 --to 2027-01-03.');
  process.exitCode = 2;
} else showPeriod(period);
