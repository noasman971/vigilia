/**
 * Noms des parties dans la recherche, sur la base publique : chaque texte dit à une messe de l'année a le
 * sien. Exige content/build/public.sqlite (`npm run contenu`).
 */
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createTextLookup, readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase } from '@vigilia/content-reader/node';
import { DEFAULT_ENGINE_SETTINGS, type TextSource } from '@vigilia/liturgy-engine';
import { afterAll, expect, test } from 'vitest';
import { addDays } from '../../src/liturgy/day-view.ts';
import { createAppEngine } from '../../src/liturgy/engine.ts';
import { nameSection } from '../../src/screens/search/section-names.ts';

const DATABASE_PATH = fileURLToPath(new URL('../../../../content/build/public.sqlite', import.meta.url));
if (!existsSync(DATABASE_PATH)) {
  throw new Error(`Base publique absente : ${DATABASE_PATH}. Lancer d'abord « npm run contenu ».`);
}
const FIRST_DAY = '2026-11-29';
const YEAR_LENGTH = 366;
/** Une année de messes composées : quelques secondes, plus sur un poste chargé. */
const YEAR_TIMEOUT = 120_000;

const database = openContentDatabase(DATABASE_PATH);
const data = readCalendarData(database.rows);
const engine = createAppEngine(data, createTextLookup(database.rows), DEFAULT_ENGINE_SETTINGS);
afterAll(() => database.close());

/** En-têtes lus par la composition, et prières qui reviennent partout : la recherche ne les date pas. */
const isDatedText = ({ file, section }: TextSource) =>
  file !== 'Ordo/Prayers' && !/^(?:Rule|Name|Officium|Rank)/.test(section);

/** Noms latins gardés tels quels, comme dans un missel. */
const LATIN_NAMES = ['Communicantes', 'Hanc igitur'];

test(
  'chaque texte dit à la messe a un nom français, ou l’un des deux noms latins d’usage',
  () => {
    const unnamed = new Set<string>();
    let checkedCount = 0;
    for (let index = 0; index < YEAR_LENGTH; index += 1) {
      const date = addDays(FIRST_DAY, index);
      for (const { massNumber } of engine.plan(date).masses) {
        const { prelude, sections, postMissam } = engine.mass(date, massNumber);
        const sources = [prelude, ...sections, postMissam].flatMap((part) => part?.sources ?? []);
        for (const source of sources.filter(isDatedText)) {
          const name = nameSection(source);
          checkedCount += 1;
          const isNamed = name?.language === 'fr' || LATIN_NAMES.includes(name?.text ?? '');
          if (!isNamed) unnamed.add(`${source.file} [${source.section}]`);
        }
      }
    }
    expect([...unnamed]).toEqual([]);
    expect(checkedCount).toBeGreaterThan(YEAR_LENGTH);
  },
  YEAR_TIMEOUT,
);
