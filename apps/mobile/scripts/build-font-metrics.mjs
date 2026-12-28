/**
 * Tire des polices de assets/fonts ce qu'il faut savoir d'un texte avant de l'afficher. Écrit deux tables :
 *   src/prayer-text/font-metrics.generated.ts   lettrines : chasses, crénage, boîtes des capitales, hauteurs
 *   src/ui/title-metrics.generated.ts           titres : chasses et crénage, pour qu'aucun mot ne se coupe
 *
 * Usage, depuis apps/mobile :
 *   node scripts/build-font-metrics.mjs           écrit les tables
 *   node scripts/build-font-metrics.mjs --check   code 1 si une table ne suit plus les polices
 *
 * Tables lues : cmap (formats 4 et 12), hhea, hmtx, head, loca, glyf, OS/2, GPOS « kern » (paires, types 2 et 9),
 * GSUB « smcp » et « onum » (substitutions simples, types 1 et 7). Les ligatures sont ignorées : elles
 * serrent d'une fraction de dp, et chaque ligne de tête a 8 dp de réserve.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { format, resolveConfig } from 'prettier';

const FONTS = new URL('../assets/fonts/', import.meta.url);
const SOURCES = new URL('../src/', import.meta.url);

const range = (first, last) =>
  Array.from({ length: last.codePointAt(0) - first.codePointAt(0) + 1 }, (_, index) =>
    String.fromCodePoint(first.codePointAt(0) + index),
  );
/**
 * Caractères de la base latine (test-content/font-metrics.test.ts échoue s'il en manque un), et l'espace
 * insécable que l'affichage ajoute. À compléter avant une traduction française.
 */
const LETTERS = [...range('A', 'Z'), ...range('a', 'z'), ...'ÁÃÆÉÍÓÚàáâäæèéëìíïñóõöúüýēıŒœǼǽǿț', '\u0301'];
const DIGITS = range('0', '9');
const PUNCTUATION = [...' \u00a0!"#$%&\'()*+,-./:;<=>?@[\\]^_`{|}~£§©´¶«»–—‘’‚“”„†‡•…№℣℟'];
const EVERYTHING = [...LETTERS, ...DIGITS, ...PUNCTUATION];
/** Capitales qui peuvent ouvrir un paragraphe. */
const CAPITALS = [...range('A', 'Z'), ...'ÁÆÉÍÓÚŒǼ'];

/** Chaque police n'a que les caractères dont le calcul se sert. */
const FACES = {
  regular: { file: 'EBGaramond_400Regular', characters: EVERYTHING, features: ['onum'] },
  italic: { file: 'EBGaramond_400Regular_Italic', characters: EVERYTHING, features: ['onum'] },
  medium: { file: 'EBGaramond_500Medium', characters: [...LETTERS, ' ', '-', '.', ','], features: [] },
  semiBold: { file: 'EBGaramond_600SemiBold', characters: [...CAPITALS, '*'], features: [] },
  smallCaps: { file: 'EBGaramond_400Regular', characters: LETTERS, features: ['smcp'] },
  signs: { file: 'VigiliaSignes-Regular', characters: ['✠'], features: [] },
};

/** Les mêmes morceaux, dans les deux autres lettres du réglage. Une petite capitale garde EB Garamond. */
const OTHER_LETTERS = {
  cormorant: {
    regular: { file: 'Cormorant_500Medium', characters: EVERYTHING, features: ['onum'] },
    italic: { file: 'Cormorant_500Medium_Italic', characters: EVERYTHING, features: ['onum'] },
  },
  simple: {
    regular: { file: 'NotoSans_400Regular', characters: EVERYTHING, features: [] },
    italic: { file: 'NotoSans_400Regular_Italic', characters: EVERYTHING, features: [] },
  },
};
/** Lettrine : la même dans les trois lettres. */
const CAPITAL_FILE = 'Cormorant_500Medium';

/** Lettres des titres latins (test-content/screens/title-sizes.test.ts échoue s'il en manque une). */
const TITLE_CHARACTERS = [...range('A', 'Z'), ...range('a', 'z'), ...'ÆŒæœéëñ.,'];
const TITLE_FACES = ['NotoSans_600SemiBold'];

/** Police ouverte : début de chaque table, et lecture d'entiers gros-boutistes. */
function openFont(name) {
  const buffer = readFileSync(new URL(`${name}.ttf`, FONTS));
  const tables = {};
  for (let index = 0; index < buffer.readUInt16BE(4); index++) {
    const record = 12 + index * 16;
    tables[buffer.toString('latin1', record, record + 4)] = buffer.readUInt32BE(record + 8);
  }
  const font = {
    tables,
    u16: (offset) => buffer.readUInt16BE(offset),
    i16: (offset) => buffer.readInt16BE(offset),
    u32: (offset) => buffer.readUInt32BE(offset),
    tag: (offset) => buffer.toString('latin1', offset, offset + 4),
  };
  return { ...font, glyphs: readCharacterMap(font), perMille: 1000 / font.u16(tables.head + 18) };
}

