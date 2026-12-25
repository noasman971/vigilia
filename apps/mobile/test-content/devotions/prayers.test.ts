// Prières du catalogue, avec la base publique : chacune se lit en entier, sans appel, ni texte absent, ni
// condition. Une ligne qui bouge dans la base fait échouer l'empreinte de son morceau. Exige
// content/build/public.sqlite.
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { isAlteredByConditions } from '@vigilia/liturgy-engine';
import { rawOf, textOf, type Block } from '@vigilia/text-markup';
import { afterAll, describe, expect, test } from 'vitest';
import { createOpenContent } from '../../src/content/open-content.ts';
import { buildPrayerBlocks } from '../../src/devotions/prayer-blocks.ts';
import { getPrayer, PRAYERS, type Prayer, type PrayerId } from '../../src/devotions/prayer-catalogue.ts';
import { readPrayer } from '../../src/devotions/read-prayer.ts';
import { readTextAt, type TextAddress } from '../../src/devotions/text-address.ts';
import { buildDisplayBlocks, MISSING_PASSAGE_TEXT } from '../../src/prayer-text/display-blocks.ts';
import { DEFAULT_SETTINGS } from '../../src/preferences/settings.ts';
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

/**
 * Empreinte de chaque morceau. Si l'une change, relire le morceau dans la base et corriger son adresse
 * (`prayer-catalogue.ts`, docs/devotions.md) avant d'écrire la nouvelle.
 */
const EXCERPT_HASHES: Partial<Readonly<Record<PrayerId, string>>> = {
  'tantum-ergo': '53644c17610c959c43e5d87413e2f3c42a19a2b5c55ea1f332bdff8a71872d9b',
  'o-salutaris': '52ea9f3cf2387ae961b16cfa9adfde2a4f9695341347725dac6ca9ed45f32796',
  'adoro-te': 'be94309377427390f4fb91ce27828955e49918c79bcb311dd70c799eb630574a',
  'sancte-michael': 'f3eeac14cab57d9373e690a4d3d9529c26c228ad9cc83872280dc33172a74aaa',
  'gratiarum-actio': 'c5f5a25dfb965dbf1bfbff62915098a02ae15f5c11bf9c851b8359d9406dc700',
  'gratias-tibi-ago': '1e20ee8c292e03f6a73f5efd45de28cfb81cb0c473c1e5cb37c57c0047e7f3cb',
  transfige: 'df9b9bd62abaa361315705a13af114355608697b4c277968bdbcff27f7538e38',
};

const findRows = ({ domain, file, section }: TextAddress) =>
  content.rows.all(
    "SELECT variant_condition, content FROM texts WHERE domain = ? AND file = ? AND section = ? AND language = 'la'",
    ...[domain, file, section],
  );

/** Section entière, lue sans le code de l'app. */
const readSection = (address: TextAddress): string => String(findRows(address)[0]?.content ?? '');

/** Texte de l'adresse, lu sans le code de l'app : ses lignes. */
function readLines(address: TextAddress): string[] {
  const lines = readSection(address).split('\n');
  if (address.excerpt === undefined) return lines;
  const { firstLine, lineCount } = address.excerpt;
  return lines.slice(firstLine - 1, firstLine - 1 + lineCount);
}

const COMMON_FILES = { horas: 'Psalterium/Common/Prayers', missa: 'Ordo/Prayers' } as const;

/** Ce que la prière doit dire : chaque ligne d'appel laisse la place à la section du même nom. */
function expectSource(address: TextAddress): string {
  const { domain } = address;
  const lines = readLines(address);
  return lines
    .map((line, index) => {
      const name = /^[$&]([^\t]*?)\s*$/.exec(line)?.[1];
      if (name !== undefined) return readSection({ domain, file: COMMON_FILES[domain], section: name });
      return index === lines.length - 1 ? line : `${line}\n`;
    })
    .join('');
}

const listBlocks = (prayer: Prayer): Block[] =>
  readPrayer(prayer, content.texts).flatMap(({ passages }) => passages.flatMap(({ blocks }) => blocks));

const entries = PRAYERS.map((prayer) => [prayer.id, prayer] as const);

