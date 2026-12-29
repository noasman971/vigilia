// Pages de texte : liens, avis de licence, et ce que le site ne doit pas dire.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { DIVINUM_OFFICIUM_NOTICE } from '../src/build/credits.ts';
import { buildPageUrl, buildSourceFileUrl, INFORMATION_PAGES, MAIN_PAGES } from '../src/build/links.ts';

const PAGES = fileURLToPath(new URL('../src/pages/', import.meta.url));
const REPOSITORY = fileURLToPath(new URL('../../../', import.meta.url));
const readPage = (name: string): string => readFileSync(PAGES + name, 'utf8');

describe('menus', () => {
  it('mènent à toutes les pages du site, sauf « Page introuvable »', () => {
    const linked = [...MAIN_PAGES, ...INFORMATION_PAGES].map(
      ({ path }) => `${path.slice(0, -1) || 'index'}.astro`,
    );
    expect([...linked, '404.astro'].toSorted()).toEqual(readdirSync(PAGES).toSorted());
  });

  it('gardent le sous-dossier où le site est servi', () => {
    expect(buildPageUrl('/', 'dons/')).toBe('/dons/');
    expect(buildPageUrl('/vigilia', 'credits/')).toBe('/vigilia/credits/');
  });
});

describe('crédits', () => {
  it('donnent l’avis de Divinum Officium tel que le dépôt le garde', () => {
    const document = readFileSync(`${REPOSITORY}docs/sources-et-droits.md`, 'utf8');
    const quoted = document.replace(/^> ?/gm, '').replace(/\s+/g, ' ');
    for (const paragraph of DIVINUM_OFFICIUM_NOTICE) expect(quoted).toContain(paragraph);
  });

  it('visent des fichiers qui existent', () => {
    const files = [...readPage('credits.astro').matchAll(/buildSourceFileUrl\('([^']+)'\)/g)].map(
      ([, file]) => file,
    );
    expect(files).toEqual(['LICENSE', 'THIRD_PARTY_LICENSES.md']);
    for (const file of files) expect(existsSync(`${REPOSITORY}${file}`)).toBe(true);
    expect(buildSourceFileUrl('LICENSE')).toMatch(/\/blob\/main\/LICENSE$/);
  });
});

describe('confidentialité', () => {
  const page = readPage('confidentialite.astro').replace(/\s+/g, ' ');

  it('nomme le seul serveur que l’application appelle, comme docs/vie-privee.md', () => {
    expect(readFileSync(`${REPOSITORY}docs/vie-privee.md`, 'utf8')).toContain("qu'un serveur");
    expect(page).toContain('confessio.fr');
    expect(page).toContain('adresse IP');
  });

  it('ne dit plus que l’application ne garde et n’envoie rien', () => {
    expect(page).not.toMatch(/ne garde rien|n’envoie rien|n’existe encore/);
  });

  it('dit ce qui n’est pas encore protégé', () => {
    for (const limit of ['encore en clair', 'iCloud', 'pas chiffré']) expect(page).toContain(limit);
  });
});

describe('textes à relire ou à fournir', () => {
  it('sont marqués', () => {
    for (const page of ['confidentialite.astro', 'mentions-legales.astro']) {
      expect(readPage(page)).toContain('isLegalDraft');
    }
    for (const page of ['confidentialite.astro', 'dons.astro', 'mentions-legales.astro']) {
      expect(readPage(page)).toContain('<ToProvide />');
    }
  });

  it('ne parlent pas de réduction d’impôt', () => {
    for (const page of readdirSync(PAGES)) expect(readPage(page)).not.toMatch(/imp[ôo]t|fiscal|déducti/i);
  });
});
