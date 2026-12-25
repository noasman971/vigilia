// Page de la messe sur la base publique, toute l'année 2026 : aucun mot perdu, aucune marque montrée, des
// identifiants stables, chaque repère à sa place. Exige content/build/public.sqlite.
import { existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, test } from 'vitest';
import {
  convertDayOfYearToDate,
  DEFAULT_ENGINE_SETTINGS,
  formatCivilDate,
  type ComposedOrdinary,
  type MassPart,
} from '@vigilia/liturgy-engine';
import { createOpenContent } from '../../../src/content/open-content.ts';
import { createAppEngine } from '../../../src/liturgy/engine.ts';
import { joinRuns } from '../../../src/prayer-text/line-breaker.ts';
import { DEFAULT_SETTINGS } from '../../../src/preferences/settings.ts';
import { findMarkBlocks } from '../../../src/reading/reading-marks.ts';
import { buildMassPage, type MassPage, type MassPageBlock } from '../../../src/screens/mass/mass-page.ts';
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
const WITHOUT_RUBRICS = { ...DEFAULT_SETTINGS, showRubrics: false };

/** Pages du jour même, comme l'écran les montre ce jour-là. */
const build = (mass: ComposedOrdinary, settings = DEFAULT_SETTINGS): MassPage =>
  buildMassPage(mass, content.texts, settings, true);

type Entry = { readonly name: string; readonly mass: ComposedOrdinary; readonly page: MassPage };

const YEAR: readonly Entry[] = Array.from({ length: 365 }, (_, index) =>
  formatCivilDate(convertDayOfYearToDate(2026, index + 1)),
).flatMap((date) =>
  engine.plan(date).masses.map(({ massNumber }) => {
    const mass = engine.ordinary(date, massNumber);
    return { name: `${date}, messe ${massNumber}`, mass, page: build(mass) };
  }),
);

/** Texte montré d'un bloc, signe compris ; vide pour un titre de partie, un mot d'origine, une omission. */
function readShownText(block: MassPageBlock): string {
  if (block.kind === 'signed') return `${block.sign} ${joinRuns(block.runs)}`;
  if ('runs' in block) return joinRuns(block.runs);
  if (block.kind === 'stanza')
    return block.lines.map(({ sign, runs }) => `${sign ?? ''} ${joinRuns(runs)}`).join(' ');
  return block.kind === 'reference' || block.kind === 'heading' ? block.text : '';
}

/** Mots d'un texte. « V » et « R » seuls sont des signes (℣, ℟), où qu'ils soient dans la ligne. */
const listWords = (text: string) => (text.match(/\p{L}+/gu) ?? []).filter((word) => !/^[VR]$/.test(word));

const NAMED_ENTITIES: Readonly<Record<string, string>> = { Alpha: 'Α', Omega: 'Ω', Psi: 'Ψ' };

