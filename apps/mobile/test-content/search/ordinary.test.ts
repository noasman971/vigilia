// Recherche dans l'ordinaire de la messe, sur la base publique : la prière se trouve, et la page s'ouvre à elle.
// Exige content/build/public.sqlite ; pas FTS5. Aucun texte de la base n'est recopié ici, hors les quelques
// mots cherchés.
import { existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, test, vi } from 'vitest';
import { DEFAULT_ENGINE_SETTINGS } from '@vigilia/liturgy-engine';
import { createOpenContent } from '../../src/content/open-content.ts';
import { addDays } from '../../src/liturgy/day-view.ts';
import { createAppEngine } from '../../src/liturgy/engine.ts';
import { joinRuns } from '../../src/prayer-text/line-breaker.ts';
import { DEFAULT_SETTINGS } from '../../src/preferences/settings.ts';
import { buildMassPage, type MassPage, type MassPageBlock } from '../../src/screens/mass/mass-page.ts';
import { findRequestedBlock } from '../../src/screens/mass/requested-place.ts';
import type { MassAddress } from '../../src/screens/mass/mass-place.ts';
import { listOrdinaryPrayers } from '../../src/screens/search/ordinary-prayers.ts';
import {
  findTodayMass,
  listWitnessMasses,
  prepareOrdinary,
} from '../../src/screens/search/prepare-ordinary.ts';
import {
  createOrdinaryIndex,
  indexPrayer,
  searchOrdinary,
  type OrdinaryIndex,
} from '../../src/search/ordinary.ts';
import { listWords, parseSearchQuery } from '../../src/search/query.ts';
import type { MassOccurrence, OrdinaryResult } from '../../src/search/types.ts';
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

/** Mercredi de l'Avent : ni Gloria, ni Credo ce jour-là. */
const TODAY = '2026-12-23';
const NEXT_SUNDAY = '2026-12-27';
const ALL_SOULS = '2027-11-02';
const EASTER = '2027-03-28';
const HOLY_THURSDAY = '2027-03-25';
/** Préparer un jour compose six ou sept messes : plus de 5 s vues, le délai de Vitest, sur un poste chargé. */
vi.setConfig({ testTimeout: 60_000 });
/** Un parcours d'une année compose environ quatre-vingts messes. */
const YEAR_TEST_MS = 300_000;

const prepare = async (today: string): Promise<OrdinaryIndex> => {
  const sources = { engine, texts: content.texts, names: {} };
  const index = await prepareOrdinary(sources, findTodayMass(engine, today, null), { aborted: false });
  if (index === null) throw new Error('Préparation arrêtée.');
  return index;
};
const indexes = new Map<string, Promise<OrdinaryIndex>>();
const ask = (typed: string, index: OrdinaryIndex) => {
  const query = parseSearchQuery(typed);
  if (query === null) throw new Error('Requête attendue.');
  return searchOrdinary(query, index);
};
const search = async (typed: string, today = TODAY): Promise<readonly OrdinaryResult[]> => {
  const index = indexes.get(today) ?? prepare(today);
  indexes.set(today, index);
  const { inOrder, scattered } = ask(typed, await index);
  return [...inOrder, ...scattered];
};
const describePlace = ({ part, occurrence }: OrdinaryResult) => `${part}, ${occurrence.date}`;

describe('la première réponse est la prière', () => {
  test.each([
    ['unde et memores', 'canon', TODAY],
    ['munda cor meum', 'gospel', TODAY],
    ['quam oblationem', 'canon', TODAY],
    ['suscipe sancte pater', 'offertory', TODAY],
    ['pater noster', 'communion-preparation', TODAY],
    ['hoc est enim corpus', 'canon', TODAY],
    ['domine non sum dignus', 'communion-preparation', TODAY],
    ['joann 1 1', 'last-gospel', TODAY],
    ['salve regina', 'leonine-prayers', TODAY],
    // La croix coupe ces mots sur la page.
    ['benedictam adscriptam ratam', 'canon', TODAY],
    ['per ipsum et cum ipso', 'canon', TODAY],
    ['gloria in excelsis', 'gloria', NEXT_SUNDAY],
    ['credo in unum', 'creed', NEXT_SUNDAY],
    ['dona eis requiem', 'communion-preparation', ALL_SOULS],
    ['requiescant in pace', 'conclusion', ALL_SOULS],
    // Après l'Évangile : la page les montre avec le propre, elles sont pourtant de toute messe.
    ['laus tibi christe', 'gospel', TODAY],
    ['per evangelica dicta', 'gospel', TODAY],
    // Dites peu de jours par an.
    ['ite missa est alleluia', 'conclusion', EASTER],
    ['incensum istud a te benedictum', 'offertory', HOLY_THURSDAY],
    ['dirigatur domine oratio mea', 'offertory', HOLY_THURSDAY],
    ['ab illo benedicaris', 'incensation', HOLY_THURSDAY],
    ['benedicamus domino', 'conclusion', HOLY_THURSDAY],
  ])('« %s » : %s, %s', async (typed, part, date) => {
    const [first] = await search(typed);
    expect(first === undefined ? null : describePlace(first)).toBe(`${part}, ${date}`);
    expect(first?.excerpt.some(({ isMatch }) => isMatch)).toBe(true);
  });
});

