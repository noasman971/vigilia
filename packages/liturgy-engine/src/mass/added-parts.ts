// Parties ajoutées à l'Ordo, d'après missa/ordo.pl de Divinum Officium (`ordo` : « Full text » l. 35-39,
// `Prelude` l. 41-53, `Post Missam` l. 55-66) (licence MIT, Copyright (c) 2026 Divinum Officium). Avis
// complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Parties que la règle du formulaire ajoute à l'Ordo (`docs/messe.md`, « Parties ajoutées avant et après
 * la messe ») :
 *
 * - `Prelude` : la section [Prelude] du formulaire vient avant l'Ordo (Chandeleur, Cendres, Rameaux, messe
 *   chrismale) ;
 * - `Post Missam` : la section [Post Missam] vient après (Jeudi saint, messe in Cena Domini) ;
 * - `Full text` : l'Ordo est vidé et la règle devient « Prelude » : [Prelude] seule tient lieu de la
 *   messe (vendredi et samedi saints), et « Post Missam » n'est plus lu.
 *
 * Le plan annonce ces parties (`PlannedMass.addedParts`) ; la composition lit leur texte, par la même voie
 * que les propres (variantes, conditions, renvois gardés), sans les transformations de `getitem` : `ordo`
 * prend la section telle quelle. Un texte demandé et absent du formulaire est dit absent (marque
 * `⟦manquant …⟧`) ; Divinum Officium n'affiche alors rien.
 */
import type { FileId } from '@vigilia/content-schema';
import { matchesRule, type RuleLines } from '../data/rule-lines.ts';
import { recordStep, type ExplanationRecorder } from '../explanation/explanation-step.ts';
import { describeMissingTarget } from '../text/kept-references.ts';
import {
  openOfficeFile,
  readOfficeSection,
  type TextReader,
  type TextSource,
} from '../text/text-resolution.ts';
import { appendSectionBlankLine } from './proper-items.ts';

/** Sections du formulaire que la règle peut ajouter, dans l'ordre où elles sont rendues. */
export const ADDED_MASS_PARTS = ['Prelude', 'Post Missam'] as const;

/** Section ajoutée à l'Ordo par la règle. */
export type AddedMassPart = (typeof ADDED_MASS_PARTS)[number];

/** Une partie ajoutée : texte de la base (jetons gardés) et textes lus. */
export type ComposedPart = {
  readonly section: AddedMassPart;
  readonly text: string;
  readonly sources: readonly TextSource[];
};

/**
 * Parties ajoutées par la règle d'une messe. Propre à DO : aucun numéro du Code.
 * @param rule Règle du formulaire (`$rule`).
 * @param isFullText Règle « Full text » (`isFullTextMass`) : [Prelude] seule.
 */
export function listAddedParts(rule: RuleLines, isFullText: boolean): readonly AddedMassPart[] {
  if (isFullText) return ['Prelude'];
  const patterns: Readonly<Record<AddedMassPart, RegExp>> = {
    Prelude: /prelude/i,
    'Post Missam': /Post Missam/i,
  };
  return ADDED_MASS_PARTS.filter((part) => matchesRule(rule, patterns[part]));
}

/**
 * Note les parties ajoutées au carnet de la messe : une étape « Full text », ou une par partie.
 * @param recorder Carnet de la messe.
 * @param mass Numéro et formulaire de la messe, règle « Full text », parties ajoutées.
 */
export function recordAddedParts(
  recorder: ExplanationRecorder,
  mass: {
    readonly massNumber: number;
    readonly file: FileId | null;
    readonly isFullText: boolean;
    readonly addedParts: readonly AddedMassPart[];
  },
): void {
  const parameters = { mass: mass.massNumber, file: mass.file ?? '' };
  if (mass.isFullText) {
    recordStep(recorder, 'mass.full-text', parameters);
    return;
  }
  for (const part of mass.addedParts)
    recordStep(recorder, part === 'Prelude' ? 'mass.prelude' : 'mass.post-missam', parameters);
}

/**
 * Texte d'une partie ajoutée.
 * @param reader Lecteur des textes de la messe (ses sources ne sont pas touchées).
 * @param file Formulaire de la messe, ou `null`.
 * @param part Section demandée par la règle.
 */
export function composeAddedPart(reader: TextReader, file: FileId | null, part: AddedMassPart): ComposedPart {
  const own: TextReader = { ...reader, sources: [] };
  const text = file === null ? null : readOfficeSection(own, openOfficeFile(own, file), part);
  return {
    section: part,
    text:
      text === null
        ? `${describeMissingTarget({ file: file ?? '', section: part })}\n`
        : appendSectionBlankLine(text),
    sources: own.sources,
  };
}
