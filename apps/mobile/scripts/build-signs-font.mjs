/**
 * Dessine « Vigilia Signes », une police d'un seul signe : ✠ (U+2720), absent de Cormorant et d'EB Garamond.
 *
 * Tracé original du projet (croix pattée, quatre bras évasés), écrit ici point par point : aucune police
 * n'est copiée. Mêmes hauteurs qu'EB Garamond, pour que le signe ne déplace pas la ligne.
 *
 * Usage, depuis apps/mobile :
 *   node scripts/build-signs-font.mjs           écrit assets/fonts/VigiliaSignes-Regular.ttf
 *   node scripts/build-signs-font.mjs --check   code 1 si le fichier versionné n'est pas celui du script
 *
 * Même entrée, mêmes octets : aucune date dans le fichier. Après un changement, refaire le SHA-256 dans
 * content/sources/assets.json et la table des chasses (build-font-metrics.mjs).
 */
import { Buffer } from 'node:buffer';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const OUTPUT = new URL('../assets/fonts/VigiliaSignes-Regular.ttf', import.meta.url);

const UNITS_PER_EM = 1000;
/** Hauteurs d'EB Garamond (table hhea). */
const ASCENDER = 1007;
const DESCENDER = -298;
const CAP_HEIGHT = 650;
const CROSS_CODE_POINT = 0x2720;

/** Entiers de 16 et de 32 bits, gros-boutistes, comme le veut le format. */
const u16 = (...values) => {
  const buffer = Buffer.alloc(values.length * 2);
  values.forEach((value, index) => buffer.writeUInt16BE(value & 0xffff, index * 2));
  return buffer;
};
const u32 = (...values) => {
  const buffer = Buffer.alloc(values.length * 4);
  values.forEach((value, index) => buffer.writeUInt32BE(value >>> 0, index * 4));
  return buffer;
};
const padToFour = (buffer) => Buffer.concat([buffer, Buffer.alloc((4 - (buffer.length % 4)) % 4)]);

/** Croix : un bras dessiné, puis tourné trois fois. Points [x, y, sur la courbe (1) ou de contrôle (0)]. */
function drawCross() {
  const center = [360, 318];
  const reach = 310; // du centre au bout d'un bras : de 8 à 628, dans la hauteur des capitales
  const [narrow, wide, notch] = [34, 178, 26]; // demi-largeurs au centre et au bout, creux du bout
  const arm = [
    [-narrow, narrow, 1],
    [-52, 190, 0],
    [-wide, reach, 1],
    [0, reach - notch * 2, 0],
    [wide, reach, 1],
    [52, 190, 0],
  ];
  const turn = ([x, y, on], quarter) => (quarter === 0 ? [x, y, on] : turn([y, -x, on], quarter - 1));
  return [0, 1, 2, 3].flatMap((quarter) =>
    arm.map((point) => turn(point, quarter)).map(([x, y, on]) => [center[0] + x, center[1] + y, on]),
  );
}

const GLYPHS = [
  // .notdef, obligatoire : un rectangle.
  {
    advance: 640,
    points: [
      [80, 0, 1],
      [80, 640, 1],
      [560, 640, 1],
      [560, 0, 1],
    ],
  },
  { advance: 250, points: [] }, // espace
  { advance: 720, points: drawCross() },
];

const boundsOf = (points) => {
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
};

/** Contour unique : en-tête, fin du contour, aucun programme, drapeaux, puis écarts en 16 bits. */
function encodeGlyph(points) {
  if (points.length === 0) return Buffer.alloc(0);
  const deltas = (axis) =>
    u16(...points.map((point, index) => point[axis] - (points[index - 1]?.[axis] ?? 0)));
  const flags = Buffer.from(points.map((point) => point[2]));
  return padToFour(
    Buffer.concat([u16(1, ...boundsOf(points)), u16(points.length - 1, 0), flags, deltas(0), deltas(1)]),
  );
}

/** Correspondance caractère → glyphe, format 4 : un segment par caractère, puis le segment final imposé. */
function encodeCharacterMap() {
  const segments = [
    [0x20, 1],
    [0xa0, 1],
    [CROSS_CODE_POINT, 2],
    [0xffff, 0x10000],
  ];
  const count = segments.length;
  const searchRange = 2 * 2 ** Math.floor(Math.log2(count));
  const codes = u16(...segments.map(([code]) => code));
  const table = Buffer.concat([
    u16(4, 16 + count * 8, 0, count * 2, searchRange, Math.log2(searchRange / 2), count * 2 - searchRange),
    codes,
    u16(0),
    codes,
    u16(...segments.map(([code, glyph]) => glyph - code)),
    u16(...segments.map(() => 0)),
  ]);
  // Deux entrées pour la même table : Unicode (0, 3) et Windows (3, 1).
  return Buffer.concat([u16(0, 2, 0, 3), u32(20), u16(3, 1), u32(20), table]);
}

