// Chercher dans des textes repliés d'avance : les mêmes lignes qu'en repliant chaque texte à part (`answers`).
import { describe, expect, it } from 'vitest';
import { findLines, foldLines } from '../../src/search/folded-lines.ts';
import { answers, foldText, readSearchedWords } from '../../src/search/word-match.ts';

/** Accents, ligatures, signes collés, chiffres, grec, lettres d'autres alphabets, ligne vide, mot redit dans sa ligne. */
const TEXTS = [
  'Le vent, le vent ; et la mer.',
  'L’âme de l’aïeul « naïve » — œuvre… d’Élie',
  '',
  'Amen amen : AMENDE, ramener l’amont',
  'λόγος καὶ ὁ Θεός, puis ᾠδή',
  'בָּרָא élan, 12 noix et 1²3',
  'e\u0301lan\u00a0vital\u202f! ‹vent›-debout',
  'Judée, jus, et Æther cœur',
  'fin du vent',
] as const;
const LATIN = [
  'Mensæ magnæ in cælo',
  'Cœli enárrant',
  'mensas pœna',
  'Rosa, coena et prae',
  'ae oe',
] as const;

const split = (texts: readonly string[], language: 'fr' | 'la') => foldLines(texts.join('\n'), language);
const readAll = (texts: readonly string[], words: readonly string[], language: 'fr' | 'la') =>
  texts.flatMap((text, rank) => (answers(text, words, language) ? [rank] : []));

/** Chaque mot des textes, et chacun de ses débuts. */
const listTyped = (texts: readonly string[]) => [
  ...new Set(
    texts
      .flatMap((text) => text.match(/[\p{L}\p{M}\p{N}]+/gu) ?? [])
      .flatMap((word) => [...word].map((_, index) => word.slice(0, index + 1))),
  ),
];

describe('les mêmes lignes qu’en lisant chaque texte', () => {
  it.each([
    ['fr', TEXTS],
    ['la', LATIN],
  ] as const)('%s : chaque début de mot, seul, puis avec un autre', (language, texts) => {
    const lines = split(texts, language);
    expect(lines.starts).toHaveLength(texts.length);
    const typed = listTyped(texts);
    for (const word of typed) {
      for (const other of ['', ' ve', ' l', ' me']) {
        const words = readSearchedWords(word + other, language);
        if (words.length === 0) continue;
        expect([word + other, findLines(lines, words, language)]).toEqual([
          word + other,
          readAll(texts, words, language),
        ]);
      }
    }
  });

  it('une ligne ne répond qu’une fois, et le milieu d’un mot jamais', () => {
    const lines = split(TEXTS, 'fr');
    expect(findLines(lines, ['vent'], 'fr')).toEqual([0, 6, 8]);
    expect(findLines(lines, ['amen'], 'fr')).toEqual([3]);
    expect(findLines(lines, ['uvre'], 'fr')).toEqual([]);
  });

  it('un mot à cheval sur deux lignes n’existe pas ; sans mot, rien', () => {
    const lines = split(['la me', 'r bleue'], 'fr');
    expect(findLines(lines, ['mer'], 'fr')).toEqual([]);
    expect(findLines(lines, [], 'fr')).toEqual([]);
  });

  it('aucun texte : aucune ligne', () => {
    expect(findLines(foldLines('', 'fr'), ['mer'], 'fr')).toEqual([]);
  });
});

describe('ce que le repli ôte', () => {
  /** Le même repli, écrit sans rien chercher à gagner. */
  const foldSlowly = (text: string) =>
    text
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .replace(/[æœj]/g, (letter) => ({ æ: 'ae', œ: 'oe' })[letter] ?? 'i');
  const listCharacters = (test: RegExp) =>
    Array.from({ length: 0x110000 }, (_, code) => code)
      .filter((code) => code < 0xd800 || code > 0xdfff)
      .map((code) => String.fromCodePoint(code))
      .filter((character) => test.test(character));

  it('tout signe combinant d’Unicode s’ôte, et rien d’autre', () => {
    const kept = listCharacters(/\p{M}/u).filter((mark) => foldText(`a${mark}b`, 'fr') !== 'ab');
    expect(kept).toEqual([]);
    expect(foldText('a\u00b7b \u{1f600} ߊ', 'fr')).toBe('a\u00b7b \u{1f600} ߊ');
  });

  it('un signe remplacé par une espace n’est ni une lettre ni un chiffre', () => {
    const lost = listCharacters(/[\p{L}\p{N}]/u).filter(
      (character) => foldText(character, 'fr') !== foldSlowly(character),
    );
    expect(lost).toEqual([]);
    expect(foldText('« l’âme… — Élie » ‹œuvre›', 'fr')).toBe('  l ame    elie    oeuvre ');
  });
});
