/** « 1er » d'une date (`formatLongDate`). */
const FIRST_OF_MONTH = /\b1er\b/g;

/** Vrai exposant, comme « 1ʳᵉ classe ». EB Garamond a ces lettres ; Cormorant, la police des titres, ne les a pas. */
export const raiseOrdinals = (text: string): string => text.replace(FIRST_OF_MONTH, () => '1ᵉʳ');

/** Vrai si un texte écrit « 1ᵉʳ » ou « 1ʳᵉ » : en chiffres elzéviriens, ils se lisent « Iᵉʳ » et « Iʳᵉ ». */
export const writesFirst = (text: string): boolean => /1(?:ᵉʳ|ʳᵉ)/.test(text);

/** Espace insécable, écrite par son code : à l'œil, rien ne la distingue d'une espace ordinaire. */
const NO_BREAK_SPACE = String.fromCharCode(0xa0);

/**
 * Ponctuation française : jamais de « : » ni de « » » seul en début de ligne. Pour les textes de l'interface
 * seulement ; un texte prié n'est jamais retouché.
 */
export function protectFrenchSpacing(text: string): string {
  return text
    .replace(/ ([:;?!»%])/g, (_match, sign: string) => NO_BREAK_SPACE + sign)
    .replace(/« /g, () => `«${NO_BREAK_SPACE}`);
}
