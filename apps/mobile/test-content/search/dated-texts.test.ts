// Du résultat à la page : un texte daté par la recherche se lit dans la messe qu'elle ouvre. De la
// Septuagésime au temps pascal, où le trait puis l'alléluia prennent la place du graduel.
// Exige content/build/public.sqlite ; pas FTS5. Aucun texte de la base n'est recopié ici.
import { existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { afterAll, expect, test } from 'vitest';
import { DEFAULT_ENGINE_SETTINGS } from '@vigilia/liturgy-engine';
import { parseMarkup, textOf } from '@vigilia/text-markup';
import { createOpenContent } from '../../src/content/open-content.ts';
import { createAppEngine } from '../../src/liturgy/engine.ts';
import { joinRuns } from '../../src/prayer-text/line-breaker.ts';
import { DEFAULT_SETTINGS } from '../../src/preferences/settings.ts';
import { buildMassPage, type MassPage, type MassPageBlock } from '../../src/screens/mass/mass-page.ts';
import { createFormularyDates, listComingDates, type FormularyDates } from '../../src/search/date-of-file.ts';
import { normalizeForMatch } from '../../src/search/fold.ts';
import type { MassOccurrence } from '../../src/search/types.ts';
import { createNodeConnection } from '../../test/node-connection.ts';

const PUBLIC_DATABASE_PATH = fileURLToPath(
  new URL('../../../../content/build/public.sqlite', import.meta.url),
);
if (!existsSync(PUBLIC_DATABASE_PATH)) {
  throw new Error(`Base publique absente : ${PUBLIC_DATABASE_PATH}. Lancez d'abord : npm run contenu`);
}
const database = new DatabaseSync(PUBLIC_DATABASE_PATH, { readOnly: true });
const content = createOpenContent(createNodeConnection(database), 'public.sqlite');
afterAll(() => content.close());
const engine = createAppEngine(content.data, content.texts, DEFAULT_ENGINE_SETTINGS);

/** Du trait du 2 février aux alléluias des 10 et 27 avril : les cas où un texte daté manquait. */
const FIRST_DATE = '2027-02-01';
const LAST_DATE = '2027-04-30';
const SLOW_TEST_MS = 120_000;

/** Titres et en-têtes : la composition les consulte, la page ne les montre pas. */
const HEADER_SECTIONS = ['Name', 'Officium', 'Rank', 'Rule'];
/** Plus court, un morceau se trouverait n'importe où dans la page. */
const MINIMUM_LETTERS = 25;

const readPage = (date: string, massNumber: number): MassPage =>
  buildMassPage(engine.ordinary(date, massNumber), content.texts, DEFAULT_SETTINGS);

function readShownText(block: MassPageBlock): string {
  if ('runs' in block) return joinRuns(block.runs);
  if (block.kind === 'stanza') return block.lines.map(({ runs }) => joinRuns(runs)).join(' ');
  return 'text' in block ? block.text : '';
}

/** Lettres seules : ni la ponctuation, ni les signes, ni les coupures de ligne ne comptent. */
const readLetters = (text: string) => normalizeForMatch(text).replace(/\P{L}/gu, '');

/**
 * Morceaux d'un texte de la base que la page doit montrer. Ce que le jour décide n'en est pas : un nom
 * (« N. »), l'alléluia entre parenthèses, la phrase d'une préface entre astérisques, les quelques mots d'une
 * ligne sous condition (« ~ » la joint à sa voisine : chaque ligne reste donc à part).
 */
const listFixedPieces = (text: string): readonly string[] =>
  parseMarkup(text.replace(/\*[^*\n]*\*/gu, 'N.').replace(/~$/gmu, ''), {
    domain: 'missa',
    parentheses: 'said',
  })
    .flatMap((block) => textOf(block).split(/\([^)]*\)|\bN\./u))
    .map(readLetters)
    .filter((letters) => letters.length > MINIMUM_LETTERS);

/** Jours de la plage, avec leurs textes. */
function readDates(): FormularyDates {
  const dates = createFormularyDates();
  for (const date of listComingDates(FIRST_DATE).filter((day) => day <= LAST_DATE)) {
    for (const mass of engine.plan(date).masses)
      dates.addMass(date, mass, engine.mass(date, mass.massNumber));
  }
  return dates;
}

/** Textes de la base qui ont un jour, avec la messe que la recherche ouvre. */
function listDatedTexts() {
  const dates = readDates();
  return content.rows
    .all("SELECT domain, file, section, variant_condition, content FROM texts WHERE language = 'la'")
    .flatMap((row) => {
      const [file, section] = [String(row.file), String(row.section)];
      const domain = row.domain === 'horas' ? ('horas' as const) : ('missa' as const);
      const variantCondition = String(row.variant_condition);
      const occurrence = dates.find({ domain, file, section, variantCondition });
      if (occurrence === null || HEADER_SECTIONS.includes(section)) return [];
      const name = `${occurrence.date}, ${domain}/${file} [${section}] « ${variantCondition} »`;
      return [{ name, occurrence, pieces: listFixedPieces(String(row.content)) }];
    });
}

test('chaque texte daté est dans la page qu’il ouvre', { timeout: SLOW_TEST_MS }, () => {
  const pages = new Map<string, string>();
  const readPageLetters = ({ date, massNumber }: MassOccurrence): string => {
    const key = `${date}/${massNumber}`;
    const letters =
      pages.get(key) ?? readLetters(readPage(date, massNumber).blocks.map(readShownText).join(' '));
    pages.set(key, letters);
    return letters;
  };
  const datedTexts = listDatedTexts();
  const missing = datedTexts.filter(({ occurrence, pieces }) =>
    pieces.some((piece) => !readPageLetters(occurrence).includes(piece)),
  );
  expect(missing.map(({ name }) => name)).toEqual([]);
  expect(datedTexts.length).toBeGreaterThan(500);
});

test.each([
  ['2027-02-02', 'Sancti/02-02', 'Tractus'],
  ['2027-04-10', 'Commune/C10Pasc', 'GradualeP'],
  ['2027-04-27', 'Commune/C5a', 'GradualeP'],
])('%s : le graduel n’a pour source que le texte montré', (date, file, section) => {
  const gradual = readPage(date, 1).parts.find(({ key }) => key === 'gradual');
  expect(gradual?.sources.map((source) => [source.file, source.section])).toEqual([[file, section]]);
});
