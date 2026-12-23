// Sources sans types servies à « node --jitless » : un petit module TypeScript, dans un dossier
// temporaire, chargé par un vrai processus Node.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  STRIPPED_SOURCES_LOADER_URL,
  STRIPPED_SOURCES_VARIABLE,
  stripSources,
} from '../../src/liturgy/stripped-sources.ts';

let directory: string;

beforeAll(() => {
  directory = realpathSync.native(mkdtempSync(join(tmpdir(), 'vigilia-stripped-')));
  mkdirSync(join(directory, 'inner'));
  writeFileSync(join(directory, 'inner', 'value.ts'), 'export const value: number = 41;\n');
  writeFileSync(
    join(directory, 'entry.ts'),
    "import { value } from './inner/value.ts';\nconst next: number = value + 1;\nconsole.log(next, typeof WebAssembly);\n",
  );
  writeFileSync(join(directory, 'note.md'), 'Pas du code.\n');
});

afterAll(() => rmSync(directory, { recursive: true, force: true }));

describe('stripSources', () => {
  it('chaque fichier .ts des sous-dossiers, par URL, sans ses types', () => {
    const sources = stripSources([directory]);
    expect(Object.keys(sources).sort()).toEqual(
      [join(directory, 'entry.ts'), join(directory, 'inner', 'value.ts')].map(
        (path) => pathToFileURL(path).href,
      ),
    );
    expect(sources[pathToFileURL(join(directory, 'inner', 'value.ts')).href]).not.toContain(': number');
  });

  it('le chargeur sert ces sources sous --jitless, où Node ne peut pas retirer les types', () => {
    const sourcesPath = join(directory, 'sources.json');
    writeFileSync(sourcesPath, JSON.stringify(stripSources([directory])));
    const child = spawnSync(
      process.execPath,
      ['--jitless', '--import', STRIPPED_SOURCES_LOADER_URL, join(directory, 'entry.ts')],
      { encoding: 'utf8', env: { ...process.env, [STRIPPED_SOURCES_VARIABLE]: sourcesPath } },
    );
    expect(child.stderr).not.toMatch(/Error/u);
    expect(child.stdout.trim()).toBe('42 undefined');
    expect(child.status).toBe(0);
  }, 60_000);
});
