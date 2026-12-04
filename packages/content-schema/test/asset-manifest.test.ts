import { describe, expect, test } from 'vitest';
import { ASSET_MANIFEST_FILE_NAME, isRepositoryRelativePath, validateAssetManifest } from '../src/index.ts';

const ICON = {
  path: 'apps/mobile/assets/icon.png',
  origin: 'Dessin original du projet',
  license: 'MPL-2.0',
  rightsStatus: 'licence_ouverte',
  proof: 'Créé pour le dépôt',
  sha256: 'a'.repeat(64),
};

function problemsOf(value: unknown): string[] {
  const result = validateAssetManifest(value);
  return result.success ? [] : result.problems;
}

describe('validateAssetManifest', () => {
  test('nom du fichier : assets.json', () => {
    expect(ASSET_MANIFEST_FILE_NAME).toBe('assets.json');
  });

  test('accepte un manifeste vide ou complet', () => {
    expect(validateAssetManifest({ assets: [] }).success).toBe(true);
    expect(validateAssetManifest({ assets: [ICON] }).success).toBe(true);
  });

  test('refuse un actif incomplet', () => {
    const withoutLicense: Record<string, unknown> = { ...ICON };
    delete withoutLicense.license;
    expect(problemsOf({ assets: [withoutLicense] })[0]).toMatch(/^assets\.0\.license : /);
  });

  test('refuse les anciens noms français, comme des champs inconnus', () => {
    expect(problemsOf({ actifs: [] })).not.toEqual([]);
    const oldAsset = {
      chemin: ICON.path,
      origine: ICON.origin,
      licence: ICON.license,
      statut: ICON.rightsStatus,
      preuve: ICON.proof,
      sha256: ICON.sha256,
    };
    expect(problemsOf({ assets: [oldAsset] }).join('\n')).toMatch(/chemin/);
  });

  test('refuse une empreinte mal formée et un statut inconnu', () => {
    const problems = problemsOf({ assets: [{ ...ICON, rightsStatus: 'inconnu', sha256: 'A'.repeat(64) }] });
    expect(problems).toHaveLength(2);
    expect(problems[0]).toMatch(/^assets\.0\.rightsStatus : /);
    expect(problems[1]).toMatch(/^assets\.0\.sha256 : empreinte SHA-256 attendue/);
  });

  test('refuse un chemin déclaré deux fois', () => {
    expect(problemsOf({ assets: [ICON, ICON] })).toEqual([
      `assets.1.path : path déclaré deux fois : ${ICON.path}`,
    ]);
  });
});

describe('isRepositoryRelativePath', () => {
  test('chemins au format de Git seulement', () => {
    expect(isRepositoryRelativePath('apps/mobile/assets/icon.png')).toBe(true);
    expect(isRepositoryRelativePath('/apps/icon.png')).toBe(false);
    expect(isRepositoryRelativePath('apps\\icon.png')).toBe(false);
    expect(isRepositoryRelativePath('apps/../icon.png')).toBe(false);
    expect(isRepositoryRelativePath('./icon.png')).toBe(false);
    expect(isRepositoryRelativePath('')).toBe(false);
  });
});
