// Construit le vrai site deux fois, avec un faux dossier privé dont chaque fichier porte une marque : le
// site public n'en contient aucune, l'aperçu les contient. Exige la base publique (npm run contenu).
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const MARK = 'MARQUE-PRIVEE';
const root = mkdtempSync(join(tmpdir(), 'vigilia-prive-'));
const privateDirectory = join(root, 'prive');
const TEXTS = {
  titres: { '2099-01-01': MARK },
  versets: { '2099-01-01': [MARK, MARK, MARK] },
  saints: { '01-01': [MARK, MARK, MARK] },
  evangiles: { '2099-01-01': MARK },
  prieres: { groupes: [[MARK, ['essai']]], textes: { essai: [MARK, null, MARK] } },
  chapelets: [['rosaire', MARK, MARK]],
};
const FILES = ['img/autel.webp', 'polices/essai.ttf', 'gravures/a.png', 'missel/index.html'];
/** Police de l'app, déjà publiée : le site la prend avant celle du dossier privé. */
const APP_FONT = 'polices/EBGaramond_400Regular.ttf';

function build(output: string, environment: Readonly<Record<string, string>>): Promise<number | null> {
  const script = fileURLToPath(new URL('../scripts/astro.js', import.meta.url));
  const child = spawn(process.execPath, [script, 'build', '--outDir', join(root, output)], {
    env: { ...process.env, VIGILIA_SITE_PRIVE: privateDirectory, ...environment },
    stdio: 'ignore',
  });
  return new Promise((resolve) => child.on('close', resolve));
}

/** Fichiers construits qui portent la marque. */
const findMarked = (output: string): string[] =>
  readdirSync(join(root, output), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    .filter((path) => readFileSync(path).includes(MARK));

beforeAll(async () => {
  for (const file of [...FILES, APP_FONT]) {
    mkdirSync(join(privateDirectory, file, '..'), { recursive: true });
    writeFileSync(join(privateDirectory, file), MARK);
  }
  for (const [name, text] of Object.entries(TEXTS)) {
    writeFileSync(join(privateDirectory, `${name}.json`), JSON.stringify(text));
  }
  expect(await build('public', { VIGILIA_SITE_APERCU: '' })).toBe(0);
  expect(await build('apercu', { VIGILIA_SITE_APERCU: '1' })).toBe(0);
}, 120_000);
afterAll(() => rmSync(root, { recursive: true }));

describe('dossier privé du site', () => {
  it('ne laisse rien dans le site public', () => {
    expect(findMarked('public')).toEqual([]);
  });

  it('se retrouve dans l’aperçu', () => {
    const marked = findMarked('apercu').map((path) => path.slice(join(root, 'apercu').length + 1));
    expect(marked).toEqual(
      expect.arrayContaining([...FILES.map((file) => join('contenu', file)), join('donnees', 'site.json')]),
    );
  });

  it('ne remplace pas une police de l’app', () => {
    const served = join(root, 'apercu', 'contenu', APP_FONT);
    expect(readFileSync(served).includes(MARK)).toBe(false);
  });
});
