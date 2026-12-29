// Contrastes des couleurs du site, lus dans tokens.css, en clair et en sombre.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const TOKENS = readFileSync(fileURLToPath(new URL('../src/styles/tokens.css', import.meta.url)), 'utf8');

/** Valeur de chaque couleur, dans un thème : `light-dark(claire, sombre)`, ou la même dans les deux. */
function readColors(index: 0 | 1): Record<string, string> {
  const colors: Record<string, string> = {};
  for (const [, selector = '', block = ''] of TOKENS.matchAll(/(:root[^{]*)\{([^}]*)\}/g)) {
    const day = /data-day='(\w+)'/.exec(selector)?.[1] ?? 'violet';
    for (const [, name = '', value = ''] of block.matchAll(/--([\w-]+): ([^;]+);/g)) {
      const pair = /^light-dark\((.+), (.+)\)$/.exec(value);
      const color = pair?.[index + 1] ?? value;
      const known = /^var\(--([\w-]+)\)$/.exec(color)?.[1];
      colors[name === 'mot' ? `mot-${day}` : name] = known === undefined ? color : (colors[known] ?? '');
    }
  }
  return colors;
}
const THEMES = { clair: readColors(0), sombre: readColors(1) };
const DAY_COLORS = ['violet', 'white', 'red', 'green', 'rose', 'black'];

/** Luminance relative d'une couleur (WCAG 2.2). */
function computeLuminance(color: string): number {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((start) => {
    const channel = Number.parseInt(color.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function computeContrast(first: string, second: string): number {
  const [dark = 0, light = 0] = [computeLuminance(first), computeLuminance(second)].toSorted((a, b) => a - b);
  return (light + 0.05) / (dark + 0.05);
}

/** Texte et fond, par leurs noms dans tokens.css. */
const TEXT_PAIRS = [
  ...DAY_COLORS.map((color) => ['iv', `day-${color}`]),
  ...DAY_COLORS.map((color) => [`mot-${color}`, 'bg']),
  ...['ink', 'soft', 'red'].flatMap((color) => [
    [color, 'bg'],
    [color, 'pan'],
  ]),
  ['bg', 'ink'],
  ['iv', 'night'],
] as [string, string][];

describe.each(Object.entries(THEMES))('contraste du thème %s', (_theme, colors) => {
  it.each(TEXT_PAIRS)('%s sur %s : au moins 4,5:1', (text, background) => {
    expect(computeContrast(colors[text] ?? '', colors[background] ?? '')).toBeGreaterThanOrEqual(4.5);
  });
});