// Des dimanches sans Gloria, une semaine sans psaume 42 : le jour le plus proche qui les dit répond.
test.each([
  ['2026-12-14', 'gloria in excelsis deo', 'gloria', '2026-12-21'],
  ['2027-02-14', 'gloria in excelsis deo', 'gloria', '2027-02-22'],
  ['2027-02-17', 'gloria in excelsis deo', 'gloria', '2027-02-22'],
  ['2027-02-17', 'credo in unum', 'creed', '2027-02-21'],
  ['2027-03-15', 'judica me deus', 'foot-of-the-altar', '2027-03-19'],
  ['2027-03-20', 'quare tristis es', 'foot-of-the-altar', EASTER],
])('le %s, « %s » : %s, %s', async (today, typed, part, date) => {
  const [first] = await search(typed, today);
  expect(first === undefined ? null : describePlace(first)).toBe(`${part}, ${date}`);
});

/** Ce que la messe d'un jour quelconque peut ne pas dire, et la partie où une autre le dit. */
const PRAYERS_OF_SOME_DAYS = [
  ['gloria in excelsis deo', 'gloria'],
  ['credo in unum', 'creed'],
  ['judica me deus', 'foot-of-the-altar'],
  ['quare tristis es', 'foot-of-the-altar'],
  ['lavabo inter innocentes', 'offertory'],
  ['communicantes et memoriam', 'canon'],
  ['hanc igitur oblationem', 'canon'],
  ['unde et memores', 'canon'],
  ['domine jesu christe qui dixisti', 'communion-preparation'],
  ['benedicat vos omnipotens', 'conclusion'],
  ['in principio erat verbum', 'last-gospel'],
  ['salve regina', 'leonine-prayers'],
  ['per evangelica dicta', 'gospel'],
  ['dona eis requiem', 'communion-preparation'],
  ['requiescant in pace', 'conclusion'],
  ['ite missa est alleluia', 'conclusion'],
  ['benedicamus domino', 'conclusion'],
  ['incensum istud', 'offertory'],
  ['ab illo benedicaris', 'incensation'],
  ['pax tecum', 'communion-preparation'],
] as const;

/** Prières ci-dessus qu'une messe dit. */
function listSaidPrayers({ date, massNumber }: MassAddress): ReadonlySet<string> {
  const occurrence = { date, massNumber, role: 'ordinary' } as const;
  const options = { occurrence, texts: content.texts, names: {} };
  const prayers = listOrdinaryPrayers(engine.ordinary(date, massNumber), options);
  const index = createOrdinaryIndex(prayers.map(indexPrayer));
  const isSaid = ([typed, part]: (typeof PRAYERS_OF_SOME_DAYS)[number]) =>
    ask(typed, index).inOrder.some((result) => result.part === part);
  return new Set(PRAYERS_OF_SOME_DAYS.filter(isSaid).map(([typed]) => typed));
}

