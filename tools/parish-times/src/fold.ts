/** Mots repliés : sans accent, en minuscules, avec une seule sorte de tiret et d'apostrophe. Pur. */

/** Lettres barrées, que la décomposition d'Unicode laisse telles quelles. */
const BARRED: Readonly<Record<string, string>> = { ł: 'l', ø: 'o', đ: 'd', ß: 'ss', œ: 'oe', æ: 'ae' };

export const fold = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/gu, '')
    .toLowerCase()
    .replace(/[łøđßœæ]/gu, (letter) => BARRED[letter] ?? letter)
    .replace(/[’‘`´]/gu, "'")
    .replace(/[–—−]/gu, '-')
    .replace(/[\u00a0\u202f\u2009]/gu, ' ');

export const listWords = (text: string): string[] =>
  fold(text)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word !== '');
