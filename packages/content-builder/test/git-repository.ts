// Dépôts Git jetables pour les tests, créés dans le dossier temporaire du système.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

/** Identité factice, pour les commits de test seulement. */
const TEST_GIT_IDENTITY = ['-c', 'user.name=Tests Vigilia', '-c', 'user.email=tests@vigilia.invalid'];

/** Lance Git dans un dossier et rend sa sortie. */
export function runGit(workingDirectory: string, args: string[]): string {
  return execFileSync('git', [...TEST_GIT_IDENTITY, ...args], {
    cwd: workingDirectory,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

/** Crée un dépôt Git vide dans le dossier temporaire du système. */
export function createTemporaryRepository(prefix: string): string {
  const root = mkdtempSync(join(tmpdir(), prefix));
  runGit(root, ['init', '--quiet']);
  return root;
}

/** Écrit un fichier, en créant ses dossiers. Le chemin utilise « / ». */
export function writeRepositoryFile(root: string, path: string, content: string | Uint8Array): void {
  const fullPath = join(root, ...path.split('/'));
  mkdirSync(dirname(fullPath), { recursive: true });
  writeFileSync(fullPath, content);
}

/** Supprime un dépôt de test. */
export function removeTemporaryRepository(root: string): void {
  rmSync(root, { recursive: true, force: true });
}
