import { describe, expect, test } from 'vitest';
import { isPublishableRightsStatus, RIGHTS_STATUSES, validateTextSource } from '../src/index.ts';

const VALID_SOURCE = {
  id: 'exemple-latin',
  nom: 'Exemple de source latine',
  auteurs: ['Projet exemple'],
  edition: 'Version 1, 2026',
  lien: 'https://example.org/source',
  licence: 'MIT',
  statut: 'licence_ouverte',
  preuve: 'Fichier LICENSE de la version 1',
  note: 'Source fictive pour les tests.',
};

function problemsOf(value: unknown): string[] {
  const result = validateTextSource(value);
  return result.success ? [] : result.problems;
}

describe('validateTextSource', () => {
  test('accepte une fiche complète, avec ou sans relecture', () => {
    expect(validateTextSource(VALID_SOURCE).success).toBe(true);
    const reviewed = { ...VALID_SOURCE, relecture: { relecteur: 'Relecteur A', date: '2026-12-01' } };
    expect(validateTextSource(reviewed).success).toBe(true);
  });

  test('refuse une fiche incomplète et nomme le champ manquant', () => {
    const withoutProof: Record<string, unknown> = { ...VALID_SOURCE };
    delete withoutProof.preuve;
    const problems = problemsOf(withoutProof);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(/^preuve : /);
  });

  test('refuse les champs vides, la liste d’auteurs vide et le lien invalide', () => {
    const problems = problemsOf({ ...VALID_SOURCE, nom: '   ', auteurs: [], lien: 'ftp://example.org' });
    expect(problems.map((problem) => problem.split(' : ')[0])).toEqual(['nom', 'auteurs', 'lien']);
  });

  test('refuse un statut inconnu, un champ inconnu et une date de relecture invalide', () => {
    const problems = problemsOf({
      ...VALID_SOURCE,
      statut: 'probablement_libre',
      license: 'MIT',
      relecture: { relecteur: 'Relecteur A', date: '01/12/2026' },
    });
    expect(problems).toHaveLength(3);
    expect(problems.join('\n')).toMatch(/statut/);
    expect(problems.join('\n')).toMatch(/license/);
    expect(problems.join('\n')).toMatch(/relecture\.date/);
  });

  test('refuse un identifiant qui ne suit pas le format des noms de fichiers', () => {
    expect(problemsOf({ ...VALID_SOURCE, id: 'Do Latin' })[0]).toMatch(/^id : identifiant attendu/);
  });
});

describe('isPublishableRightsStatus', () => {
  test('liste blanche : libre et licence_ouverte seulement', () => {
    const publishable = RIGHTS_STATUSES.filter((status) => isPublishableRightsStatus(status));
    expect(publishable).toEqual(['libre', 'licence_ouverte']);
    expect(isPublishableRightsStatus('statut_futur')).toBe(false);
  });
});
