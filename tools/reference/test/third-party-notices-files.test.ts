// Chaque fichier qui porte du code de Divinum Officium a sa ligne dans THIRD_PARTY_LICENSES.md. Un tel fichier se
// reconnaît à son avis, qui renvoie à ce document. Le test ne dit pas si la ligne est juste, ni si un fichier sans
// avis devrait en avoir un.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { REPOSITORY_ROOT } from '@vigilia/content-builder';

const NOTICES = 'THIRD_PARTY_LICENSES.md';

/** Lignes des tableaux du document. */
const ROWS = readFileSync(join(REPOSITORY_ROOT, NOTICES), 'utf8')
  .split('\n')
  .filter((line) => line.startsWith('|'));

/** Fichiers de code des paquets et des outils, sans leurs tests, en chemins du dépôt. */
function listSourceFiles(): string[] {
  const roots = ['packages', 'tools'].flatMap((parent) =>
    readdirSync(join(REPOSITORY_ROOT, parent)).flatMap((name) => [
      `${parent}/${name}/src`,
      `${parent}/${name}/perl`,
    ]),
  );
  return roots
    .filter((root) => existsSync(join(REPOSITORY_ROOT, root)))
    .flatMap((root) =>
      readdirSync(join(REPOSITORY_ROOT, root), { recursive: true, encoding: 'utf8' }).map(
        (file) => `${root}/${file.replaceAll('\\', '/')}`,
      ),
    )
    .filter((file) => /\.(?:ts|pl)$/u.test(file));
}

/** Une ligne cite un fichier par son chemin entier, ou par son dossier et son nom. */
function isCited(file: string): boolean {
  const nameStart = file.lastIndexOf('/') + 1;
  const [directory, name] = [file.slice(0, nameStart), file.slice(nameStart)];
  return ROWS.some(
    (row) => row.includes(`\`${file}\``) || (row.includes(`\`${directory}\``) && row.includes(`\`${name}\``)),
  );
}

describe('THIRD_PARTY_LICENSES.md : fichiers portés de Divinum Officium', () => {
  it('chaque fichier dont l’avis renvoie au document y est cité', () => {
    const ported = listSourceFiles().filter((file) =>
      readFileSync(join(REPOSITORY_ROOT, file), 'utf8').includes(NOTICES),
    );
    expect(ported.length).toBeGreaterThan(50);
    expect(ported.filter((file) => !isCited(file))).toEqual([]);
  });
});
