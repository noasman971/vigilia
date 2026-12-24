// Contrastes des couleurs du site, lus dans tokens.css, en clair et en sombre.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const TOKENS = readFileSync(fileURLToPath(new URL('../src/styles/tokens.css', import.meta.url)), 'utf8');
const [LIGHT_BLOCK = '', DARK_BLOCK = ''] = TOKENS.split('@media (prefers-color-scheme: dark)');

const readColors = (css: string): Record<string, string> =>
  Object.fromEntries(
    [...css.matchAll(/--([\w-]+): (#[0-9a-f]{6});/g)].map(([, name, value]) => [name, value]),
  );
const LIGHT = readColors(LIGHT_BLOCK);
const THEMES = { clair: LIGHT, sombre: { ...LIGHT, ...readColors(DARK_BLOCK.split('@media')[0] ?? '') } };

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
  ...['violet', 'white', 'red', 'green', 'rose', 'black'].map((color) => ['day-ink', `day-${color}`]),
  ...['ink', 'soft', 'rubric', 'violet', 'gold', 'red', 'green', 'rose'].map((color) => [color, 'paper']),
  ...['ink', 'soft'].map((color) => [color, 'wash']),
  ...['night-ink', 'night-soft', 'day-ink'].map((color) => [color, 'night']),
] as [string, string][];

describe.each(Object.entries(THEMES))('contraste du thème %s', (_theme, colors) => {
  it.each(TEXT_PAIRS)('%s sur %s : au moins 4,5:1', (text, background) => {
    expect(computeContrast(colors[text] ?? '', colors[background] ?? '')).toBeGreaterThanOrEqual(4.5);
  });
});
