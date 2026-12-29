/** Mesures d'une police, en parts de sa taille (1 = la taille de la police). */
export interface FontMetrics {
  /** Hauteur au-dessus de la ligne de base. */
  ascent: number;
  /** Profondeur sous la ligne de base, positive. */
  descent: number;
  /**
   * Largeur d'un texte, sans le crénage (rapprochement de certaines lettres).
   * @throws {FontError} Si un caractère manque dans la police.
   */
  measureWidth(text: string): number;
}

/** Police illisible, ou caractère absent de la police. */
export class FontError extends Error {
  override name = 'FontError';
}

function findTables(font: DataView): Map<string, number> {
  const tables = new Map<string, number>();
  for (let index = 0; index < font.getUint16(4); index += 1) {
    const record = 12 + index * 16;
    const tag = String.fromCharCode(...[0, 1, 2, 3].map((byte) => font.getUint8(record + byte)));
    tables.set(tag, font.getUint32(record + 8));
  }
  return tables;
}

/** Sous-table Unicode au format 4, présente dans toute police TrueType ou OpenType courante. */
function findCharacterMap(font: DataView, cmap: number): number {
  for (let index = 0; index < font.getUint16(cmap + 2); index += 1) {
    const record = cmap + 4 + index * 8;
    const platform = font.getUint16(record);
    const subtable = cmap + font.getUint32(record + 4);
    const isUnicode = platform === 0 || (platform === 3 && font.getUint16(record + 2) === 1);
    if (isUnicode && font.getUint16(subtable) === 4) return subtable;
  }
  throw new FontError('Police non prise en charge : pas de table Unicode au format 4.');
}

/** Numéro du dessin d'un caractère, 0 s'il manque (format 4 : une suite de plages). */
function findGlyph(font: DataView, map: number, code: number): number {
  const doubledCount = font.getUint16(map + 6);
  for (let offset = 0; offset < doubledCount; offset += 2) {
    if (font.getUint16(map + 14 + offset) < code) continue;
    const start = font.getUint16(map + 16 + doubledCount + offset);
    if (start > code) return 0;
    const delta = font.getUint16(map + 16 + 2 * doubledCount + offset);
    const rangeAddress = map + 16 + 3 * doubledCount + offset;
    const range = font.getUint16(rangeAddress);
    if (range === 0) return (code + delta) % 65536;
    const glyph = font.getUint16(rangeAddress + range + 2 * (code - start));
    return glyph === 0 ? 0 : (glyph + delta) % 65536;
  }
  return 0;
}

/**
 * Lit les largeurs des lettres dans un fichier TrueType ou OpenType (.ttf, .otf). Les paroles sont ainsi
 * placées avec les vraies largeurs de la police qui les affichera, sans navigateur.
 * @param bytes Contenu du fichier.
 * @throws {FontError} Si le fichier n'est pas une police lisible.
 */
export function readFontMetrics(bytes: Uint8Array): FontMetrics {
  const font = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.byteLength < 12 || ![0x00010000, 0x4f54544f].includes(font.getUint32(0))) {
    throw new FontError("Ce fichier n'est pas une police .ttf ou .otf.");
  }
  const tables = findTables(font);
  const tableAt = (tag: string): number => {
    const offset = tables.get(tag);
    if (offset === undefined) throw new FontError(`Police incomplète : table « ${tag} » absente.`);
    return offset;
  };
  const unitsPerEm = font.getUint16(tableAt('head') + 18);
  const horizontalHeader = tableAt('hhea');
  const widthCount = font.getUint16(horizontalHeader + 34);
  const widths = tableAt('hmtx');
  const characterMap = findCharacterMap(font, tableAt('cmap'));

  const measureCharacter = (character: string): number => {
    const glyph = findGlyph(font, characterMap, character.codePointAt(0) ?? 0);
    if (glyph === 0) throw new FontError(`Caractère absent de la police : « ${character} ».`);
    return font.getUint16(widths + 4 * Math.min(glyph, widthCount - 1)) / unitsPerEm;
  };
  return {
    ascent: font.getInt16(horizontalHeader + 4) / unitsPerEm,
    descent: -font.getInt16(horizontalHeader + 6) / unitsPerEm,
    measureWidth: (text) => [...text].reduce((sum, character) => sum + measureCharacter(character), 0),
  };
}
