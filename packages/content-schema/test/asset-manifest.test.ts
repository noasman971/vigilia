import { describe, expect, test } from 'vitest';
import { isRepositoryRelativePath, validateAssetManifest } from '../src/index.ts';

const ICON = {
  chemin: 'apps/mobile/assets/icon.png',
  origine: 'Dessin original du projet',
  licence: 'MPL-2.0',
  statut: 'licence_ouverte',
  preuve: 'Créé pour le dépôt',
  sha256: 'a'.repeat(64),
};

describe('validateAssetManifest', () => {
  test('accepte un manifeste vide ou complet', () => {
    expect(validateAssetManifest({ actifs: [] }).success).toBe(true);
    expect(validateAssetManifest({ actifs: [ICON] }).success).toBe(true);
  });

  test('refuse un actif incomplet', () => {
    const withoutLicence: Record<string, unknown> = { ...ICON };
    delete withoutLicence.licence;
    const result = validateAssetManifest({ actifs: [withoutLicence] });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.problems[0]).toMatch(/^actifs\.0\.licence : /);
  });

  test('refuse une empreinte mal formée et un statut inconnu', () => {
    const result = validateAssetManifest({
      actifs: [{ ...ICON, statut: 'inconnu', sha256: 'A'.repeat(64) }],
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.problems).toHaveLength(2);
      expect(result.problems[0]).toMatch(/^actifs\.0\.statut : /);
      expect(result.problems[1]).toMatch(/^actifs\.0\.sha256 : empreinte SHA-256 attendue/);
    }
  });

  test('refuse un chemin déclaré deux fois', () => {
    const result = validateAssetManifest({ actifs: [ICON, ICON] });
    expect(result.success).toBe(false);
    if (!result.success)
      expect(result.problems).toEqual([`actifs.1.chemin : chemin déclaré deux fois : ${ICON.chemin}`]);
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
