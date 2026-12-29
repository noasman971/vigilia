/** Textes lus par une partie, pour la feuille « Source ». Pur. */
import type { TextSource } from '@vigilia/liturgy-engine';

/** Textes sans doublon, dans l'ordre. Les lignes lues dans un texte ne se montrent pas. */
export function listDistinctSources(read: Iterable<TextSource>): TextSource[] {
  const sources = new Map<string, TextSource>();
  for (const { domain, file, section, variantCondition } of read) {
    const key = [domain, file, section, variantCondition].join('|');
    if (!sources.has(key)) sources.set(key, { domain, file, section, variantCondition });
  }
  return [...sources.values()];
}
