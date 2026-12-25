import type { FontMetrics } from '../../src/index.ts';

/** Police imaginaire : chaque lettre fait la moitié de la taille. Aucun fichier de police n'est requis. */
export const FAKE_FONT_METRICS: FontMetrics = {
  ascent: 0.9,
  descent: 0.3,
  measureWidth: (text) => [...text].length * 0.5,
};

const GLYPH_WIDTHS = [0, 500, 250, 700, 300];

/**
 * Fabrique une police .ttf minuscule, sans dessin : « A » et « a » (500), « b » (250), « é » (700) et « - » (300),
 * pour 1 000 unités. « é » passe par le tableau des dessins, les autres par un décalage.
 */
export function createTinyFont(): Uint8Array {
  const head = new Uint8Array(54);
  new DataView(head.buffer).setUint16(18, 1000);
  const hhea = new Uint8Array(36);
  const hheaView = new DataView(hhea.buffer);
  hheaView.setInt16(4, 800);
  hheaView.setInt16(6, -200);
  hheaView.setUint16(34, GLYPH_WIDTHS.length);
  const hmtx = uint16Bytes(GLYPH_WIDTHS.flatMap((width) => [width, 0]));
  const cmap = uint16Bytes([
    ...[0, 1, 3, 1, 0, 12], // une sous-table Windows Unicode, à 12 octets
    ...[4, 58, 0, 10, 0, 0, 0], // format 4, cinq plages
    ...[0x2d, 0x41, 0x62, 0xe9, 0xffff, 0], // fins
    ...[0x2d, 0x41, 0x61, 0xe9, 0xffff], // débuts
    ...[65536 + 4 - 0x2d, 65536 + 1 - 0x41, 65536 - 0x60, 0, 1], // décalages
    ...[0, 0, 0, 4, 0], // « é » : quatre octets plus loin
    3, // dessin de « é »
  ]);
  return joinTables({ cmap, head, hhea, hmtx });
}

function uint16Bytes(values: number[]): Uint8Array {
  const bytes = new Uint8Array(values.length * 2);
  values.forEach((value, index) => new DataView(bytes.buffer).setUint16(index * 2, value));
  return bytes;
}

function joinTables(tables: Record<string, Uint8Array>): Uint8Array {
  const entries = Object.entries(tables);
  const start = 12 + entries.length * 16;
  const font = new Uint8Array(start + entries.reduce((sum, [, bytes]) => sum + bytes.length, 0));
  const view = new DataView(font.buffer);
  view.setUint32(0, 0x00010000);
  view.setUint16(4, entries.length);
  let offset = start;
  entries.forEach(([tag, bytes], index) => {
    font.set(new TextEncoder().encode(tag), 12 + index * 16);
    view.setUint32(12 + index * 16 + 8, offset);
    view.setUint32(12 + index * 16 + 12, bytes.length);
    font.set(bytes, offset);
    offset += bytes.length;
  });
  return font;
}