/** Liste de `count` éléments lus par `read(index)`. */
const list = (count, read) => Array.from({ length: count }, (_, index) => read(index));

function readCharacterMap({ tables, u16, u32 }) {
  const glyphs = new Map();
  for (const record of list(u16(tables.cmap + 2), (index) => tables.cmap + 4 + index * 8)) {
    const table = tables.cmap + u32(record + 4);
    if (u16(table) === 4) readSegments(table, glyphs, u16);
    if (u16(table) === 12) {
      for (const group of list(u32(table + 12), (index) => table + 16 + index * 12)) {
        for (let code = u32(group); code <= u32(group + 4); code++)
          glyphs.set(code, u32(group + 8) + code - u32(group));
      }
    }
  }
  return glyphs;
}

/** Format 4 de cmap : quatre tableaux parallèles, un élément par segment. */
function readSegments(table, glyphs, u16) {
  const size = u16(table + 6);
  for (let index = 0; index < size; index += 2) {
    const [end, start] = [u16(table + 14 + index), u16(table + 16 + size + index)];
    const delta = u16(table + 16 + size * 2 + index);
    const rangePosition = table + 16 + size * 3 + index;
    const rangeOffset = u16(rangePosition);
    for (let code = start; code <= end && code !== 0xffff; code++) {
      const raw = rangeOffset === 0 ? code : u16(rangePosition + rangeOffset + (code - start) * 2);
      const glyph = rangeOffset !== 0 && raw === 0 ? 0 : (raw + delta) & 0xffff;
      if (glyph !== 0) glyphs.set(code, glyph);
    }
  }
}

/** Table Coverage d'OpenType : glyphe → rang. */
function readCoverage({ u16 }, offset) {
  const count = u16(offset + 2);
  if (u16(offset) === 1) return new Map(list(count, (index) => [u16(offset + 4 + index * 2), index]));
  const ranges = list(count, (index) => offset + 4 + index * 6);
  return new Map(
    ranges.flatMap((entry) =>
      list(u16(entry + 2) - u16(entry) + 1, (index) => [u16(entry) + index, u16(entry + 4) + index]),
    ),
  );
}

/** Table ClassDef : fonction glyphe → classe, 0 par défaut. */
function readClasses({ u16 }, offset) {
  const classes = new Map();
  if (u16(offset) === 1) {
    list(u16(offset + 4), (index) => classes.set(u16(offset + 2) + index, u16(offset + 6 + index * 2)));
  } else {
    for (const entry of list(u16(offset + 2), (index) => offset + 4 + index * 6)) {
      for (let glyph = u16(entry); glyph <= u16(entry + 2); glyph++) classes.set(glyph, u16(entry + 4));
    }
  }
  return (glyph) => classes.get(glyph) ?? 0;
}

/**
 * Sous-tables d'un trait (« kern », « smcp »…) du latin sans langue précise, une liste par « lookup ».
 * Le type `extension` n'est qu'un renvoi à 32 bits vers la vraie sous-table.
 */
function readFeature(font, tableName, feature, wantedType, extension) {
  const { tables, u16, u32, tag } = font;
  const table = tables[tableName];
  if (table === undefined) return [];
  const [scripts, features, lookups] = [4, 6, 8].map((offset) => table + u16(table + offset));
  const records = list(u16(scripts), (index) => scripts + 2 + index * 6);
  const script =
    records.find((record) => tag(record) === 'latn') ?? records.find((record) => tag(record) === 'DFLT');
  const language = scripts + u16(script + 4) + u16(scripts + u16(script + 4));
  const featureRecords = list(u16(language + 4), (index) => features + 2 + u16(language + 6 + index * 2) * 6);
  const indices = featureRecords
    .filter((record) => tag(record) === feature)
    .map((record) => features + u16(record + 4))
    .flatMap((offset) => list(u16(offset + 2), (index) => u16(offset + 4 + index * 2)));
  return [...new Set(indices)]
    .sort((a, b) => a - b)
    .map((index) => {
      const lookup = lookups + u16(lookups + 2 + index * 2);
      return list(u16(lookup + 4), (rank) => lookup + u16(lookup + 6 + rank * 2))
        .map((offset) =>
          u16(lookup) === extension
            ? { type: u16(offset + 2), offset: offset + u32(offset + 4) }
            : { type: u16(lookup), offset },
        )
        .filter(({ type }) => type === wantedType)
        .map(({ offset }) => offset);
    });
}

