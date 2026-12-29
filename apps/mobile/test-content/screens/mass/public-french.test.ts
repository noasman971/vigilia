// Le français public de la messe, posé sur de vraies messes avec les explications publiques, comme dans l'app : chaque texte sous
// son latin, canon compris.
// Exige content/build/public.sqlite.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { DEFAULT_ENGINE_SETTINGS } from '@vigilia/liturgy-engine';
import { afterAll, describe, expect, test } from 'vitest';
import { hasMassNotes, hasNotesOfKind, readMassWords } from '../../../src/companion/mass-words.ts';
import { createOpenContent } from '../../../src/content/open-content.ts';
import type { CanonPeople } from '../../../src/dioceses/canon-people.ts';
import type { Library } from '../../../src/library/library-types.ts';
import { createAppEngine, selectEngineSettings } from '../../../src/liturgy/engine.ts';
import { DEFAULT_SETTINGS, type AppSettings } from '../../../src/preferences/settings.ts';
import { readMissalGospel } from '../../../src/screens/gospel/companion-gospel-text.ts';
import { describeGospel } from '../../../src/screens/gospel/gospel-content.ts';
import { accompany } from '../../../src/screens/mass/accompany.ts';
import { keyOf, normalize } from '../../../src/screens/mass/companion-keys.ts';
import { buildMassBlocks } from '../../../src/screens/mass/mass-blocks.ts';
import { readMassContent } from '../../../src/screens/mass/mass-content.ts';
import { buildMassPage } from '../../../src/screens/mass/mass-page.ts';
import { createNodeConnection } from '../../../test/node-connection.ts';

const readRootPath = (path: string) => fileURLToPath(new URL(`../../../../../${path}`, import.meta.url));
const PUBLIC_DATABASE_PATH = readRootPath('content/build/public.sqlite');
if (!existsSync(PUBLIC_DATABASE_PATH)) {
  throw new Error(`Base publique absente : ${PUBLIC_DATABASE_PATH}. Lancez d'abord : npm run contenu`);
}
const database = new DatabaseSync(PUBLIC_DATABASE_PATH, { readOnly: true });
const content = createOpenContent(createNodeConnection(database), 'public.sqlite');
afterAll(() => content.close());
const engine = createAppEngine(content.data, content.texts, DEFAULT_ENGINE_SETTINGS);

/** Le document `mass/french`, comme la construction le réunit. */
const printed = Object.assign(
  {},
  ...['messe-paroissien-1905', 'messe-paroissien-1913', 'messe-caloen-1882'].flatMap((id) =>
    readdirSync(readRootPath(`content/bibliotheque/${id}`)).map(
      (name) =>
        (
          JSON.parse(readFileSync(readRootPath(`content/bibliotheque/${id}/${name}`), 'utf8')) as {
            parts: { 'mass/french': object };
          }
        ).parts['mass/french'],
    ),
  ),
) as Readonly<Record<string, object>>;
/** Explications de Dom Guéranger, avec leurs places. */
const { documents } = JSON.parse(
  readFileSync(readRootPath('content/bibliotheque/messe-gueranger/messe.json'), 'utf8'),
) as { documents: Readonly<Record<string, unknown>> };
const words = readMassWords({
  readDocument: (name: string): unknown => (name === 'mass/french' ? printed : (documents[name] ?? null)),
} as Library);

type Shown = { readonly partId: string; readonly kind: string; readonly text: string };

/** Une messe basse, en latin et en français : ses blocs, dans l'ordre. */
function readMass(
  date: string,
  massNumber = engine.plan(date).masses[0]?.massNumber ?? 1,
  language: 'both' | 'french' = 'both',
  names: Partial<CanonPeople> | null = null,
) {
  const named = { ...DEFAULT_SETTINGS, bishopFrench: null, ...names };
  const namedEngine =
    names === null ? engine : createAppEngine(content.data, content.texts, selectEngineSettings(named));
  const composed = namedEngine.ordinary(date, massNumber);
  const settings = {
    ...named,
    massForm: 'low',
    language,
    showExplanations: true,
    showEngravings: false,
  } as const;
  const page = buildMassPage(composed, content.texts, settings, true).blocks;
  const { blocks } = accompany(page, page, words, settings, 'white');
  const shown: readonly Shown[] = blocks.map((block) => ({
    partId: block.partId,
    kind: block.kind,
    text: JSON.stringify(block),
  }));
  const expected = page.flatMap(
    (block) => words.french[`${block.partId}|${keyOf(block)}`]?.flatMap((piece) => piece[1]?.[0] ?? []) ?? [],
  );
  return { page, shown, expected, french: shown.filter(({ kind }) => kind === 'french') };
}

