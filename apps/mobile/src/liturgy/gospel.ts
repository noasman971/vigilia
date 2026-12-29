/** Évangile d'une messe composée, à la lettre de la base. Pur. */
import type { ComposedMass } from '@vigilia/liturgy-engine';
import { parseMarkup, textOf, type Block, type MarkupContext } from '@vigilia/text-markup';

/** Contexte où se lit cette section : ses parenthèses se disent. */
export const GOSPEL_CONTEXT: MarkupContext = {
  domain: 'missa',
  parentheses: 'said',
  section: 'Evangelium',
};

/** Blocs de l'évangile ; `null` si la messe n'en a pas à part (Vendredi et Samedi saints). */
export function readGospel({ sections }: Pick<ComposedMass, 'sections'>): readonly Block[] | null {
  const gospel = sections.find(({ section }) => section === 'Evangelium');
  return gospel === undefined ? null : parseMarkup(gospel.text, GOSPEL_CONTEXT);
}

/** Référence latine de l'évangile (« Matt 23:34-39 »), ou `null` : la première que porte le texte. */
export function readGospelReference(blocks: readonly Block[]): string | null {
  const reference = blocks.find(({ kind }) => kind === 'reference');
  const text = reference === undefined ? '' : textOf(reference).trim();
  return text === '' ? null : text;
}
