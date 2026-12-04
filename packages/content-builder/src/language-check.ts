/**
 * Contrôle de langue (ADR 0007, section 4.4) : attraper un texte non latin étiqueté « la ».
 * Ce n'est pas une preuve de latinité.
 *
 * Méthode : mots sans accents ni majuscules, puis nombre d'occurrences de mots repères anglais et
 * français. Les listes évitent les mots qui sont aussi des formes latines (a, in, est, et, qui…).
 */

/** Nombre minimal de repères, avec une proportion suffisante. */
export const LANGUAGE_CHECK_MIN_MARKER_COUNT = 2;
/** Proportion minimale de repères parmi les mots du texte. */
export const LANGUAGE_CHECK_MIN_MARKER_RATIO = 0.1;
/** Nombre de repères qui suffit, quelle que soit la longueur du texte. */
export const LANGUAGE_CHECK_ABSOLUTE_MARKER_COUNT = 10;

/** Mots repères de l'anglais (64). `he` est écarté : c'est la lettre hébraïque des Lamentations. */
export const ENGLISH_MARKER_WORDS: readonly string[] = [
  'the',
  'and',
  'of',
  'to',
  'that',
  'with',
  'this',
  'which',
  'when',
  'from',
  'be',
  'by',
  'on',
  'are',
  'was',
  'were',
  'been',
  'they',
  'them',
  'their',
  'there',
  'not',
  'or',
  'but',
  'shall',
  'will',
  'who',
  'after',
  'into',
  'upon',
  'its',
  'our',
  'your',
  'she',
  'should',
  'would',
  'said',
  'then',
  'than',
  'these',
  'those',
  'what',
  'where',
  'here',
  'all',
  'priest',
  'priests',
  'bishop',
  'bishops',
  'pope',
  'virgin',
  'virgins',
  'martyrs',
  'companions',
  'abbot',
  'deacon',
  'king',
  'queen',
  'hermit',
  'lady',
  'saint',
  'saints',
  'feast',
  'sunday',
];

/**
 * Mots repères du français (56), sans accents puisque la normalisation les retire.
 * `une` est écarté : c'est aussi le vocatif latin de *unus*.
 */
export const FRENCH_MARKER_WORDS: readonly string[] = [
  'le',
  'la',
  'les',
  'du',
  'un',
  'pour',
  'sur',
  'avec',
  'que',
  'qu',
  'pas',
  'vous',
  'nous',
  'ils',
  'elle',
  'elles',
  'sont',
  'cette',
  'ces',
  'aux',
  'au',
  'ou',
  'il',
  'lui',
  'leur',
  'leurs',
  'son',
  'sa',
  'ses',
  'mais',
  'comme',
  'dont',
  'car',
  'ce',
  'sans',
  'tout',
  'tous',
  'toute',
  'toutes',
  'notre',
  'votre',
  'seigneur',
  'dieu',
  'eglise',
  'esprit',
  'gloire',
  'pere',
  'fils',
  'ainsi',
  'soit',
  'celui',
  'ceux',
  'etre',
  'ete',
  'avoir',
  'fait',
];

const ENGLISH_MARKERS = new Set(ENGLISH_MARKER_WORDS);
const FRENCH_MARKERS = new Set(FRENCH_MARKER_WORDS);

/** Langue soupçonnée par le contrôle. */
export type SuspectedLanguage = 'en' | 'fr';

/** Résultat du contrôle d'un texte. */
export type LanguageCheckResult = {
  wordCount: number;
  englishMarkerCount: number;
  frenchMarkerCount: number;
  suspectedLanguage: SuspectedLanguage | null;
};

function isTriggered(markerCount: number, wordCount: number): boolean {
  if (markerCount >= LANGUAGE_CHECK_ABSOLUTE_MARKER_COUNT) return true;
  return (
    markerCount >= LANGUAGE_CHECK_MIN_MARKER_COUNT &&
    markerCount / wordCount >= LANGUAGE_CHECK_MIN_MARKER_RATIO
  );
}

/**
 * Cherche dans un texte des repères d'anglais ou de français.
 * Une liste est déclenchée si elle compte au moins 10 occurrences, ou au moins 2 occurrences qui
 * font au moins 10 % des mots. Les deux : la plus forte (l'anglais à égalité).
 * @param text Texte à contrôler.
 */
export function checkTextLanguage(text: string): LanguageCheckResult {
  const normalized = text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const words = normalized.match(/\p{L}+/gu) ?? [];
  let englishMarkerCount = 0;
  let frenchMarkerCount = 0;
  for (const word of words) {
    if (ENGLISH_MARKERS.has(word)) englishMarkerCount++;
    if (FRENCH_MARKERS.has(word)) frenchMarkerCount++;
  }
  const isEnglishTriggered = isTriggered(englishMarkerCount, words.length);
  const isFrenchTriggered = isTriggered(frenchMarkerCount, words.length);
  let suspectedLanguage: SuspectedLanguage | null = null;
  if (isEnglishTriggered && isFrenchTriggered) {
    suspectedLanguage = frenchMarkerCount > englishMarkerCount ? 'fr' : 'en';
  } else if (isEnglishTriggered) suspectedLanguage = 'en';
  else if (isFrenchTriggered) suspectedLanguage = 'fr';
  return { wordCount: words.length, englishMarkerCount, frenchMarkerCount, suspectedLanguage };
}

/**
 * Nombre de repères de la langue soupçonnée.
 * @param result Résultat de `checkTextLanguage`.
 * @param suspectedLanguage Langue soupçonnée.
 */
export function countSuspectedLanguageMarkers(
  result: LanguageCheckResult,
  suspectedLanguage: SuspectedLanguage,
): number {
  return suspectedLanguage === 'en' ? result.englishMarkerCount : result.frenchMarkerCount;
}

/**
 * Nom de la langue soupçonnée, pour les messages : « de l'anglais », « du français ».
 * @param suspectedLanguage Langue soupçonnée.
 */
export function describeSuspectedLanguage(suspectedLanguage: SuspectedLanguage): string {
  return suspectedLanguage === 'en' ? "de l'anglais" : 'du français';
}
