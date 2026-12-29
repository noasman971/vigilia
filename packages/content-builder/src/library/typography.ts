/** Typographie française des textes du chapelet : signes et espaces seulement, aucune lettre ne change. */

const NO_BREAK_SPACE = String.fromCharCode(0xa0);

/** Un guillemet droit ouvre au début du texte, ou après une espace, une parenthèse ou un guillemet ouvrant. */
const OPENING_QUOTE = /(^|[\s(«])"/g;

/**
 * Met les apostrophes et les guillemets courbes, et les espaces insécables devant ; : ! ? et dans « ».
 * Les espaces de suite deviennent une seule ; celles du début et de la fin restent, pour les morceaux de phrase.
 */
export function applyFrenchTypography(text: string): string {
  return text
    .replace(/\s+/g, ' ')
    .replace(OPENING_QUOTE, '$1“')
    .replace(/"/g, '”')
    .replace(/'/g, '’')
    .replace(/(?<=\S) ?([;:!?]+)/g, `${NO_BREAK_SPACE}$1`)
    .replace(/« ?/g, `«${NO_BREAK_SPACE}`)
    .replace(/ ?»/g, `${NO_BREAK_SPACE}»`);
}