/** Substitution simple d'un trait (« smcp », « onum ») : fonction glyphe → glyphe. */
function readSubstitution(font, feature) {
  const { u16 } = font;
  const replacements = new Map();
  for (const offset of readFeature(font, 'GSUB', feature, 1, 7).flat()) {
    for (const [glyph, rank] of readCoverage(font, offset + u16(offset + 2))) {
      if (replacements.has(glyph)) continue;
      const isDelta = u16(offset) === 1;
      replacements.set(glyph, isDelta ? (glyph + u16(offset + 4)) & 0xffff : u16(offset + 6 + rank * 2));
    }
  }
  return replacements;
}

const countBits = (value) => value.toString(2).replaceAll('0', '').length;

/** Crénage d'une sous-table de paires : fonction (gauche, droite) → unités, ou `undefined` hors de la table. */
function readPairs(font, offset) {
  const { u16, i16 } = font;
  const coverage = readCoverage(font, offset + u16(offset + 2));
  const [first, second] = [u16(offset + 4), u16(offset + 6)];
  const recordSize = (countBits(first) + countBits(second)) * 2;
  // Bit 4 : l'avance horizontale, après la place en x et en y si elles sont là.
  const advanceAt = (record) => (first & 4 ? i16(record + countBits(first & 3) * 2) : 0);
  if (u16(offset) === 1) {
    return (left, right) => {
      const rank = coverage.get(left);
      if (rank === undefined) return undefined;
      const pairs = offset + u16(offset + 10 + rank * 2);
      const pair = list(u16(pairs), (index) => pairs + 2 + index * (2 + recordSize)).find(
        (record) => u16(record) === right,
      );
      return pair === undefined ? undefined : advanceAt(pair + 2);
    };
  }
  const leftClass = readClasses(font, offset + u16(offset + 8));
  const rightClass = readClasses(font, offset + u16(offset + 10));
  const classCount = u16(offset + 14);
  return (left, right) =>
    coverage.has(left)
      ? advanceAt(offset + 16 + (leftClass(left) * classCount + rightClass(right)) * recordSize)
      : undefined;
}

/** Crénage : dans chaque « lookup », la première sous-table qui connaît la paire l'emporte ; ils s'ajoutent. */
function readKerning(font) {
  const lookups = readFeature(font, 'GPOS', 'kern', 2, 9).map((offsets) =>
    offsets.map((offset) => readPairs(font, offset)),
  );
  return (left, right) =>
    lookups.reduce((total, pairs) => {
      for (const pair of pairs) {
        const value = pair(left, right);
        if (value !== undefined) return total + value;
      }
      return total;
    }, 0);
}

/** Chasses et crénage d'une police, pour mille, pour les seuls caractères demandés qu'elle a. */
function measureFace({ file, characters, features }) {
  const font = openFont(file);
  const substitutions = features.map((feature) => readSubstitution(font, feature));
  const glyphs = new Map();
  for (const character of characters) {
    const glyph = font.glyphs.get(character.codePointAt(0));
    if (glyph === undefined) continue;
    // Une lettre sans petite capitale (« ǽ ») n'entre pas dans « smallCaps » : l'appelant le voit et y renonce.
    if (features.includes('smcp') && !substitutions[0].has(glyph)) continue;
    glyphs.set(
      character,
      substitutions.reduce((current, replacements) => replacements.get(current) ?? current, glyph),
    );
  }
  const longMetrics = font.u16(font.tables.hhea + 34);
  const round = (units) => Math.round(units * font.perMille);
  const advance = (glyph) => round(font.u16(font.tables.hmtx + 4 * Math.min(glyph, longMetrics - 1)));
  const kern = readKerning(font);
  const kerning = {};
  for (const [left, leftGlyph] of glyphs) {
    const pairs = [...glyphs]
      .map(([right, rightGlyph]) => [right, round(kern(leftGlyph, rightGlyph))])
      .filter(([, value]) => value !== 0);
    if (pairs.length > 0) kerning[left] = Object.fromEntries(pairs);
  }
  return {
    advances: Object.fromEntries([...glyphs].map(([character, glyph]) => [character, advance(glyph)])),
    kerning,
  };
}

/** Boîte de chaque capitale, pour mille : xMin, xMax, yMin (l'en-tête du glyphe la donne). */
function measureCapitals(name) {
  const font = openFont(name);
  const { tables, u16, i16, u32, perMille } = font;
  const isLong = u16(tables.head + 50) === 1;
  const boxes = CAPITALS.map((character) => {
    const glyph = font.glyphs.get(character.codePointAt(0));
    const outline = tables.glyf + (isLong ? u32(tables.loca + glyph * 4) : u16(tables.loca + glyph * 2) * 2);
    const [xMin, yMin, xMax] = [2, 4, 6].map((offset) => Math.round(i16(outline + offset) * perMille));
    return [character, { xMin, xMax, yMin }];
  });
  return Object.fromEntries(boxes);
}

