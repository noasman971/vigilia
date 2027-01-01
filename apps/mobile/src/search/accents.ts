/** Accents d'un texte déjà décomposé (`normalize('NFD')`), ôtés en deux temps : les courants, puis les autres. Pur. */

/** Accents du français, du latin et des langues voisines : presque tous ceux des textes de l'app. */
const COMMON_ACCENTS = ['\u0301', '\u0300', '\u0302', '\u0327', '\u0308', '\u0303'] as const;
/** Ceux du grec, et les plus rares. */
const OTHER_ACCENTS = /[\u0300-\u036f]/g;

/** Un à un : bien plus rapide que par un motif. */
export function dropCommonAccents(text: string): string {
  let bare = text;
  for (const accent of COMMON_ACCENTS) bare = bare.replaceAll(accent, '');
  return bare;
}

/** À appeler en dernier : sur un texte qui n'a plus que des lettres simples, ce motif ne coûte rien. */
export const dropOtherAccents = (text: string): string => text.replace(OTHER_ACCENTS, '');
