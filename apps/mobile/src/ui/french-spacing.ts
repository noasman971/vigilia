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