describe.each(entries)('%s', (id, prayer) => {
  test('chaque adresse a une seule variante, sans condition', () => {
    for (const address of prayer.parts) {
      expect(findRows(address).map((row) => row.variant_condition)).toEqual(['']);
      expect(readTextAt(content.texts, address)).toBe(readLines(address).join('\n'));
    }
  });

  test('se lit en entier : aucun appel, aucun texte absent, aucun caractère perdu', () => {
    const blocks = listBlocks(prayer);
    expect(blocks.filter(({ kind }) => ['token', 'missing', 'ordoCondition'].includes(kind))).toEqual([]);
    expect(rawOf(blocks)).toBe(prayer.parts.map(expectSource).join(''));
    const shown = blocks.map((block) => textOf(block)).join('\n');
    expect(shown).not.toMatch(/[$&@#⟦⟧{}~_]|manquant/u);
    // Un texte coupé finirait sur une virgule ou sur un mot, et commencerait par une minuscule.
    const [first] = blocks.filter(({ kind }) => kind !== 'rubric');
    expect(first === undefined ? '' : textOf(first)).toMatch(/^\p{Lu}/u);
    expect(shown.trim()).toMatch(/[.!]$/);
  });

  test('se dessine sans passage absent', () => {
    const drawn = readPrayer(prayer, content.texts).flatMap((part) =>
      buildDisplayBlocks(part, DEFAULT_SETTINGS),
    );
    expect(drawn.length).toBeGreaterThan(0);
    expect(drawn.map(({ kind }) => kind)).not.toContain('missing');
    expect(drawn.map(({ spoken }) => spoken).join(' ')).not.toContain(MISSING_PASSAGE_TEXT);
    expect(drawn.every(({ spoken }) => spoken.trim() !== '')).toBe(true);
  });

  test('ne garde aucune condition de Divinum Officium', () => {
    const lines = prayer.parts.flatMap(readLines);
    expect(lines.filter((line) => isAlteredByConditions(line) || line.startsWith('@'))).toEqual([]);
  });

  test('son morceau a l’empreinte notée, et des bords nets', () => {
    const excerpts = prayer.parts.filter(({ excerpt }) => excerpt !== undefined);
    expect(excerpts.length).toBe(EXCERPT_HASHES[id] === undefined ? 0 : 1);
    for (const address of excerpts) {
      const text = readLines(address).join('\n');
      expect(createHash('sha256').update(text).digest('hex')).toBe(EXCERPT_HASHES[id]);
      const lines = readSection(address).split('\n');
      const { firstLine, lineCount } = address.excerpt!;
      // Avant : un blanc, un titre ou une rubrique ; après : un blanc, ou la fin de la section.
      expect(lines[firstLine - 2]).toMatch(/^(?:_|[!#].*)$/);
      expect(lines[firstLine - 1 + lineCount] ?? '_').toBe('_');
    }
  });
});

const showPrayer = (id: PrayerId): string[] =>
  listBlocks(getPrayer(id))
    .map((block) => textOf(block).trim())
    .filter((text) => text !== '');

const drawPrayer = (prayer: Prayer) => buildPrayerBlocks(prayer, content.texts, DEFAULT_SETTINGS);

describe('à l’écran', () => {
  test('le nom de la prière, déjà montré, ne se dessine pas une seconde fois ; rien d’autre ne manque', () => {
    const shortened = PRAYERS.filter((prayer) => {
      const all = readPrayer(prayer, content.texts).flatMap((part) =>
        buildDisplayBlocks(part, DEFAULT_SETTINGS),
      );
      const [first, ...others] = all.map(({ spoken }) => spoken);
      const drawn = drawPrayer(prayer).map(({ spoken }) => spoken);
      expect(drawn).toEqual(drawn.length === all.length ? [first, ...others] : others);
      if (drawn.length < all.length) expect(first).toBe(prayer.title);
      return drawn.length < all.length;
    });
    expect(shortened.map(({ id }) => id)).toEqual(['asperges', 'vidi-aquam']);
  });

  test('une lettrine ouvre la prière, ou manque : jamais au milieu du Te Deum', () => {
    const hasCap = ({ kind }: { readonly kind: string }) => kind === 'dropCap';
    expect(drawPrayer(getPrayer('te-deum')).filter(hasCap)).toEqual([]);
    expect(drawPrayer(getPrayer('pater')).map(({ kind }) => kind)).toEqual(['dropCap']);
    for (const prayer of PRAYERS) {
      const said = drawPrayer(prayer).filter(({ kind }) => kind !== 'rubric' && kind !== 'heading');
      expect(said.slice(1).filter(hasCap), prayer.id).toEqual([]);
    }
  });
});

describe('marques et appels', () => {
  test.each(['jam-lucis', 'te-lucis', 'veni-creator'] as const)(
    '%s : la doxologie ne montre plus son étoile',
    (id) => {
      const source = getPrayer(id).parts.map(expectSource).join('');
      expect(source.match(/\*/g)).toHaveLength(1);
      expect(showPrayer(id).join('\n')).not.toContain('*');
    },
  );

  test('aucune hymne ne montre « * » en tête de ligne', () => {
    const hymns = PRAYERS.filter(({ parts }) => parts.some(({ section }) => section.startsWith('Hymnus')));
    expect(hymns.length).toBe(8);
    expect(hymns.flatMap(({ id }) => showPrayer(id)).filter((line) => line.startsWith('*'))).toEqual([]);
  });

  test('l’astérisque d’un verset reste, dans le domaine qui l’écrit', () => {
    const [verse = '', response = ''] = showPrayer('gloria-patri');
    expect([verse, response].map((line) => line.match(/\*/g)?.length)).toEqual([1, 1]);
    // À la messe, le même appel se lit sans astérisque.
    for (const id of ['gratiarum-actio', 'asperges', 'vidi-aquam'] as const) {
      const shown = showPrayer(id);
      expect(shown).toContain(verse.replace(' *', ''));
      expect(shown).not.toContain(verse);
    }
  });
});