test(
  'chaque jour de l’année, les autres messes témoins répondent pour tout ce que la sienne ne dit pas',
  async () => {
    const read = new Map<string, ReadonlySet<string>>();
    const listSaid = (mass: MassAddress): ReadonlySet<string> => {
      const key = `${mass.date}|${mass.massNumber}`;
      const said = read.get(key) ?? listSaidPrayers(mass);
      read.set(key, said);
      return said;
    };
    const missing: string[] = [];
    for (let day = 0; day < 365; day += 1) {
      const today = addDays('2026-12-01', day);
      const masses = await listWitnessMasses(engine, findTodayMass(engine, today, null), { aborted: false });
      // Sans la messe du jour : elle ne peut que répondre de plus, et il faudrait en composer 365. Le Jeudi saint,
      // elle compte : elle est elle-même témoin.
      const others = (masses ?? []).filter(({ date }) => date !== today || date === HOLY_THURSDAY);
      const said = others.map(listSaid);
      for (const [typed] of PRAYERS_OF_SOME_DAYS)
        if (!said.some((prayers) => prayers.has(typed))) missing.push(`${today} ${typed}`);
    }
    expect(missing).toEqual([]);
  },
  YEAR_TEST_MS,
);

test.each([
  'rorate caeli',
  'puer natus est',
  'vere dignum et justum',
  'sacerdos junctis manibus',
  'xylophonum',
])('« %s » n’est pas de l’ordinaire : un propre, une préface, une rubrique, un mot absent', async (typed) => {
  expect(await search(typed)).toEqual([]);
});

test('la même prière ne sort qu’une fois ; les formes des Défunts s’ajoutent', async () => {
  expect(await search('unde et memores')).toHaveLength(1);
  expect(await search('dominus vobiscum')).toHaveLength(1);
  expect((await search('agnus dei qui tollis')).map(describePlace)).toEqual([
    `communion-preparation, ${TODAY}`,
    `communion-preparation, ${ALL_SOULS}`,
    `gloria, ${NEXT_SUNDAY}`,
  ]);
});

test.each(['2027-03-26', '2027-03-27'])('%s n’a pas d’ordinaire : Pâques répond', async (today) => {
  expect((await search('unde et memores', today)).map(describePlace)).toEqual([`canon, ${EASTER}`]);
});

// Le Communicantes de Noël et de son octave est un propre : l'index le donne, l'ordinaire vient des Défunts.
test('à Noël, une autre messe répond pour la prière que le jour remplace', async () => {
  expect((await search('communicantes', '2026-12-25')).map(describePlace)).toEqual([`canon, ${ALL_SOULS}`]);
});

function readShownText(block: MassPageBlock): string {
  if ('runs' in block) return joinRuns(block.runs);
  if (block.kind === 'stanza') return block.lines.map(({ runs }) => joinRuns(runs)).join(' ');
  return 'text' in block ? block.text : '';
}
/** « tuis (vel meis) » : la page montre les deux mots, la recherche n'en lit qu'un. */
const readLetters = (text: string) => listWords(text.replace(/\([^)]*\)/g, '')).join('');

test('un jour à plusieurs messes, celle que la personne suivait répond', async () => {
  const sources = { engine, texts: content.texts, names: {} };
  const list = async (followed: number | null) => {
    const mass = findTodayMass(engine, '2026-12-25', followed);
    const index = await prepareOrdinary(sources, mass, { aborted: false });
    return ask('unde et memores', index ?? []).inOrder.map(({ occurrence }) => occurrence);
  };
  const occurrence = { date: '2026-12-25', role: 'ordinary' };
  expect(await list(null)).toEqual([{ ...occurrence, massNumber: 1 }]);
  expect(await list(3)).toEqual([{ ...occurrence, massNumber: 3 }]);
});

test.each([TODAY, HOLY_THURSDAY, EASTER, '2027-05-16'])(
  '%s : chaque ligne cherchée est dans le bloc où la page s’ouvre',
  async (today) => {
    const pages = new Map<string, MassPage>();
    const readPage = ({ date, massNumber }: MassOccurrence): MassPage => {
      const settings = { ...DEFAULT_SETTINGS, showRubrics: false };
      const key = `${date}|${massNumber}`;
      const page =
        pages.get(key) ?? buildMassPage(engine.ordinary(date, massNumber), content.texts, settings);
      pages.set(key, page);
      return page;
    };
    const lines = (await prepare(today)).flatMap(({ part, occurrence, lines: said }) =>
      said.map((line) => ({ ...line, part, page: readPage(occurrence) })),
    );
    const lost = lines.filter(({ text, rank, part, page }) => {
      const block = page.blocks.find(({ id }) => id === findRequestedBlock(page, { part, rank }));
      return block === undefined || !readLetters(readShownText(block)).includes(readLetters(text));
    });
    expect(lost.map(({ part, rank }) => `${part} ${rank}`)).toEqual([]);
    expect(lines.length).toBeGreaterThan(100);
  },
);
