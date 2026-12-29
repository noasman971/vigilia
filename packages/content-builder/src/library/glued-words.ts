/**
 * Mots que les fichiers JSON ont collés : entre eux, l'édition passe à la ligne ou met un appel de note, et le fichier
 * a perdu cette coupure. On remet un blanc, aux seuls endroits de ces listes ; aucun signe ne change.
 */
import type { BibleSourceKey } from './library-catalogue.ts';

/**
 * Étiquettes de la Vulgate, collées au texte qui les suit : prologues, lettres hébraïques (psaume 118, Lamentations),
 * personnages du Cantique. Les plus longues d'abord.
 */
const VULGATE_LABELS: readonly string[] = [
  'Prologus',
  ...['Aleph', 'Beth', 'Ghimel', 'Daleth', 'He', 'Vau', 'Zain', 'Heth', 'Teth', 'Jod', 'Caph'],
  ...['Lamed', 'Mem', 'Nun', 'Samech', 'Ain', 'Phe', 'Sade', 'Coph', 'Res', 'Sin', 'Thau', 'Tau'],
  ...['Chorus Adolescentularum', 'Chorus Fratrum', 'Chorus', 'Sponsa', 'Sponsus'],
];

/** Étiquette, au début du verset ou après une espace, que touche une majuscule. */
const GLUED_LABEL = new RegExp(`(^|\\s)(${VULGATE_LABELS.join('|')})(?=\\p{Lu})`, 'gu');

/**
 * Coupures perdues de Crampon : « livre chapitre,verset », fin du premier mot, début du second. Chacune a été vue sur
 * la page du chapitre chez l'éditeur (https://ebible.org/francl/), le 26 décembre 2026.
 */
const CRAMPON_CUTS: readonly (readonly [verse: string, first: string, second: string])[] = [
  ['gn 27,28', 'donne', 'de'],
  ['nb 21,29', 'fugitifs', 'et'],
  ['nb 21,29', 'captives', 'à'],
  ['tb 8,7', 'et', 'fais'],
  ['ba 4,9', 'vous', 'la'],
  ['ba 4,29', 'malheur', 'vous'],
  ['ba 4,33', 'ruine', 'et'],
  ['ba 5,7', 'abaisser', 'à'],
  ['ba 5,8', 'odoriférants', 'ont'],
  ['ez 34,8', 'mêmes', 'et'],
  ['za 4,14', 'onction', 'qui'],
  ['za 5,1', 'rouleau', 'qui'],
  ['za 9,1', 'Sentence', 'Parole'],
  ['za 9,7', 'chef', 'en'],
  ['za 13,6', 'blessures', 'à'],
  ['lc 1,55', 'pères)', 'Envers'],
  ['lc 1,71', 'ennemis', 'Et'],
  ['lc 1,75', 'justice', 'Dignes'],
  ['lc 1,77', 'salut', 'Dans'],
  ['lc 2,29', 'serviteur', 'En'],
  ['lc 2,32', 'Nations', 'Et'],
  ['jn 1,12', 'pouvoir', 'de'],
  ['jn 1,14', 'Père)', 'tout'],
  ['jn 4,36', 'semeur', 'et'],
  ['jn 10,11', 'suis', 'le'],
  ['jn 17,8', 'suis', 'sorti'],
  ['ac 8,5', 'Philippe', 'étant'],
  ['ac 26,23', 'annoncerait', 'la'],
  ['1co 4,2', 'que', 'chacun'],
  ['1co 7,17', 'conduise', 'selon'],
  ['2co 6,16', 'mon', 'peuple'],
  ['col 3,9', 'homme', 'avec'],
  ['jude 1,9', 'une', 'sentence'],
];

/** Étiquette seule sur sa ligne, comme les lignes du Credo du chapelet. */
const separateLabels = (text: string): string =>
  text.replace(GLUED_LABEL, (_, before: string, label: string) => `${before === '' ? '' : '\n'}${label}\n`);

const separateCuts = (text: string, verse: string): string =>
  CRAMPON_CUTS.filter(([place]) => place === verse).reduce(
    (separated, [, first, second]) => separated.replace(first + second, `${first} ${second}`),
    text,
  );

/**
 * Remet un blanc entre deux mots que le fichier a collés.
 * @param text Verset, sans signe d'alinéa.
 * @param bible Bible du verset ; Fillion et Tours restent tels quels.
 * @param verse « livre chapitre,verset », avec la clé du livre : « lc 1,71 ».
 */
export function separateGluedWords(text: string, bible: BibleSourceKey, verse: string): string {
  if (bible === 'v') return separateLabels(text);
  return bible === 'c' ? separateCuts(text, verse) : text;
}

/** Vrai si une minuscule touche une majuscule : deux mots sont encore collés, ou la source a une faute. */
export const hasGluedWords = (text: string): boolean => /\p{Ll}\p{Lu}/u.test(text);
