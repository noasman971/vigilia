import { describe, expect, test } from 'vitest';
import {
  isPublishableRightsStatus,
  RESERVED_SOURCE_IDS,
  RIGHTS_STATUSES,
  validateTextSource,
} from '../src/index.ts';

const VALID_SOURCE = {
  id: 'exemple-latin',
  name: 'Exemple de source latine',
  authors: ['Projet exemple'],
  edition: 'Version 1, 2026',
  url: 'https://example.org/source',
  license: 'MIT',
  rightsStatus: 'licence_ouverte',
  proof: 'Fichier LICENSE de la version 1',
  digitalFile: 'Fichiers texte du dépôt exemple, saisis par le projet.',
  note: 'Source fictive pour les tests.',
};

function problemsOf(value: unknown): string[] {
  const result = validateTextSource(value);
  return result.success ? [] : result.problems;
}

describe('validateTextSource', () => {
  test('accepte une fiche complète, avec ou sans relecture de la fiche', () => {
    expect(validateTextSource(VALID_SOURCE).success).toBe(true);
    const reviewed = { ...VALID_SOURCE, review: { reviewer: 'Relecteur A', reviewedOn: '2026-12-01' } };
    expect(validateTextSource(reviewed).success).toBe(true);
  });

  test('refuse une fiche incomplète et nomme le champ manquant', () => {
    const withoutProof: Record<string, unknown> = { ...VALID_SOURCE };
    delete withoutProof.proof;
    const problems = problemsOf(withoutProof);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(/^proof : /);
  });

  test('fichier numérique obligatoire et non vide', () => {
    const withoutDigitalFile: Record<string, unknown> = { ...VALID_SOURCE };
    delete withoutDigitalFile.digitalFile;
    expect(problemsOf(withoutDigitalFile)[0]).toMatch(/^digitalFile : /);
    expect(problemsOf({ ...VALID_SOURCE, digitalFile: '  ' })[0]).toMatch(/^digitalFile : /);
  });

  test('refuse les champs vides, la liste d’auteurs vide et le lien invalide', () => {
    const problems = problemsOf({ ...VALID_SOURCE, name: '   ', authors: [], url: 'ftp://example.org' });
    expect(problems.map((problem) => problem.split(' : ')[0])).toEqual(['name', 'authors', 'url']);
  });

  test('refuse les anciens noms français, comme des champs inconnus', () => {
    const problems = problemsOf({ ...VALID_SOURCE, nom: 'Ancien nom', statut: 'licence_ouverte' });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(/nom/);
    expect(problems[0]).toMatch(/statut/);
  });

  test('refuse un statut inconnu et une relecture incomplète ou mal datée', () => {
    expect(problemsOf({ ...VALID_SOURCE, rightsStatus: 'probablement_libre' })[0]).toMatch(
      /^rightsStatus : /,
    );
    expect(problemsOf({ ...VALID_SOURCE, review: { reviewer: 'Relecteur A' } })[0]).toMatch(
      /^review\.reviewedOn : /,
    );
    expect(
      problemsOf({ ...VALID_SOURCE, review: { reviewer: 'Relecteur A', reviewedOn: '01/12/2026' } })[0],
    ).toMatch(/^review\.reviewedOn : /);
  });

  test('ce qui reste à prouver : facultatif à tout statut, jamais vide', () => {
    expect(problemsOf({ ...VALID_SOURCE, toProve: 'L’accord de l’éditeur.' })).toEqual([]);
    expect(problemsOf({ ...VALID_SOURCE, rightsStatus: 'a_clarifier' })).toEqual([]);
    expect(problemsOf({ ...VALID_SOURCE, toProve: ' ' })[0]).toMatch(/^toProve : /);
  });

  test('aucun statut décidé par un collaborateur, ni statut à part pour le dépôt', () => {
    for (const rightsStatus of ['autorisation_accordee', 'retenu_par_nadleycode']) {
      expect(problemsOf({ ...VALID_SOURCE, rightsStatus })[0], rightsStatus).toMatch(/^rightsStatus : /);
    }
    expect(problemsOf({ ...VALID_SOURCE, repositoryRightsStatus: 'libre' })[0]).toMatch(
      /repositoryRightsStatus/,
    );
  });

  test('refuse un identifiant qui ne suit pas le format des noms de fichiers', () => {
    expect(problemsOf({ ...VALID_SOURCE, id: 'Do Latin' })[0]).toMatch(/^id : identifiant attendu/);
  });

  test('refuse l’identifiant réservé au manifeste des actifs', () => {
    expect(RESERVED_SOURCE_IDS).toEqual(['assets']);
    expect(problemsOf({ ...VALID_SOURCE, id: 'assets' })[0]).toMatch(/^id : identifiant réservé/);
  });
});

describe('isPublishableRightsStatus', () => {
  test('liste blanche : libre et licence_ouverte seulement', () => {
    const publishable = RIGHTS_STATUSES.filter((status) => isPublishableRightsStatus(status));
    expect(publishable).toEqual(['libre', 'licence_ouverte']);
    for (const status of ['statut_futur', 'autorisation_accordee', '']) {
      expect(isPublishableRightsStatus(status), status).toBe(false);
    }
  });
});