/** Entités HTML de la base : « &Alpha; », « &#509; ». */
const readEntities = (text: string) =>
  text.replace(/&(?:#(\d+)|(\w+));/g, (entity: string, code?: string, name?: string) =>
    code === undefined ? (NAMED_ENTITIES[name ?? ''] ?? entity) : String.fromCodePoint(Number(code)),
  );

/** Mots d'une partie telle que le moteur la rend. Les marques se lisent ici sans l'analyseur de l'app. */
const listComposedWords = ({ blocks }: MassPart): string[] =>
  blocks.flatMap(({ title, items }) => [
    ...listWords(title ?? ''),
    ...items.flatMap((item) => {
      if (item.kind === 'omission') return [];
      const text = readEntities(item.text).replace(/wait\d+/g, ' ');
      // « v. » et « r. » en tête de ligne : une lettrine, une première lettre.
      return listWords(text.replace(/^\s*[vr]\.(?=[\s\p{L}~(]|$)/gmu, ' '));
    }),
  ]);

const listShownWords = ({ blocks }: MassPage, partId: string): string[] =>
  blocks.filter((block) => block.partId === partId).flatMap((block) => listWords(readShownText(block)));

/** Premier écart entre deux suites de mots, en court ; vide si elles sont égales. */
function describeDifference(shown: readonly string[], composed: readonly string[]): string {
  const index = Array.from({ length: Math.max(shown.length, composed.length) }).findIndex(
    (_, place) => shown[place] !== composed[place],
  );
  if (index < 0) return '';
  const cut = (words: readonly string[]) => words.slice(index, index + 5).join(' ');
  return `montré « ${cut(shown)} », composé « ${cut(composed)} »`;
}

describe('toutes les messes de 2026', () => {
  test('chaque mot du moteur est montré, dans l’ordre', { timeout: 120_000 }, () => {
    expect(YEAR.length).toBe(374);
    const losses = YEAR.flatMap(({ name, mass, page }) =>
      mass.parts.flatMap((part) => {
        const shown = listShownWords(page, part.key);
        const composed = listComposedWords(part);
        // La rubrique du Hanc igitur de Pâques passe avant sa phrase : le canon garde ses mots, pas l'ordre.
        const isMoved = part.blocks.some(({ items }) =>
          items.some((item) => item.kind === 'text' && item.isJoined && item.text.startsWith('!')),
        );
        const difference = isMoved
          ? describeDifference([...shown].sort(), [...composed].sort())
          : describeDifference(shown, composed);
        return difference === '' ? [] : [`${name}, ${part.key} : ${difference}`];
      }),
    );
    expect(losses).toEqual([]);
  });

  test('aucun jeton, aucun passage absent, aucune marque de la base', { timeout: 60_000 }, () => {
    const isRaw = (text: string) =>
      /[$&@#_~`+{}⟦⟧]|<<|>>|::|wait\d|!!|^\s*!/u.test(text) || /^[VRvr]\. /.test(text);
    const raw = YEAR.flatMap(({ name, page }) =>
      page.blocks
        .filter((block) => block.kind === 'missing' || isRaw(readShownText(block)) || isRaw(block.spoken))
        .map(({ id, kind }) => `${name}, ${id} (${kind})`),
    );
    expect(raw).toEqual([]);
  });

  test('identifiants uniques ; sans rubriques, ceux des textes restent', { timeout: 120_000 }, () => {
    const isSaid = ({ kind }: MassPageBlock) => kind !== 'rubric' && kind !== 'nature';
    const emptied: string[] = [];
    for (const { name, mass, page } of YEAR) {
      const all = page.blocks.map(({ id }) => id);
      expect(new Set(all).size, name).toBe(all.length);
      const bare = build(mass, WITHOUT_RUBRICS);
      const remaining = new Set(bare.blocks.map(({ id }) => id));
      expect(remaining.size, name).toBe(bare.blocks.length);
      expect(remaining.size, name).toBeLessThan(all.length);
      const known = new Set(all);
      // Un mot d'origine change de place si une rubrique masquée le portait ; les textes, jamais.
      const added = bare.blocks.filter((block) => isSaid(block) && !known.has(block.id));
      const parts = new Set(bare.parts.map(({ id }) => id));
      emptied.push(...page.parts.flatMap(({ id }) => (parts.has(id) ? [] : [`${name}, ${id}`])));
      const lost = page.blocks.filter(
        (block) => isSaid(block) && !remaining.has(block.id) && parts.has(block.partId),
      );
      expect(
        [...added, ...lost].map(({ id }) => id),
        name,
      ).toEqual([]);
      // Ni rubrique, ni partie dite manquante parce que les réglages l'ont vidée.
      expect(
        bare.blocks.some(({ kind }) => kind === 'rubric' || kind === 'missing'),
        name,
      ).toBe(false);
    }
    // Avant la messe chrismale, la base n'a qu'une rubrique : sans elle, la partie n'a plus lieu d'être.
    expect(emptied).toEqual(['2026-04-02, messe 1, prelude']);
  });

  test('chaque repère trouve son bloc, dans l’ordre de la page', { timeout: 60_000 }, () => {
    for (const { name, mass, page } of YEAR) {
      for (const { marks, blocks } of [page, build(mass, WITHOUT_RUBRICS)]) {
        const places = findMarkBlocks(marks, blocks);
        expect(
          places.every((place) => place >= 0),
          name,
        ).toBe(true);
        expect(
          [...places].sort((left, right) => left - right),
          name,
        ).toEqual(places);
        expect(new Set(marks.map(({ id }) => id)).size, name).toBe(marks.length);
      }
    }
  });

  test('chaque messe a tous les repères de la maquette', () => {
    const expected: Readonly<Record<string, readonly string[]>> = {
      'foot-of-the-altar': ['Confiteor', 'Aufer a nobis'],
      offertory: ['Lavabo', 'Orate, fratres'],
      preface: ['Sanctus'],
      canon: [
        ...['Memento des vivants', 'Communicantes', 'Hanc igitur', 'Consécration'],
        ...['Unde et memores', 'Memento des défunts', 'Nobis quoque', 'Per ipsum'],
      ],
      'communion-preparation': [
        ...['Pater', 'Agnus Dei', 'Domine, non sum dignus', 'Communion des fidèles', 'Ablutions'],
      ],
    };
    for (const { name, page } of YEAR.filter(({ mass }) => !mass.isFullText)) {
      for (const [partId, titles] of Object.entries(expected)) {
        if (page.parts.find(({ id }) => id === partId)?.isOmitted) continue;
        const found = page.marks.filter((mark) => mark.parentId === partId).map(({ title }) => title);
        // « Incensatio » s'y ajoute le Jeudi saint : un titre du texte.
        expect(
          found.filter((title) => titles.includes(title)),
          `${name}, ${partId}`,
        ).toEqual(titles);
      }
    }
  });

  test('« aujourd’hui » est vrai de toutes les messes du jour', () => {
    const listLines = ({ page }: Entry) =>
      page.blocks.flatMap((block) => (block.kind === 'omission' ? [block] : []));
    for (const first of YEAR.filter(({ mass }) => mass.massNumber === 1)) {
      const day = formatCivilDate(first.mass.date);
      const others = YEAR.filter(({ name }) => name.startsWith(day)).map(
        (entry) => new Set(listLines(entry).map(({ id }) => id)),
      );
      for (const { id, text } of listLines(first).filter(({ text }) => text.includes('aujourd’hui'))) {
        expect(
          others.every((lines) => lines.has(id)),
          `${day} : ${text}`,
        ).toBe(true);
      }
    }
  });
});

const findPage = (date: string, massNumber = 1): MassPage => {
  const entry = YEAR.find(({ name }) => name === `${date}, messe ${massNumber}`);
  if (entry === undefined) throw new Error(`Messe absente : ${date}, ${massNumber}`);
  return entry.page;
};
const listOmissions = ({ blocks }: MassPage) =>
  blocks.flatMap((block) => (block.kind === 'omission' ? [block.text] : []));
const listTitles = ({ parts }: MassPage) => parts.map(({ title }) => title);
const findNature = ({ parts }: MassPage, partId: string) => parts.find(({ id }) => id === partId)?.nature;
const COMMUNION = 'Communion des fidèles : ce texte viendra plus tard.';

describe('jours types', () => {
  test('23 décembre : la messe entière, dans l’ordre de la maquette', () => {
    const page = findPage('2026-12-23');
    expect(listTitles(page)).toEqual([
      ...['Prières au bas de l’autel', 'Introït', 'Kyrie', 'Gloria', 'Collecte', 'Lecture', 'Graduel'],
      ...['Évangile', 'Credo', 'Offertoire', 'Secrète', 'Préface', 'Canon', 'Préparation à la communion'],
      ...['Communion', 'Postcommunion', 'Conclusion', 'Dernier Évangile', 'Prières après la messe basse'],
    ]);
    expect(listOmissions(page)).toEqual([
      'Pas de Gloria aujourd’hui.',
      'Pas de Credo aujourd’hui.',
      COMMUNION,
    ]);
    // Un propre et la réponse qu'il appelle ne sont pas « mêlés » ; la préface commune est de l'ordinaire.
    expect(page.parts.map(({ id, nature }) => (nature === 'proper' ? id : '')).filter(Boolean)).toEqual([
      ...['introit', 'epistle', 'gradual', 'secret', 'communion'],
    ]);
    expect(findNature(page, 'preface')).toBe('ordinary');
    expect(findNature(page, 'canon')).toBe('ordinary');
    expect(findNature(page, 'collect')).toBe('mixed');
  });

  test('Noël : préface et Communicantes propres ; la troisième messe n’a pas de dernier Évangile', () => {
    const [first, third] = [findPage('2026-12-25', 1), findPage('2026-12-25', 3)];
    expect(findNature(first, 'preface')).toBe('mixed');
    expect(findNature(first, 'canon')).toBe('mixed');
    expect(listOmissions(first)).toEqual([COMMUNION]);
    expect(listOmissions(third)).toEqual([COMMUNION, 'Pas de dernier Évangile à cette messe.']);
    expect(third.marks.some(({ id }) => id === 'last-gospel')).toBe(false);
  });

  test('2 novembre : ce que la messe des défunts omet est dit à sa place', () => {
    expect(listOmissions(findPage('2026-11-02'))).toEqual([
      ...['Pas de psaume 42 ici.', 'Pas de Gloria aujourd’hui.', 'Pas de Credo aujourd’hui.'],
      ...['Pas de Gloria Patri ici.', 'Pas de prière pour la paix aujourd’hui.', COMMUNION],
      'Pas de bénédiction aujourd’hui.',
    ]);
  });

  test('2 février et Rameaux : la bénédiction d’abord, sans prières au bas de l’autel', () => {
    for (const date of ['2026-02-02', '2026-03-29']) {
      const page = findPage(date);
      expect(listTitles(page).slice(0, 4), date).toEqual([
        ...['Avant la messe', 'Prières au bas de l’autel', 'Encensement', 'Introït'],
      ]);
      expect(listOmissions(page), date).toContain('Pas de prières au bas de l’autel aujourd’hui.');
      const [title] = page.blocks;
      expect(title?.kind === 'partTitle' && title.signLegend, date).toContain('O. : tous.');
      expect(page.marks.filter(({ parentId }) => parentId === 'prelude').length, date).toBeGreaterThan(2);
    }
    const palms = listOmissions(findPage('2026-03-29'));
    expect(palms).toContain('Pas de Dominus vobiscum avant la Passion.');
    // Il se dit trois fois pendant la procession : la ligne ne parle que de sa place.
    expect(palms).toContain('Pas de Gloria Patri ici.');
  });

  test('Passion : les voix sont des signes, d’un bout à l’autre', () => {
    for (const [date, partId] of [
      ['2026-03-29', 'gospel'],
      ['2026-03-31', 'gospel'],
      ['2026-04-01', 'gospel'],
      ['2026-04-03', 'prelude'],
    ] as const) {
      const runs = findPage(date)
        .blocks.filter((block) => block.partId === partId)
        .flatMap((block) => ('runs' in block ? block.runs : []));
      const voices = runs.filter(({ text, tone }) => tone === 'rubric' && /^[JCS]\.\s$/u.test(text));
      expect(voices.length, date).toBeGreaterThan(50);
      const said = runs.filter(({ tone }) => tone === 'ink').map(({ text }) => text);
      expect(
        said.filter((text) => /(?:^|\s)[JC]\.\s/u.test(text)),
        date,
      ).toEqual([]);
    }
  });

  test('Passion : sa légende juste avant la première voix, ces quatre jours seulement', () => {
    const isVoice = (block: MassPageBlock | undefined) =>
      block !== undefined &&
      'runs' in block &&
      block.runs.some(({ text, tone }) => tone === 'rubric' && /^[JCS]\.\s$/u.test(text));
    const days = YEAR.flatMap(({ name, page: { blocks } }) => {
      const places = blocks.flatMap(({ kind }, index) => (kind === 'voiceLegend' ? [index] : []));
      if (places.length === 0 && !blocks.some(isVoice)) return [];
      expect(places, name).toEqual([blocks.findIndex(isVoice) - 1]);
      return [name.slice(0, 10)];
    });
    expect(days).toEqual(['2026-03-29', '2026-03-31', '2026-04-01', '2026-04-03']);
  });

  test('légende de tête : le diacre n’y est que les jours où il parle', () => {
    const legends = new Map<string, string[]>();
    for (const { name, page } of YEAR) {
      const [legend] = page.blocks.flatMap((block) =>
        block.kind === 'partTitle' ? [block.signLegend ?? 'aucune'] : [],
      );
      legends.set(legend ?? '', [...(legends.get(legend ?? '') ?? []), name.slice(0, 10)]);
    }
    const rare = [...legends].filter(([, days]) => days.length < 10);
    expect(Object.fromEntries(rare)).toEqual({
      'S. : prêtre. M. : servant. D. : diacre. O. : tous. ℣ : verset. ℟ : répons.': [
        ...['2026-03-29', '2026-03-31', '2026-04-01'],
      ],
      // Jeudi saint : pas de prières après la messe basse, donc pas de « O. ».
      'S. : prêtre. M. : servant. D. : diacre. ℣ : verset. ℟ : répons.': ['2026-04-02', '2026-04-02'],
      aucune: ['2026-04-03', '2026-04-04'],
    });
    expect([...legends.keys()]).toContain('S. : prêtre. M. : servant. O. : tous. ℣ : verset. ℟ : répons.');
    expect(legends.size).toBe(4);
  });

  test('Jeudi saint au soir : canon propre jusqu’aux paroles, et ce qui suit la messe', () => {
    const page = findPage('2026-04-02', 2);
    expect(listTitles(page).slice(-3)).toEqual([
      ...['Dernier Évangile', 'Prières après la messe basse', 'Après la messe'],
    ]);
    expect(listOmissions(page)).toEqual([
      ...['Pas de psaume 42 ici.', 'Pas de Credo à cette messe.'],
      ...['Pas de Gloria Patri ici.', 'Pas de prière pour la paix à cette messe.'],
      ...['Pas de baiser de paix à cette messe.', COMMUNION, 'Pas de bénédiction à cette messe.'],
      ...['Pas de dernier Évangile à cette messe.', 'Pas de prières de Léon XIII à cette messe.'],
    ]);
    const words = page.blocks.findIndex(({ kind }) => kind === 'consecration');
    expect(page.blocks[words - 1]?.kind).toBe('text');
    expect(page.blocks[words]?.spaceBefore).toBeGreaterThan(1);
  });

  test('Vendredi et Samedi saints : un texte continu, ses titres pour repères', () => {
    for (const [date, title, markCount] of [
      ['2026-04-03', 'Action liturgique', 5],
      ['2026-04-04', 'Vigile pascale', 23],
    ] as const) {
      const page = findPage(date);
      expect(listTitles(page), date).toEqual([title]);
      expect(findNature(page, 'prelude'), date).toBe('proper');
      expect(page.marks.length, date).toBe(1 + markCount);
      const [heading] = page.blocks;
      expect(heading?.kind === 'partTitle' && heading.signLegend, date).toBeNull();
    }
    expect(findPage('2026-04-04').marks.map(({ title }) => title)).toContain('Consécration');
  });

  test('Pâques : le Hanc igitur se lit d’un trait, sa rubrique avant lui', () => {
    const { blocks, marks } = findPage('2026-04-05');
    const start = blocks.findIndex(({ id }) => id === marks.find(({ title }) => title === 'Hanc igitur')?.id);
    const kinds = blocks.slice(start, start + 4).map(({ kind }) => kind);
    expect(kinds).toEqual(['rubric', 'rubric', 'text', 'nature']);
  });

  test('temps pascal : le graduel devient l’alléluia', () => {
    expect(listTitles(findPage('2026-04-19'))).toContain('Alléluia');
  });

  test('samedi des Quatre-Temps : cinq leçons dans la collecte, chacune avec son repère', () => {
    const page = findPage('2026-09-26');
    expect(listOmissions(page)[0]).toBe('Pas de Gloria aujourd’hui.');
    expect(listOmissions(page)).toContain('Pas de Dominus vobiscum ici.');
    const marks = page.marks.filter(({ parentId }) => parentId === 'collect').map(({ title }) => title);
    expect(marks.filter((title) => title === 'Lectio').length).toBe(5);
    expect(page.blocks.filter(({ partId, kind }) => partId === 'collect' && kind === 'nature').length).toBe(
      1,
    );
  });
});
