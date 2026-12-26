// « npm run verifier-droits » et la bibliothèque publique : rien n'y entre sans une fiche au statut publiable, et rien ne
// s'y cache. Chaque essai abîme une base juste.
import { appendFileSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import type { ContentPaths } from '../../src/paths.ts';
import { verifyRights } from '../../src/rights-verification.ts';
import { buildLibrary } from '../../src/library/library-build.ts';
import { runGit } from '../git-repository.ts';
import {
  createLibraryRepository,
  makeSource,
  writeJson,
  writePrivateTexts,
  writeSource,
} from './library-fixtures.ts';

let paths: ContentPaths;

/** Dépôt jetable : fiches de fantaisie, sources du propriétaire ignorées par Git, bibliothèque publique construite. */
beforeEach(() => {
  paths = createLibraryRepository();
  runGit(paths.repositoryRoot, ['init', '--quiet']);
  writeFileSync(`${paths.repositoryRoot}/.gitignore`, 'content/build/\ncontent/private/\n');
  writeJson(`${paths.sourcesDirectory}/assets.json`, { assets: [] });
  writePrivateTexts(paths);
  buildLibrary({ paths, kind: 'public', report: () => undefined });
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
      publicLibrary: { verseCount: 35, documentCount: 0 },
    });
  });

  test('pas construite : rien à contrôler', () => {
    rmSync(paths.publicLibrary);
    expect(verifyRights(paths.repositoryRoot)).toMatchObject({ problems: [], publicLibrary: null });
  });
});

describe('texte sans droit de publication', () => {
  test('la bibliothèque privée, mise à la place de la publique', () => {
    buildLibrary({
      paths: { ...paths, privateLibrary: paths.publicLibrary },
      kind: 'private',
      report: () => undefined,
    });
    expect(listProblems()).toEqual([
      'genre « private », attendu « public »',
      ...['fillion', 'tours', 'vulgate'].map(
        (id) => `Bible « ${id} », fiche « bible-${id} » au statut « a_clarifier » : non publiable`,
      ),
      'document « rosary », fiche « chapelet-documents » au statut « a_clarifier » : non publiable',
    ]);
  });

  test('la même, renommée « public » à la main', () => {
    buildLibrary({
      paths: { ...paths, privateLibrary: paths.publicLibrary },
      kind: 'private',
      report: () => undefined,
    });
    alter("UPDATE metadata SET value = 'public'; UPDATE bibles SET rights_status = 'libre'");
    expect(listProblems()).toHaveLength(5);
  });

  test('un droit retiré après la construction', () => {
    writeSource(paths, makeSource('bible-crampon', 'autorisation_requise'));
    expect(listProblems()).toEqual([
      'Bible « crampon », fiche « bible-crampon » au statut « autorisation_requise » : non publiable',
    ]);
  });

  test('une fiche ôtée, ou qui change entre deux statuts publiables', () => {
    writeSource(paths, makeSource('bible-crampon', 'libre'));
    expect(listProblems()).toEqual([
      'Bible « crampon » au statut « licence_ouverte », « libre » dans sa fiche',
    ]);
    rmSync(`${paths.sourcesDirectory}/bible-crampon.json`);
    expect(listProblems()).toEqual(['Bible « crampon », aucune fiche valide « bible-crampon »']);
  });

  test('des versets dont la Bible n’est pas dans la table', () => {
    alter("INSERT INTO verses VALUES ('inconnue', 'gn', 1, 1, 'a', 0), ('inconnue', 'gn', 1, 2, 'b', 0)");
    expect(listProblems()).toEqual(['2 verset(s) de « inconnue », absente de la table des Bibles']);
  });

  test('un document que le catalogue ne connaît pas', () => {
    alter("INSERT INTO documents VALUES ('notes', 'texte de fantaisie')");
    expect(listProblems()).toEqual(['document « notes », aucune fiche valide']);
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
