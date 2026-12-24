// Renvois gardés, d'après SetupString.pl de Divinum Officium (`$InclusionRegex` l. 305-312 ;
// `setupstring_parse_file`, ancrage l. 352-358 ; `setupstring`, résolution l. 813-842 ;
// `get_loadtime_inclusion` l. 513-540) (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet
// de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Développement des renvois gardés d'un texte dépendant du jour (lot P13 ; ADR 0008, section 6.4 ;
 * `docs/modele-de-donnees.md`, « Algorithme de la phase 2 », étape 3), après ses conditions :
 *
 * - `@Fichier:Section[:substitutions]` (ancré par la construction, ou écrit tel quel) : section lue
 *   comme `setupstring` la lit (domaine du lecteur, variante, conditions, renvois), sauts de ligne de
 *   fin réduits à un (`s/\n+$/\n/`), puis substitutions (`applyInclusionSubstitutions`) ;
 * - `@:Section` ou `@Fichier` (renvoi venu après une condition, non ancré) : fichier, ou section, du
 *   texte lu (`$1 || …`, `$2 || $key`) ;
 * - comme `$InclusionRegex` (`^\s*\@`, drapeau `m`), le renvoi avale les lignes blanches qui le
 *   précèdent et le saut de ligne qui le suit ;
 * - cible absente ce jour-là : marque `⟦manquant Fichier:Section⟧` (DO écrit « … is missing! » ; un
 *   texte absent s'affiche absent, jamais remplacé).
 *
 * Le commun pascal (`get_loadtime_inclusion`, l. 519-527) ne vaut pas à la messe (`!$missa`). Dans l'office,
 * la lecture d'une cible l'applique (`text-resolution.ts`, règle 5), d'après le fichier le plus externe.
 *
 * Un renvoi sans fichier d'un texte lui-même inclus : DO le cherche dans le fichier le plus externe, ce module
 * dans celui du texte. Aucun cas : les douze renvois sans fichier de la base sont dans `Psalterium/Special/Major
 * Special [Feria Ant 2]` et `[Feria Ant 3]`, que rien ne cite (relevé le 24 décembre 2026).
 */
import { applyInclusionSubstitutions, parseInclusion } from './perl-substitution.ts';

/** Fichier et section d'un renvoi, après les valeurs par défaut. */
export type ReferenceTarget = { readonly file: string; readonly section: string };

/** Lecture d'une cible : texte terminé par « \n », ou `null` si la section n'existe pas ce jour-là. */
export type ReferenceReader = (target: ReferenceTarget) => string | null;

/**
 * Marque d'une cible absente.
 * @param target Fichier et section visés.
 */
export function describeMissingTarget(target: ReferenceTarget): string {
  return `⟦manquant ${target.file}:${target.section}⟧`;
}

/** Marque d'une cible absente (`describeMissingTarget`), à la fin d'un texte. */
const FINAL_MISSING_MARK = /⟦manquant [^⟧]*⟧\s*$/u;

/**
 * Vrai si le texte finit par la marque d'une cible absente : rien ne doit s'y ajouter, la marque deviendrait illisible.
 * @param text Texte lu.
 */
export function endsWithMissingMark(text: string): boolean {
  return FINAL_MISSING_MARK.test(text);
}

/** Texte de la cible tel que `get_loadtime_inclusion` le rend, substitutions faites. */
function readInclusionText(target: ReferenceTarget, substitutions: string, read: ReferenceReader): string {
  const text = read(target);
  if (text === null) return `${describeMissingTarget(target)}\n`;
  const trimmed = text.replace(/\n+$/, '\n');
  return applyInclusionSubstitutions(trimmed, substitutions).text;
}

/** Sortie sans les lignes blanches de fin, que `^\s*` du renvoi avale. */
function removeTrailingBlankLines(output: string): string {
  const kept = output.replace(/\s+$/, '');
  return kept === '' ? '' : `${kept}\n`;
}

/**
 * Développe les renvois d'un texte (une passe : chaque cible est déjà développée par sa lecture).
 * @param text Texte après les conditions, terminé par « \n ».
 * @param where Fichier et section du texte (cible d'un renvoi sans fichier ou sans section).
 * @param read Lecture d'une cible.
 * @returns Le texte développé.
 */
export function expandKeptReferences(text: string, where: ReferenceTarget, read: ReferenceReader): string {
  const lines = text.split('\n');
  if (lines[lines.length - 1] === '') lines.pop();
  let output = '';
  for (const line of lines) {
    const inclusion = parseInclusion(line.replace(/^\s+/, ''));
    if (inclusion === null) {
      output += `${line}\n`;
      continue;
    }
    const target = { file: inclusion.file ?? where.file, section: inclusion.section ?? where.section };
    output =
      removeTrailingBlankLines(output) + readInclusionText(target, inclusion.substitutions ?? '', read);
  }
  return output;
}
