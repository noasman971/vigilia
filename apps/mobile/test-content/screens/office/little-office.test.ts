// Le Petit Office de la Sainte Vierge tel que l'écran le prépare, avec la vraie base : chaque heure est entière, chaque
// partie a son nom, aucun texte ne manque sans que la page le dise. Exige content/build/public.sqlite.
import { existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, test } from 'vitest';
import { DEFAULT_ENGINE_SETTINGS, OFFICE_HOURS } from '@vigilia/liturgy-engine';
import { createOpenContent } from '../../../src/content/open-content.ts';
import { createAppEngine } from '../../../src/liturgy/engine.ts';
import { DEFAULT_SETTINGS } from '../../../src/preferences/settings.ts';
import { readHourContent } from '../../../src/screens/office/hour-content.ts';
import { createNodeConnection } from '../../../test/node-connection.ts';

const PUBLIC_DATABASE_PATH = fileURLToPath(
  new URL('../../../../../content/build/public.sqlite', import.meta.url),
);
if (!existsSync(PUBLIC_DATABASE_PATH)) {
  throw new Error(`Base publique absente : ${PUBLIC_DATABASE_PATH}. Lancez d'abord : npm run contenu`);
}
const database = new DatabaseSync(PUBLIC_DATABASE_PATH, { readOnly: true });
const content = createOpenContent(createNodeConnection(database), 'public.sqlite');
afterAll(() => content.close());

const engine = createAppEngine(content.data, content.texts, DEFAULT_ENGINE_SETTINGS);

/** Un jour de chaque temps : Avent, Noël, après l'Épiphanie, Carême, Jours saints, Pâques, Pentecôte, une fête de la Vierge. */
const DATES = [
  ...['2026-11-29', '2026-12-23', '2026-12-25', '2026-01-20', '2026-02-02', '2026-02-18', '2026-04-03'],
  ...['2026-04-05', '2026-05-06', '2026-05-24', '2026-07-14', '2026-08-15', '2026-11-02'],
];

describe.each(DATES)('le %s', (date) => {
  test.each(OFFICE_HOURS)('%s', { timeout: 60_000 }, (hour) => {
    const ready = readHourContent(
      { engine, ...content },
      { date, hour, book: 'little-office' },
      DEFAULT_SETTINGS,
    );
    if (ready.status === 'failed') throw new Error(ready.detail);
    const { heading, page } = ready;
    expect(heading).toMatchObject({ date, hour, book: 'little-office', office: null });
    expect(engine.littleOfficeHour(date, hour).parts.filter(({ isAssembled }) => !isAssembled)).toEqual([]);
    expect(page.blocks.filter(({ kind }) => kind === 'missing').map(({ id }) => id)).toEqual([]);
    const parts = page.marks.filter(({ parentId }) => parentId === null);
    expect(parts.filter(({ titleLanguage }) => titleLanguage !== 'fr')).toEqual([]);
    const titles = parts.map(({ title }) => title);
    expect(titles[0]).toBe('Début');
    expect(titles).toEqual(expect.arrayContaining(['Hymne', 'Oraison', 'Conclusion']));
    expect(new Set(titles).size).toBe(titles.length);
  });
});
