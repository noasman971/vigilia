// Traits sans leur graduel : la liste de l'app est-elle celle de la base ? Exige content/build/public.sqlite.
import { existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import {
  computeEasterDate,
  DEFAULT_ENGINE_SETTINGS,
  formatCivilDate,
  type TextSource,
} from '@vigilia/liturgy-engine';
import { afterAll, expect, test } from 'vitest';
import { createOpenContent } from '../../../src/content/open-content.ts';
import { addDays } from '../../../src/liturgy/day-view.ts';
import { createAppEngine } from '../../../src/liturgy/engine.ts';
import { DEFAULT_SETTINGS } from '../../../src/preferences/settings.ts';
import { LONE_TRACT_FILES } from '../../../src/screens/mass/lone-tracts.ts';
import { buildMassPage } from '../../../src/screens/mass/mass-page.ts';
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

/** De la Septuagésime à Pâques, en jours. */
const SEPTUAGESIMA_LENGTH = 63;

const listDays = (year: number): string[] => {
  const easter = formatCivilDate(computeEasterDate(year));
  return Array.from({ length: SEPTUAGESIMA_LENGTH }, (_, index) =>
    addDays(easter, index - SEPTUAGESIMA_LENGTH),
  );
};

/** Traits lus de 2020 à 2050, par fichier. */
function listReadTracts(): Map<string, TextSource> {
  const tracts = new Map<string, TextSource>();
  for (let year = 2020; year <= 2050; year++) {
    for (const date of listDays(year)) {
      for (const { massNumber } of engine.plan(date).masses) {
        const sources = engine.mass(date, massNumber).sections.flatMap((section) => section.sources);
        for (const source of sources.filter(({ section }) => section === 'Tractus'))
          tracts.set(`${source.domain}/${source.file}`, source);
      }
    }
  }
  return tracts;
}

/** Mots priés, sans référence, signe ni accent : les deux sections n'ont pas toujours les mêmes accents. */
const listPrayedWords = (text: string): readonly string[] =>
  text
    .split('\n')
    .filter((line) => !/^\s*[!_$&@]/.test(line))
    .join(' ')
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replaceAll('j', 'i')
    .match(/\p{L}{2,}/gu) ?? [];

const readSection = ({ domain, file }: TextSource, section: string): string | null =>
  content.texts.findVariants(domain, file, section, 'la')[0]?.text ?? null;

test('chaque trait lu contient le début du graduel de son fichier, sauf les deux de la liste', () => {
  const tracts = [...listReadTracts().values()];
  expect(tracts.length).toBeGreaterThan(20);
  const lone = tracts.filter((source) => {
    const gradual = readSection(source, 'Graduale');
    // Le 25 mars n'a pas de `[Graduale]` : rien à comparer.
    if (gradual === null) return false;
    const opening = listPrayedWords(gradual).slice(0, 5).join(' ');
    expect(opening, source.file).not.toBe('');
    return !listPrayedWords(readSection(source, 'Tractus') ?? '')
      .join(' ')
      .includes(opening);
  });
  expect(lone.map(({ domain, file }) => `${domain}/${file}`).sort()).toEqual(
    LONE_TRACT_FILES.map((file) => `missa/${file}`),
  );
}, 120_000);

test('la page le dit au-dessus du trait, ces jours-là seulement', () => {
  const readGradual = (date: string) =>
    buildMassPage(engine.ordinary(date, 1), content.texts, DEFAULT_SETTINGS).blocks.filter(
      ({ partId }) => partId === 'gradual',
    );
  for (const date of ['2027-01-27', '2029-01-31']) {
    const [title, missing, next] = readGradual(date);
    expect(title?.isPartTitle, date).toBe(true);
    expect(missing, date).toMatchObject({ kind: 'missing', name: 'Graduel' });
    expect(next?.kind, date).toBe('reference');
  }
  // La même fête avant la Septuagésime a son graduel entier.
  for (const date of ['2026-01-27', '2026-01-31', '2027-02-02'])
    expect(
      readGradual(date).some(({ kind }) => kind === 'missing'),
      date,
    ).toBe(false);
});
