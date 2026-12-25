/**
 * Adresse d'un texte dans la base, et sa lecture (docs/devotions.md, « Règles »). Pur : les textes arrivent en
 * argument. Rien n'est complété ni choisi ici : sans une réponse sûre, le texte est absent.
 */
import type { FileId, TextDomain, TextLookup } from '@vigilia/content-reader';

/** Morceau d'une section, en lignes comptées depuis 1. */
export type TextExcerpt = { readonly firstLine: number; readonly lineCount: number };

/** Adresse d'un texte dans la base. `excerpt` : morceau d'une section, au lieu de la section entière. */
export type TextAddress = {
  readonly domain: TextDomain;
  readonly file: FileId;
  readonly section: string;
  readonly excerpt?: TextExcerpt;
};

function cutExcerpt(text: string, { firstLine, lineCount }: TextExcerpt): string | null {
  const start = firstLine - 1;
  const lines = text.split('\n');
  const isInside = start >= 0 && lineCount > 0 && start + lineCount <= lines.length;
  return isInside ? lines.slice(start, start + lineCount).join('\n') : null;
}

/**
 * Texte latin à cette adresse, au caractère près.
 *
 * Une section qui dépend du jour ne se lit que par morceau : ses conditions ne sont pas résolues ici, et un test
 * avec la base vérifie qu'aucun morceau du catalogue n'en contient.
 * @returns `null` si le texte manque : section absente ou vide, à plusieurs variantes, sous condition, dépendante
 *   du jour ; morceau qui sort de sa section.
 */
export function readTextAt(texts: TextLookup, address: TextAddress): string | null {
  const [variant, ...others] = texts.findVariants(address.domain, address.file, address.section, 'la');
  if (variant === undefined || others.length > 0 || variant.variantCondition !== '') return null;
  if (address.excerpt === undefined && variant.isDayDependent) return null;
  const text = address.excerpt === undefined ? variant.text : cutExcerpt(variant.text, address.excerpt);
  return text === null || text.trim() === '' ? null : text;
}
