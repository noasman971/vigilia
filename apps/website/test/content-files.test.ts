// Dossiers de contenu : le public d'abord, le privé pour l'aperçu seulement.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import {
  findServedFiles,
  isPreview,
  listContentDirectories,
  readSiteTexts,
} from '../src/build/content-files.ts';

const root = mkdtempSync(join(tmpdir(), 'vigilia-site-'));
const [first, second] = [join(root, 'public'), join(root, 'prive')];
for (const directory of [first, second]) mkdirSync(join(directory, 'img'), { recursive: true });
writeFileSync(join(first, 'img/a.webp'), 'public');
writeFileSync(join(second, 'img/a.webp'), 'prive');
writeFileSync(join(second, 'img/b.webp'), 'prive');
writeFileSync(join(second, 'img/.DS_Store'), '');
writeFileSync(join(first, 'titres.json'), '{"2027-01-01":"Un"}');
writeFileSync(join(second, 'titres.json'), '{"2027-01-01":"Autre","2027-01-02":"Deux"}');
afterAll(() => rmSync(root, { recursive: true }));

describe('dossiers de contenu', () => {
  it('ne comptent le dossier privé que pour l’aperçu', () => {
    expect(isPreview({})).toBe(false);
    expect(listContentDirectories({ VIGILIA_SITE_PRIVE: second })).toEqual(['contenu']);
    expect(listContentDirectories({ VIGILIA_SITE_APERCU: '1', VIGILIA_SITE_PRIVE: second })).toEqual([
      'contenu',
      second,
    ]);
  });

  it('donnent la priorité au public : déplacer un fichier suffit', () => {
    const files = findServedFiles([first, second]);
    expect(files.get('img/a.webp')).toBe(join(first, 'img/a.webp'));
    expect(files.get('img/b.webp')).toBe(join(second, 'img/b.webp'));
    expect(files.has('img/.DS_Store')).toBe(false);
    expect(files.has('titres.json')).toBe(false);
    expect(readSiteTexts([first, second]).titles).toEqual({ '2027-01-01': 'Un', '2027-01-02': 'Deux' });
  });

  it('peuvent manquer', () => {
    expect(readSiteTexts([join(root, 'absent')]).titles).toEqual({});
  });
});
