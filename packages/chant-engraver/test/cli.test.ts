import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { createTinyFont } from './support/fake-font.ts';

const CLI = join(import.meta.dirname, '../src/cli.ts');
// Node retire les types au démarrage : plusieurs secondes sur un poste chargé.
const TIMEOUT = 60_000;
let folder: string;

function runCli(...args: string[]) {
  return spawnSync(process.execPath, ['--experimental-strip-types', CLI, ...args], {
    encoding: 'utf8',
    env: { ...process.env, INIT_CWD: folder },
  });
}

const SETTINGS = ['--font', 'police.ttf', '--font-family', 'Test', '--lyric-size', '16', '--output', 'svg'];

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'vigilia-chant-'));
  writeFileSync(join(folder, 'police.ttf'), createTinyFont());
  writeFileSync(join(folder, 'essai.gabc'), 'name: Essai (pas un chant);\n%%\n(c4) a(c) b(d) é(e)');
  writeFileSync(join(folder, 'faute.gabc'), 'name: Faute;\n%%\n(c4) a(c b(d)');
});

afterEach(() => {
  rmSync(folder, { recursive: true });
});

describe('commande', () => {
  test('écrit un SVG par largeur', { timeout: TIMEOUT }, () => {
    const result = runCli('essai.gabc', ...SETTINGS, '--width', '200', '--width', '320');
    expect(result.status, result.stderr).toBe(0);
    expect(readdirSync(join(folder, 'svg')).sort()).toEqual(['essai-200.svg', 'essai-320.svg']);
    expect(readFileSync(join(folder, 'svg/essai-320.svg'), 'utf8')).toMatch(/^<svg .*<\/svg>\n$/s);
  });

  test('une partition fautive : code 1, rien n’est écrit', { timeout: TIMEOUT }, () => {
    const result = runCli('essai.gabc', 'faute.gabc', ...SETTINGS, '--width', '320');
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('faute.gabc : Parenthèse');
    expect(readdirSync(folder)).not.toContain('svg');
  });

  test('un argument manquant ou inconnu : code 2 et usage', { timeout: TIMEOUT }, () => {
    for (const args of [['essai.gabc'], ['essai.gabc', ...SETTINGS, '--width', '0'], ['--inconnu']]) {
      const result = runCli(...args);
      expect(result.status).toBe(2);
      expect(result.stderr).toContain('Usage');
    }
  });
});
