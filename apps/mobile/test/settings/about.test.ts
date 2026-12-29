/// <reference types="node" />
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  describeVersions,
  DIVINUM_OFFICIUM_NOTICE,
  FONT_CREDITS,
  listFontNames,
  SOURCE_CODE_URL,
} from '../../src/screens/settings/about.ts';
import type { ContentFacts } from '../../src/sheets/text-provenance.ts';

const findPath = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const joinWords = (text: string) => text.replace(/\s+/gu, ' ').trim();

const facts: ContentFacts = {
  builtOn: '2026-12-23',
  textVersion: '12159e715610',
  hasFrench: false,
  sources: [],
};

/** Polices dessinées pour Vigilia : elles n'ont pas de crédit à donner. */
const OWN_FONT_PREFIX = 'Vigilia';

describe('version et date', () => {
  it('s’écrivent en une phrase', () => {
    expect(describeVersions('0.0.0', facts)).toBe('Vigilia 0.0.0, textes du 23 décembre 2026.');
  });

  it('disent ce qui manque, sans l’inventer', () => {
    expect(describeVersions(null, { ...facts, builtOn: null })).toBe(
      'Vigilia, version non notée, date des textes non notée.',
    );
  });
});

describe('crédits', () => {
  const licenses = joinWords(readFileSync(findPath('../../../../THIRD_PARTY_LICENSES.md'), 'utf8'));

  it('gardent l’avis de Divinum Officium mot pour mot', () => {
    expect(licenses).toContain(joinWords(DIVINUM_OFFICIUM_NOTICE.join(' ')));
  });

  it('nomment les polices à la suite, avec un seul « et »', () => {
    expect(listFontNames().split(/, | et /u)).toEqual(FONT_CREDITS.map(({ name }) => name));
    expect(listFontNames().match(/ et /gu)).toHaveLength(1);
  });

  it('nomment chaque police embarquée venue d’ailleurs', () => {
    const directory = findPath('../../assets/fonts');
    const files = existsSync(directory)
      ? readdirSync(directory).filter((name) => /\.(ttf|otf)$/.test(name))
      : [];
    const borrowed = files.filter((name) => !name.startsWith(OWN_FONT_PREFIX));
    expect(borrowed.length).toBeGreaterThan(0);
    for (const name of borrowed) {
      expect(
        FONT_CREDITS.some((credit) => name.startsWith(credit.filePrefix)),
        name,
      ).toBe(true);
    }
  });

  it('ne mènent que vers des adresses sûres', () => {
    for (const url of [SOURCE_CODE_URL, ...FONT_CREDITS.map((credit) => credit.url)]) {
      expect(url).toMatch(/^https:\/\//);
    }
  });
});