/** La messe entière, comme l'écran la montre, gravures comprises. */
function readScreen(date: string, settings: Partial<AppSettings>) {
  const massNumber = engine.plan(date).masses[0]?.massNumber ?? 1;
  const request = { requestedDate: date, isToday: true, date, massNumber };
  const own = { ...DEFAULT_SETTINGS, ...settings };
  const mass = readMassContent({ ...content, engine }, request, own);
  if (mass.status !== 'ready') throw new Error(`${date} : page non prête.`);
  const { heading, page, companionAnchors: anchors } = mass;
  const companion = { anchors, words, settings: { ...own, bishopFrench: null } };
  return {
    page,
    ...buildMassBlocks({ heading, page, keepsPreviousVersion: false, showEngravings: true, companion }),
  };
}

/** Premier dimanche de l'Avent, Noël, Cendres, Pâques, Pentecôte, un dimanche après la Pentecôte, saint Pierre et saint Paul. */
const DATES = [
  ...['2026-11-29', '2026-12-25', '2027-02-10', '2027-03-28'],
  ...['2027-05-16', '2027-08-08', '2027-06-29'],
];

describe('le français public de la messe', () => {
  test('du français et des explications, sans geste ni consigne', () => {
    expect(Object.keys(words.french)).toHaveLength(Object.keys(printed).length);
    expect(hasMassNotes(words)).toBe(true);
    expect([hasNotesOfKind(words, 'g'), hasNotesOfKind(words, 's')]).toEqual([false, false]);
  });

  test.each(DATES)('%s : chaque texte des livres se montre, aucun ne se perd', (date) => {
    const { expected, french } = readMass(date);
    expect(expected.length).toBeGreaterThan(120);
    for (const text of expected) {
      expect(
        french.some((block) => block.text.includes(JSON.stringify(text).slice(1, 40))),
        text,
      ).toBe(true);
    }
  });

  test('l’introït de Pâques : l’antienne, puis son français', () => {
    const { shown } = readMass('2027-03-28');
    const introit = shown.filter(({ partId }) => partId === 'introit');
    const latin = introit.findIndex(({ text }) => text.includes('Resurréxi'));
    const french = introit.findIndex(
      ({ kind, text }) => kind === 'french' && text.includes('Je suis ressuscité'),
    );
    expect(latin).toBeGreaterThanOrEqual(0);
    expect(french).toBe(latin + 1);
  });

  test('l’Alléluia français se lit sous son latin, même quand une explication coupe le graduel', () => {
    const gradual = readMass('2027-08-08').shown.filter(({ partId }) => partId === 'gradual');
    const isAlone = ({ kind, text }: Shown) =>
      kind === 'french' && /"paragraphs":\["Alleluia, alleluia\.?"\]/u.test(text);
    const alone = gradual.findIndex(isAlone);
    expect(gradual[alone - 1]).toMatchObject({ kind: 'text' });
    expect(gradual[alone - 1]?.text).toMatch(/"spoken":"Allelúja, allelúja/u);
    const verse = gradual.find(({ kind, text }) => kind === 'french' && text.includes('se glorifiera'));
    expect(verse?.text).not.toMatch(/Alleluia/u);
  });

  test('une oraison sans français garde sa conclusion en latin', () => {
    // L'Assomption : son oraison date de 1951, après les livres. La mémoire du dimanche, elle, a tout son français.
    const { shown } = readMass('2027-08-15', undefined, 'french');
    const collect = shown.filter(({ partId }) => partId === 'collect');
    const latin = collect.findIndex(({ text }) => text.includes('Immaculátam'));
    expect(collect[latin]?.kind).toBe('dropCap');
    expect(collect[latin + 1]).toMatchObject({ kind: 'text' });
    expect(collect[latin + 1]?.text).toMatch(/Per eúndem Dóminum nostrum/u);
    expect(
      collect.filter(({ kind, text }) => kind === 'french' && /siècles des siècles/u.test(text)),
    ).toHaveLength(1);
  });

  test('le Jeudi saint au soir : l’évangile seul, sans le lavement des pieds', () => {
    const { blocks } = describeGospel(
      { engine, data: content.data, texts: content.texts },
      { date: '2027-03-25', askedMass: 2 },
      DEFAULT_SETTINGS,
    );
    const gospel = readMissalGospel(blocks, words);
    expect(gospel?.paragraphs).toHaveLength(1);
    expect(gospel?.paragraphs[0]).toMatch(/^Avant le jour de la Pâque/u);
  });

  test('le canon se lit en français, sauf les mots de 1962 sur saint Joseph', () => {
    const { shown } = readMass('2027-08-08', undefined, 'french');
    const canon = shown.filter(({ partId }) => partId === 'canon');
    const latin = canon.filter(({ kind }) => ['dropCap', 'text', 'signed', 'consecration'].includes(kind));
    expect(latin.map(({ text }) => (JSON.parse(text) as { spoken: string }).spoken)).toEqual([
      'sed et beáti Joseph, ejúsdem Vírginis Sponsi,',
    ]);
    const joseph = canon.indexOf(latin[0]!);
    expect(canon[joseph - 1]?.text).toMatch(/Mère de Dieu et de notre Seigneur Jésus-Christ\./u);
    expect(canon[joseph + 1]?.text).toMatch(/Et ensuite de vos bienheureux Apôtres/u);
  });

  // Un dimanche ordinaire, puis la Vigile pascale, dont le canon a ses clés à elle.
  test.each(['2027-08-08', '2027-03-27'])(
    '%s : le pape et l’évêque nommés, le canon garde son français',
    (date) => {
      const bishopName = { accusative: 'Nomen', ablative: 'Nómine' };
      const read = (names: Partial<CanonPeople>) =>
        readMass(date, undefined, 'both', names).french.filter(({ text }) => text.includes('notre Pape'));
      const [named, ...others] = read({ bishopName });
      expect(others).toEqual([]);
      expect(named?.text).toMatch(/notre Pape, Léon,.*notre Évêque, N\./u);
      const latin = readMass(date, undefined, 'both', { bishopName })
        .shown.map(({ text }) => text)
        .join('');
      expect(latin).toMatch(/Papa nostro.{0,120}Leone.{0,200}Antístite nostro.{0,120}Nómine/u);
      // Un autre nom que celui du pape régnant : l'app n'en tire aucun nom français.
      expect(read({ popeName: bishopName })[0]?.text).toMatch(/notre Pape, N\.,/u);
      // L'évêque du diocèse a son prénom français, même quand son nom latin attend d'être relu.
      expect(read({ bishopFrench: 'Prénom' })[0]?.text).toMatch(/notre Pape, Léon,.*notre Évêque, Prénom,/u);
    },
  );

  test.each(DATES)('%s : les mêmes gravures, devant les mêmes prières, dans les trois langues', (date) => {
    const listEngravings = (language: AppSettings['language']) => {
      const { blocks } = readScreen(date, { language });
      return blocks.flatMap((block, rank) =>
        block.kind === 'engraving' ? [[block.gravure, blocks[rank + 1]?.id.replace(/-fr$/u, '')]] : [],
      );
    };
    const latin = listEngravings('latin');
    const [names, places] = [latin.map(([name]) => name), latin.map(([, id]) => id)];
    expect(names).toEqual(expect.arrayContaining(['f-toussaint', 'calice', 'defunts']));
    expect(new Set(places).size).toBe(places.length);
    expect(listEngravings('both')).toEqual(latin);
    expect(listEngravings('french')).toEqual(latin);
  });

  test.each(['2026-12-25', '2027-03-28'])('%s, rubriques cachées : aucun repère ne se perd', (date) => {
    for (const language of ['latin', 'both', 'french'] as const) {
      const { page, marks, blocks } = readScreen(date, { language, showRubrics: false });
      expect(marks.map(({ title }) => title)).toEqual(page.marks.map(({ title }) => title));
      expect(new Set(blocks.map(({ id }) => id)).size).toBe(blocks.length);
      const countNatures = (all: readonly { readonly kind: string }[]) =>
        all.filter(({ kind }) => kind === 'nature').length;
      expect(countNatures(blocks)).toBe(countNatures(page.blocks));
    }
  });

  test('le latin se coupe où son français s’interrompt : une seule prière de la messe, en trois morceaux', () => {
    const { blocks } = readScreen('2027-08-08', { language: 'both' });
    const cut = blocks.filter(({ id }) => /^canon-\d+-[12]$/u.test(id));
    expect(cut).toHaveLength(2);
  });

  test.each(DATES)('%s : tout le latin reste, dans l’ordre, et chaque mot se dit une fois', (date) => {
    const { page, shown } = readMass(date);
    const say = (blocks: readonly { readonly spoken: string }[]) =>
      blocks.map(({ spoken }) => normalize(spoken));
    const latin = shown.filter(({ kind }) => kind !== 'french' && kind !== 'explanation');
    const said = say(latin.map(({ text }) => JSON.parse(text) as { spoken: string })).join('');
    // « Communion des fidèles : ce texte manque » : avec les explications, son titre seul.
    const written = say(page).join('').replace('fidelescetextemanque', 'fideles');
    const place = [...written].findIndex((letter, index) => letter !== said[index]);
    expect(
      place < 0 ? '' : `${written.slice(place - 60, place + 60)} / ${said.slice(place - 60, place + 60)}`,
    ).toBe('');
    expect(said).toHaveLength(written.length);
  });
});
