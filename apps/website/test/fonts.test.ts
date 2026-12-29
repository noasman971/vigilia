// Polices : le site prend celles de l'app, et ne nomme aucune police absente du dépôt.
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { FACES, FONT_LICENSE_FILE } from '../src/build/fonts.ts';

const APP_FONTS = fileURLToPath(new URL('../../mobile/assets/fonts/', import.meta.url));
const readSource = (path: string): string =>
  readFileSync(fileURLToPath(new URL(`../src/${path}`, import.meta.url)), 'utf8');

describe('polices', () => {
  it('sont toutes dans l’app, avec leur licence', () => {
    for (const { file } of FACES) expect(existsSync(APP_FONTS + file), file).toBe(true);
    expect(existsSync(APP_FONTS + FONT_LICENSE_FILE)).toBe(true);
  });

  it('sont les seules que nomment le style et les crédits', () => {
    expect([...new Set(FACES.map(({ family }) => family))]).toEqual(['EB Garamond']);
    expect(readSource('styles/global.css') + readSource('pages/credits.astro')).not.toContain('Cormorant');
  });

  it('n’écrivent pas « v » pour « u » en latin, même là où une règle « font: » efface les réglages', () => {
    const rule =
      /\[lang='la'\],\s+\[lang='la'\] \*,\s+\[lang='la'\]::first-letter,\s+\[lang='la'\] \*::first-letter \{\s+font-feature-settings: 'locl' 0 !important;/;
    expect(readSource('styles/global.css')).toMatch(rule);
  });

  it('couvrent chaque graisse du style', () => {
    const weights = new Set<number>(FACES.map(({ weight }) => weight));
    const used = [...readSource('styles/global.css').matchAll(/(?:font-weight: |^\s+)([5-9]00)\b/gm)];
    expect(used.length).toBeGreaterThan(0);
    for (const [, weight] of used) expect(weights.has(Number(weight)), weight).toBe(true);
  });
});
