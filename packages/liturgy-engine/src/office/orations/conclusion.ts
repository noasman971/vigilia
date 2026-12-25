// Conclusion ôtée d'une mémoire, d'après horas/specials/orationes.pl de Divinum Officium (`delconclusio` l. 627-649)
// (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Conclusion unique des mémoires (phase 5, lot L11 ; CR n. 249 ; `docs/office.md`, 8.2) : chaque mémoire perd la sienne,
 * et la dernière ôtée se dit une seule fois, à la fin. L'oraison du jour garde la sienne.
 *
 * Une mémoire à deux oraisons (S. Pierre et S. Paul, 22 février) n'en perd qu'une, la première : en 1960, la branche de
 * DO qui les ôte toutes deux ne joue pas (l. 634). Porté tel quel ; question au propriétaire (`docs/office.md`, 8.3).
 */

/**
 * Première ligne qui commence par « $ », sauf « $Oremus », et les lignes vides ou « _ » qui la suivent (l. 644).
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

/**
 * Vrai si le texte a une conclusion : après `separateConclusion`, celle de sa seconde oraison.
 * @param text Texte d'une mémoire.
 */
export function hasConclusion(text: string): boolean {
  return CONCLUSION.test(text);
}