/** Hauteurs en part du corps : celles que le système prend pour poser une ligne, et celle des capitales. */
function measureHeights(name) {
  const { tables, i16, perMille } = openFont(name);
  const share = (offset) => Math.round(i16(offset) * perMille) / 1000;
  return {
    ascent: share(tables.hhea + 4),
    descent: -share(tables.hhea + 6),
    capHeight: share(tables['OS/2'] + 88),
  };
}

/** Une chaîne JSON : Hermes la lit d'un trait, et Prettier n'en fait pas dix mille lignes. */
const writeJson = (value) => `JSON.parse(${JSON.stringify(JSON.stringify(value))})`;

function describePrayerMetrics() {
  const faces = Object.fromEntries(Object.entries(FACES).map(([name, face]) => [name, measureFace(face)]));
  const heights = {
    text: measureHeights('EBGaramond_400Regular'),
    title: measureHeights(CAPITAL_FILE),
    cormorant: measureHeights('Cormorant_500Medium'),
    simple: measureHeights('NotoSans_400Regular'),
  };
  const otherLetters = Object.fromEntries(
    Object.entries(OTHER_LETTERS).map(([letter, files]) => [
      letter,
      Object.fromEntries(Object.entries(files).map(([name, face]) => [name, measureFace(face)])),
    ]),
  );
  return `
    /**
     * Mesures des polices, pour mille du corps. Fichier généré par scripts/build-font-metrics.mjs : ne pas le
     * modifier à la main.
     */
    import type { FaceMetrics } from './line-breaker.ts';

    /** Polices mesurées, sous le nom que porte chaque morceau de texte. */
    export type FaceName = ${Object.keys(FACES)
      .map((name) => `'${name}'`)
      .join(' | ')};

    /** Chasses et crénage. Les chiffres sont les elzéviriens ; « smallCaps » n'a que les lettres qui en ont une. */
    export const FACES = ${writeJson(faces)} as Readonly<Record<FaceName, FaceMetrics>>;

    /** Les morceaux qui changent avec la lettre choisie ; les autres restent en EB Garamond. */
    export const LETTER_FACES = ${writeJson(otherLetters)} as Readonly<Record<'cormorant' | 'simple', Readonly<Record<'regular' | 'italic', FaceMetrics>>>>;

    /** Boîte d'une capitale de Cormorant 500. */
    export type CapitalBox = { readonly xMin: number; readonly xMax: number; readonly yMin: number };

    /** Capitales qui peuvent servir de lettrine. */
    export const CAPITAL_BOXES: Readonly<Record<string, CapitalBox>> = ${JSON.stringify(measureCapitals(CAPITAL_FILE))};

    /** Hauteurs d'une police, en part du corps. */
    export type FontHeights = { readonly ascent: number; readonly descent: number; readonly capHeight: number };

    /** EB Garamond (« text »), la lettrine (« title »), et les deux autres lettres. */
    export const FONT_HEIGHTS: Readonly<Record<'text' | 'title' | 'cormorant' | 'simple', FontHeights>> = ${JSON.stringify(heights)};
  `;
}

function describeTitleMetrics() {
  const faces = TITLE_FACES.map((file) => [
    file,
    measureFace({ file, characters: TITLE_CHARACTERS, features: [] }),
  ]);
  return `
    /**
     * Mesures des polices de titre, pour mille du corps. Fichier généré par scripts/build-font-metrics.mjs : ne
     * pas le modifier à la main.
     */
    import type { FaceMetrics } from '../prayer-text/line-breaker.ts';

    /** Polices de titre mesurées. */
    export type TitleFamily = ${TITLE_FACES.map((file) => `'${file}'`).join(' | ')};

    /** Chasses et crénage des lettres des titres latins. */
    export const TITLE_FACES = ${writeJson(Object.fromEntries(faces))} as Readonly<Record<TitleFamily, FaceMetrics>>;
  `;
}

const isCheck = process.argv.includes('--check');
for (const [name, describe] of [
  ['prayer-text/font-metrics.generated.ts', describePrayerMetrics],
  ['ui/title-metrics.generated.ts', describeTitleMetrics],
]) {
  const path = fileURLToPath(new URL(name, SOURCES));
  const source = await format(describe(), { ...(await resolveConfig(path)), parser: 'typescript' });
  if (!isCheck) {
    writeFileSync(path, source);
    console.log(`${name} : ${Math.round(source.length / 1000)} Ko écrits.`);
  } else if (readFileSync(path, 'utf8') !== source) {
    console.error(`${name} ne suit plus les polices : relancer sans --check.`);
    process.exitCode = 1;
  }
}
