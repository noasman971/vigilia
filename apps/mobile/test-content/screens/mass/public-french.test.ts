// Le français public de la messe, posé sur de vraies messes avec les explications publiques, comme dans l'app : chaque texte sous
// son latin, et le canon laissé en latin.
// Exige content/build/public.sqlite.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { DEFAULT_ENGINE_SETTINGS } from '@vigilia/liturgy-engine';
import { afterAll, describe, expect, test } from 'vitest';
import { hasMassNotes, hasNotesOfKind, readMassWords } from '../../../src/companion/mass-words.ts';
import { createOpenContent } from '../../../src/content/open-content.ts';
import type { Library } from '../../../src/library/library-types.ts';
import { createAppEngine } from '../../../src/liturgy/engine.ts';
import { DEFAULT_SETTINGS } from '../../../src/preferences/settings.ts';
import { readMissalGospel } from '../../../src/screens/gospel/companion-gospel-text.ts';
import { describeGospel } from '../../../src/screens/gospel/gospel-content.ts';
import { accompany } from '../../../src/screens/mass/accompany.ts';
import { keyOf } from '../../../src/screens/mass/companion-keys.ts';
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
  ...['messe-paroissien-1905', 'messe-caloen-1882'].flatMap((id) =>
    readdirSync(readRootPath(`content/bibliotheque/${id}`)).map(
      (name) =>
        (
          JSON.parse(readFileSync(readRootPath(`content/bibliotheque/${id}/${name}`), 'utf8')) as {
            parts: { 'mass/french': object };
          }
        ).parts['mass/french'],
    ),
  ),
) as Readonly<Record<string, { readonly text: string }>>;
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
) {
  const composed = engine.ordinary(date, massNumber);
  const settings = {
    ...DEFAULT_SETTINGS,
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
    (block) => printed[`${block.partId}|${keyOf(block)}`]?.text.split('\n')[0] ?? [],
  );
  return { page, shown, expected, french: shown.filter(({ kind }) => kind === 'french') };
}

describe('le français public de la messe', () => {
  test('du français et des explications, sans geste ni consigne', () => {
    expect(Object.keys(words.french)).toHaveLength(Object.keys(printed).length);
    expect(hasMassNotes(words)).toBe(true);
    expect([hasNotesOfKind(words, 'g'), hasNotesOfKind(words, 's')]).toEqual([false, false]);
  });

  // Premier dimanche de l'Avent, Noël, Cendres, Pâques, Pentecôte, un dimanche après la Pentecôte, saint Pierre et saint Paul.
  test.each([
    '2026-11-29',
    '2026-12-25',
    '2027-02-10',
    '2027-03-28',
    '2027-05-16',
    '2027-08-08',
    '2027-06-29',
  ])('%s : chaque texte des livres se montre, aucun ne se perd', (date) => {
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

  test('le canon reste en latin, sauf ce que les livres traduisent', () => {
    const { french } = readMass('2027-08-08');
    const canon = french.filter(({ partId }) => partId === 'canon').map(({ text }) => text);
    expect(canon.join(' ')).toMatch(/Mémoire des vivants.*Mémoire des morts/u);
    expect(canon.length).toBeLessThanOrEqual(6);
  });
});
