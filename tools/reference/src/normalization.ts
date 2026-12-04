/**
 * Comparaison « aux espaces près » (ADR 0007, section 6.4), reprise de `cmp.py` du prototype.
 */
import { createHash } from 'node:crypto';

/**
 * Normalise les espaces : `[ \t]+` devient une espace, puis `\s*\n\s*` un seul saut de ligne, puis
 * `trim`. Les lignes vides disparaissent ; rien d'autre ne change (ni casse, ni accents, ni ponctuation).
 *
 * Écart connu avec `cmp.py` (Python) : `\s` et `trim` de JavaScript retiennent U+FEFF, Python non ;
 * Python retient U+001C à U+001F et U+0085, JavaScript non. Sans effet mesuré sur la copie épinglée.
 * @param text Texte brut.
 */
export function normalizeWhitespace(text: string): string {
  return text
    .replace(/[ \t]+/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .trim();
}

/**
 * Empreinte SHA-256 (hexadécimal minuscule) d'un texte **normalisé**, en UTF-8.
 * Sert au classement des écarts : un classement dont l'empreinte change est périmé.
 * @param text Texte brut : il est normalisé ici.
 */
export function computeNormalizedTextSha256(text: string): string {
  return createHash('sha256').update(normalizeWhitespace(text), 'utf8').digest('hex');
}

/** Où deux textes divergent, et un extrait de chacun autour de ce point. */
export type DifferenceLocation = {
  /** Position du premier caractère différent, en caractères Unicode (pas en unités UTF-16). */
  firstDifferenceIndex: number;
  vigiliaExcerpt: string;
  referenceExcerpt: string;
};

/** Caractères gardés avant et après le premier écart, comme `cmp.py`. */
const EXCERPT_BEFORE = 30;
const EXCERPT_AFTER = 70;

/**
 * Situe le premier écart entre deux textes déjà normalisés.
 * @param vigiliaText Texte de Vigilia.
 * @param referenceText Texte de Divinum Officium.
 */
export function locateFirstDifference(vigiliaText: string, referenceText: string): DifferenceLocation {
  const vigilia = Array.from(vigiliaText);
  const reference = Array.from(referenceText);
  const sharedLength = Math.min(vigilia.length, reference.length);
  let index = 0;
  while (index < sharedLength && vigilia[index] === reference[index]) index++;
  const start = Math.max(0, index - EXCERPT_BEFORE);
  const end = index + EXCERPT_AFTER;
  return {
    firstDifferenceIndex: index,
    vigiliaExcerpt: vigilia.slice(start, end).join(''),
    referenceExcerpt: reference.slice(start, end).join(''),
  };
}
