/**
 * Script d'une mémoire (phase 5, lot L11 ; `docs/office.md`, 8.2) : ses lignes, dans l'ordre et la forme de DO (`or`
 * l. 603-615 et 824-828), et la conclusion qu'elle perd. « _ » sépare la mémoire de ce qui la précède, l'antienne du
 * verset, et le verset de l'oraison.
 */
import type { HourScriptItem } from '../hour-provider.ts';
import { createScriptText } from '../minor-hours/script-parts.ts';
import type { HourAbsence } from '../office-types.ts';
import type { OfficeText, OfficeTexts } from '../texts/office-texts.ts';
import { separateConclusion } from './conclusion.ts';
import { readOfficeWord } from './oration-context.ts';

/** Ligne de DO entre deux textes. */
const SEPARATOR_LINE = '_\n';

/** Mémoire, sans sa conclusion. */
export type CommemorationScript = {
  readonly items: readonly HourScriptItem[];
  /** Conclusion ôtée, avec les sources de son texte, ou `null` : la mémoire n'en a pas. */
  readonly conclusion: OfficeText | null;
};

/** Textes d'une mémoire. */
export type CommemorationTexts = {
  /** Ligne de titre, séparateur compris (`describeCommemorationTitle`). */
  readonly title: readonly HourScriptItem[];
  readonly antiphon: OfficeText | HourAbsence;
  readonly versicle: OfficeText | HourAbsence;
  /** Oraison, conclusion comprise. */
  readonly collect: OfficeText | HourAbsence;
};

/**
 * Ligne de titre d'une mémoire : « !Commemoratio S. Marci Evangelistæ ». Le mot vient de la base (`Translate`). Un titre
 * qui manque est une absence, après ce mot.
 * @param texts Textes de l'heure.
 * @param title Titre de l'office commémoré, ou son absence.
 * @param separator Ce qui les sépare : « : » pour une vigile.
 */
export function describeCommemorationTitle(
  texts: OfficeTexts,
  title: OfficeText | HourAbsence,
  separator = '',
): readonly HourScriptItem[] {
  const isMissing = 'kind' in title;
  const { found, file } = readOfficeWord(texts, 'Commemoratio');
  if (found === null) {
    const word: HourAbsence = { kind: 'absence', file, section: 'Commemoratio' };
    return isMissing ? [word, title] : [word];
  }
  const text = `${SEPARATOR_LINE}!${found.text}${separator}`;
  if (isMissing) return [{ kind: 'script', text, sources: found.sources }, title];
  return [{ kind: 'script', text: `${text} ${title.text}`, sources: [...found.sources, ...title.sources] }];
}

/**
 * Sépare une mémoire de sa conclusion ; la conclusion garde les sources du texte dont elle vient.
 * @param found Oraison, ou mémoire entière.
 */
export function detachConclusion(found: OfficeText): {
  readonly rest: OfficeText;
  readonly conclusion: OfficeText | null;
} {
  const { text, conclusion } = separateConclusion(found.text);
  const { sources } = found;
  return { rest: { text, sources }, conclusion: conclusion === null ? null : { text: conclusion, sources } };
}

/**
 * Lignes d'une mémoire.
 * @param parts Titre, antienne, verset, oraison.
 */
export function buildCommemorationItems({
  title,
  antiphon,
  versicle,
  collect,
}: CommemorationTexts): CommemorationScript {
  const isMissing = 'kind' in collect;
  const { rest, conclusion } = isMissing ? { rest: collect, conclusion: null } : detachConclusion(collect);
  return {
    items: [
      ...title,
      createScriptText(antiphon, 'Ant. '),
      createScriptText(versicle, SEPARATOR_LINE),
      createScriptText(rest, `${SEPARATOR_LINE}$Oremus\n`),
    ],
    conclusion,
  };
}

/**
 * Mémoire que la base écrit en entier, titre compris.
 * @param found Mémoire, conclusion comprise.
 */
export function buildWrittenCommemoration(found: OfficeText): CommemorationScript {
  const { rest, conclusion } = detachConclusion(found);
  return { items: [createScriptText(rest, SEPARATOR_LINE)], conclusion };
}
