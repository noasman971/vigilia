// Semaine sainte, d'après Divinum Officium : missa/propers.pl (`evangelium`, Mandatum, l. 1068-1073 ;
// `norubr1` l. 1149-1159) (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la
// licence : THIRD_PARTY_LICENSES.md.
/**
 * Semaine sainte (lot P13 ; `docs/messe.md`, « Composition des propres ») : Jeudi saint, règle `Maundi`.
 * Après l'Évangile, deux « _ » puis la section [Maundi] du formulaire (lavement des pieds), sans ses
 * rubriques simples (lignes « ! » non doublées) ni ses passages entre parenthèses (`norubr1`, rubriques
 * non affichées : `$rubrics` = 0). Rubriques gardées (`showsRubrics`, ordinaire au fil) : lignes « ! »
 * telles quelles, passages entre parenthèses en marques `<<…>>`, comme dans les autres propres. Règle
 * « Full text » et parties ajoutées : `added-parts.ts`.
 */
import { readOfficeSection } from '../text/text-resolution.ts';
import type { MassTexts } from './mass-texts.ts';
import { appendSectionBlankLine } from './proper-items.ts';

/** `norubr1` : lignes « ! » simples et passages « (…) » ôtés, ou gardés avec la marque des rubriques. */
function applyMandatumRubrics(text: string, showsRubrics: boolean): string {
  if (showsRubrics) return text.replace(/\((.*?)\)/gu, (_match, inner: string) => `<<${inner}>>`);
  return text.replace(/^\s*!(?!!).*?\n/gmu, '').replace(/\(.*?\)/gu, '');
}

/**
 * Ajoute le Mandatum à l'Évangile si la règle dit `Maundi` (rubriques de 1960).
 * @param texts Composition.
 * @param evangelium Évangile composé.
 */
export function appendMandatum(texts: MassTexts, evangelium: string): string {
  if (!/Maundi/i.test(texts.rule) || texts.winner === null) return evangelium;
  const mandatum = readOfficeSection(texts.reader, texts.winner, 'Maundi');
  const text = mandatum === null ? '' : appendSectionBlankLine(mandatum);
  return `${evangelium}_\n_\n${applyMandatumRubrics(text, texts.showsRubrics)}`;
}
