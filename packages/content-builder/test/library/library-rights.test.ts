// « npm run verifier-droits » et la bibliothèque publique : rien n'y entre sans une fiche au statut publiable, et rien ne
// s'y cache. Chaque essai abîme une base juste.
import { appendFileSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { ContentPaths } from '../../src/paths.ts';
import { verifyRights } from '../../src/rights-verification.ts';
import { assembleLibrary } from '../../src/library/library-assembly.ts';
import { runGit } from '../git-repository.ts';
import {
  createLibraryRepository,
  makeSource,
  writeFolderBible,
  writeJson,
  writePrivateTexts,
  writeSource,
} from './library-fixtures.ts';

// Chaque test construit une base entière : 5 s ne suffisent pas sur un poste chargé.
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

let paths: ContentPaths;

/** Dépôt jetable : une Bible publiable, les textes du propriétaire ignorés par Git, bibliothèque publique construite. */
beforeEach(() => {
  paths = createLibraryRepository();
  runGit(paths.repositoryRoot, ['init', '--quiet']);
  writeFileSync(`${paths.repositoryRoot}/.gitignore`, 'content/build/\ncontent/private/\n');
  writeJson(`${paths.sourcesDirectory}/assets.json`, { assets: [] });
  writePrivateTexts(paths);
  writeFolderBible(paths, 'glaire', 5, 'licence_ouverte');
  assembleLibrary({ paths, kind: 'public', report: () => undefined });
});
afterEach(() => rmSync(paths.repositoryRoot, { recursive: true, force: true }));

/** Problèmes de la bibliothèque publique, sans leur début ni la commande à lancer, que chacun doit avoir. */
function listProblems(): string[] {
  const prefix = 'content/build/bibliotheque.sqlite : ';
  const remedy = '. Reconstruis-la : npm run contenu:bibliotheque.';
  const { problems } = verifyRights(paths.repositoryRoot);
  for (const problem of problems) {
    expect(problem.startsWith(prefix) && problem.endsWith(remedy), problem).toBe(true);
  }
  return problems.map((problem) => problem.slice(prefix.length, -remedy.length));
}

/** Met la bibliothèque privée à la place de la publique. */
const putPrivateLibrary = () =>
  assembleLibrary({
    paths: { ...paths, privateLibrary: paths.publicLibrary },
    kind: 'private',
    report: () => undefined,
  });

function alter(sql: string): void {
  const database = new DatabaseSync(paths.publicLibrary);
  // Un outil à la main n'aurait pas ces garde-fous.
  database.exec(`PRAGMA foreign_keys = OFF; ${sql}`);
  database.close();
}

describe('bibliothèque telle que construite', () => {
  test('aucun problème, et le résumé dit ce qui a été contrôlé', () => {
    expect(verifyRights(paths.repositoryRoot)).toMatchObject({
      problems: [],
      publicLibrary: { verseCount: 2, documentCount: 1 },
    });
  });

  test('vide, comme en CI : aucun problème', () => {
    rmSync(paths.privateLibraryTexts, { recursive: true });
    assembleLibrary({ paths, kind: 'public', report: () => undefined });
    expect(verifyRights(paths.repositoryRoot)).toMatchObject({
      problems: [],
      publicLibrary: { verseCount: 0, documentCount: 0 },
    });
  });

  test('pas construite : rien à contrôler', () => {
    rmSync(paths.publicLibrary);
    expect(verifyRights(paths.repositoryRoot)).toMatchObject({ problems: [], publicLibrary: null });
  });
});

describe('texte sans droit de publication', () => {
  const CLOSED_BIBLES = ['fillion', 'vulgate', 'tours'];
  const describeClosed = (id: string) => `fiche « ${id} » au statut « a_clarifier » : non publiable`;

  test('la bibliothèque privée, mise à la place de la publique', () => {
    putPrivateLibrary();
    const problems = listProblems();
    expect(problems).toContain('genre « private », attendu « public »');
    for (const id of CLOSED_BIBLES) {
      expect(problems).toContain(`Bible « ${id} », ${describeClosed(`bible-${id}`)}`);
      expect(problems).toContain(`source « bible-${id} », ${describeClosed(`bible-${id}`)}`);
    }
    // Les méditations du chapelet.
    expect(problems).toContain(`source « chapelet-documents », ${describeClosed('chapelet-documents')}`);
  });

  test('la même, renommée « public » à la main', () => {
    putPrivateLibrary();
    alter("UPDATE metadata SET value = 'public'; UPDATE bibles SET rights_status = 'libre'");
    const problems = listProblems();
    expect(problems).not.toContain('genre « private », attendu « public »');
    for (const id of CLOSED_BIBLES) {
      expect(problems).toContain(`Bible « ${id} », ${describeClosed(`bible-${id}`)}`);
    }
  });

  test('un droit retiré après la construction', () => {
    writeSource(paths, makeSource('bible-glaire', 'autorisation_requise'));
    const problem = 'fiche « bible-glaire » au statut « autorisation_requise » : non publiable';
    expect(listProblems()).toEqual([`Bible « glaire », ${problem}`, `source « bible-glaire », ${problem}`]);
  });

  test('une fiche qui change entre deux statuts publiables, puis ôtée', () => {
    writeSource(paths, makeSource('bible-glaire', 'libre'));
    expect(listProblems()).toEqual([
      'Bible « glaire » au statut « licence_ouverte », « libre » dans sa fiche',
      'source « bible-glaire » différente de sa fiche (rightsStatus)',
    ]);
    rmSync(`${paths.sourcesDirectory}/bible-glaire.json`);
    expect(listProblems()).toEqual([
      'Bible « glaire », aucune fiche valide « bible-glaire »',
      'source « bible-glaire », aucune fiche valide « bible-glaire »',
    ]);
  });

  test('une licence ou une mention changée depuis : l’app citerait l’ancienne', () => {
    writeSource(paths, {
      ...makeSource('bible-glaire', 'licence_ouverte'),
      license: 'Autre licence',
      toProve: 'Une preuve.',
    });
    expect(listProblems()).toEqual(['source « bible-glaire » différente de sa fiche (license, toProve)']);
  });

  test('une Bible dont la source n’est pas citée', () => {
    alter("UPDATE documents SET content = '[]' WHERE name = 'sources'");
    expect(listProblems()).toEqual([
      'Bible « glaire », dont la source « bible-glaire » manque au document « sources »',
      'document « commentary/glaire/gn/1 », sans fiche : aucune source ne le nomme',
    ]);
  });

  test('des versets dont la Bible n’est pas dans la table', () => {
    alter("INSERT INTO verses VALUES ('inconnue', 'gn', 1, 1, 'a', 0), ('inconnue', 'gn', 1, 2, 'b', 0)");
    expect(listProblems()).toEqual(['2 verset(s) de « inconnue », absente de la table des Bibles']);
  });

  test('un document que nulle source ne nomme', () => {
    alter("INSERT INTO documents VALUES ('notes', 'texte de fantaisie')");
    expect(listProblems()).toEqual(['document « notes », sans fiche : aucune source ne le nomme']);
  });

  test('un genre absent', () => {
    alter('DELETE FROM metadata');
    expect(listProblems()).toEqual(['genre « absent », attendu « public »']);
  });
});

describe('texte caché hors des tables', () => {
  test('une table ajoutée', () => {
    alter("CREATE TABLE brouillon (texte TEXT); INSERT INTO brouillon VALUES ('texte de fantaisie')");
    expect(listProblems()).toEqual(['objet hors du schéma version 1 : table « brouillon »']);
  });

  test('une Bible effacée de la version privée, sans VACUUM : ses versets sont encore dans le fichier', () => {
    const filler = 'texte de fantaisie '.repeat(20);
    alter(`WITH RECURSIVE numbers (n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM numbers WHERE n < 200)
      INSERT INTO verses SELECT 'fillion', 'gn', 1, n, '${filler}', 0 FROM numbers;
      DELETE FROM verses WHERE bible = 'fillion'`);
    expect(listProblems()).toEqual([
      expect.stringMatching(/^\d+ page\(s\) libre\(s\), où des données supprimées peuvent rester$/),
    ]);
  });

  test('des octets après la dernière page', () => {
    appendFileSync(paths.publicLibrary, 'texte de fantaisie');
    expect(listProblems()).toEqual([expect.stringMatching(/octets hors de la base$/)]);
  });
});

describe('bibliothèque à refaire', () => {
  test('un autre schéma', () => {
    alter('PRAGMA user_version = 7');
    expect(listProblems()).toEqual(['schéma version 7, attendu 1']);
  });

  test('un fichier qui n’est pas une base', () => {
    mkdirSync(dirname(paths.publicLibrary), { recursive: true });
    writeFileSync(paths.publicLibrary, 'pas une base, mais assez long pour en-tête'.repeat(10));
    expect(listProblems()).toEqual([expect.stringMatching(/^bibliothèque illisible \(/)]);
    expect(existsSync(paths.publicLibrary)).toBe(true);
  });
});