function encodeNames() {
  const names = [
    [0, 'Dessin original du projet Vigilia, 2026'],
    [1, 'Vigilia Signes'],
    [2, 'Regular'],
    [3, 'Vigilia Signes 0.2'],
    [4, 'Vigilia Signes'],
    [5, 'Version 0.2'],
    [6, 'VigiliaSignes-Regular'],
    [13, 'Mozilla Public License, version 2.0'],
    [14, 'https://mozilla.org/MPL/2.0/'],
  ].map(([id, text]) => [id, Buffer.from(text, 'utf16le').swap16()]);
  let offset = 0;
  const records = names.map(([id, text]) => {
    const record = u16(3, 1, 0x409, id, text.length, offset);
    offset += text.length;
    return record;
  });
  return Buffer.concat([
    u16(0, names.length, 6 + names.length * 12),
    ...records,
    ...names.map(([, text]) => text),
  ]);
}

function encodeTables() {
  const outlines = GLYPHS.map((glyph) => encodeGlyph(glyph.points));
  const offsets = outlines.map((_, index) =>
    outlines.slice(0, index).reduce((total, { length }) => total + length, 0),
  );
  const glyf = Buffer.concat(outlines);
  const bounds = boundsOf(GLYPHS.flatMap((glyph) => glyph.points));
  const advances = GLYPHS.map((glyph) => glyph.advance);
  const largestPointCount = Math.max(...GLYPHS.map((glyph) => glyph.points.length));
  return {
    'OS/2': Buffer.concat([
      u16(4, 600, 400, 5, 0, 650, 600, 0, 75, 650, 600, 0, 350, 50, 250, 0),
      Buffer.alloc(10), // panose
      u32(0, 0, 0, 0),
      Buffer.from('VIGI'),
      u16(0x40, 0x20, CROSS_CODE_POINT, ASCENDER, DESCENDER, 0, ASCENDER, -DESCENDER),
      u32(1, 0),
      u16(400, CAP_HEIGHT, 0, 0x20, 1),
    ]),
    cmap: encodeCharacterMap(),
    glyf,
    head: Buffer.concat([
      u32(0x00010000, 0x00003333, 0, 0x5f0f3cf5), // version, révision 0.2, somme (écrite à la fin), signature
      u16(0x000b, UNITS_PER_EM),
      u32(0, 0, 0, 0), // dates de création et de modification : nulles, pour des octets constants
      u16(...bounds, 0, 8, 2, 1, 0),
    ]),
    hhea: Buffer.concat([
      u32(0x00010000),
      u16(
        ASCENDER,
        DESCENDER,
        0,
        Math.max(...advances),
        0,
        0,
        bounds[2],
        1,
        0,
        0,
        0,
        0,
        0,
        0,
        0,
        GLYPHS.length,
      ),
    ]),
    hmtx: Buffer.concat(
      GLYPHS.map(({ advance, points }) => u16(advance, points.length > 0 ? boundsOf(points)[0] : 0)),
    ),
    loca: u32(...offsets, glyf.length),
    // Version 1.0 : 32 octets. Il en manquait deux dans la police de la maquette, et Edge la refusait.
    maxp: Buffer.concat([
      u32(0x00010000),
      u16(GLYPHS.length, largestPointCount, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0),
    ]),
    name: encodeNames(),
    post: u32(0x00030000, 0, 0, 0, 0, 0, 0, 0),
  };
}

const checksum = (buffer) => {
  const padded = padToFour(buffer);
  let sum = 0;
  for (let offset = 0; offset < padded.length; offset += 4) sum = (sum + padded.readUInt32BE(offset)) >>> 0;
  return sum;
};

function buildFont() {
  const tables = Object.entries(encodeTables()).sort(([a], [b]) => (a < b ? -1 : 1));
  const searchRange = 16 * 2 ** Math.floor(Math.log2(tables.length));
  const header = Buffer.concat([
    u32(0x00010000),
    u16(tables.length, searchRange, Math.log2(searchRange / 16), tables.length * 16 - searchRange),
  ]);
  let offset = header.length + tables.length * 16;
  let headOffset = 0;
  const directory = tables.map(([tag, data]) => {
    if (tag === 'head') headOffset = offset;
    const record = Buffer.concat([Buffer.from(tag), u32(checksum(data), offset, data.length)]);
    offset += padToFour(data).length;
    return record;
  });
  const font = Buffer.concat([header, ...directory, ...tables.map(([, data]) => padToFour(data))]);
  font.writeUInt32BE((0xb1b0afba - checksum(font)) >>> 0, headOffset + 8);
  return font;
}

const font = buildFont();
if (!process.argv.includes('--check')) {
  writeFileSync(OUTPUT, font);
  console.log(`Vigilia Signes : ${font.length} octets écrits.`);
} else if (!existsSync(OUTPUT) || !readFileSync(OUTPUT).equals(font)) {
  console.error('VigiliaSignes-Regular.ttf ne vient pas de ce script : relancer sans --check.');
  process.exitCode = 1;
}
