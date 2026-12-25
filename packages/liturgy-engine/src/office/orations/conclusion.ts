// Conclusion ôtée d'une mémoire, d'après horas/specials/orationes.pl de Divinum Officium (`delconclusio` l. 628-649)
// (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Conclusion unique des mémoires (phase 5, lot L11 ; CR n. 249 ; `docs/office.md`, 8.2) : chaque mémoire perd la sienne,
 * et la dernière ôtée se dit une seule fois, à la fin. L'oraison du jour garde la sienne.
 */

/**
 * Première ligne qui commence par « $ », sauf « $Oremus », et les lignes vides ou « _ » qui la suivent. En 1960, la
 * branche de DO qui sépare « $Per » et « $Qui » ne joue pas (l. 632).
 */
const CONCLUSION = /^(\$(?!Oremus).*?(?:\n|$)(?:(?:_|\s*)(?:\n|$))*)/mu;

/** Texte sans sa conclusion, et la conclusion ôtée. */
export type SeparatedConclusion = {
  readonly text: string;
  /** Conclusion telle que la base l'écrit (« $Per Dominum »), ou `null` : le texte n'en a pas. */
  readonly conclusion: string | null;
};

/**
 * Sépare un texte de sa conclusion.
 * @param text Oraison d'une mémoire, ou mémoire entière.
 */
export function separateConclusion(text: string): SeparatedConclusion {
  const conclusion = CONCLUSION.exec(text)?.[1];
  if (conclusion === undefined) return { text, conclusion: null };
  return { text: text.replace(CONCLUSION, ''), conclusion };
}
