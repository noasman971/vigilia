/**
 * Forme des documents que l'app refuse s'ils ont un trou. Le dire ici, à la construction : sur le téléphone, la page
 * manquerait sans un mot.
 */
import { DAY_MEDITATIONS_DOCUMENT, dayMeditationsSchema } from '@vigilia/content-schema';
import type * as z from 'zod';

const SHAPES: ReadonlyMap<string, z.ZodType> = new Map([[DAY_MEDITATIONS_DOCUMENT, dayMeditationsSchema]]);

/** @throws Un document sans sa forme ; le message dit où, sans citer son texte. */
export function checkDocumentShapes(documents: readonly (readonly [name: string, content: unknown])[]): void {
  for (const [name, content] of documents) {
    const result = SHAPES.get(name)?.safeParse(content);
    if (result === undefined || result.success) continue;
    const places = result.error.issues.map(({ path }) => path.map(String).join('.') || 'document entier');
    throw new Error(`${name} : forme inattendue (${[...new Set(places)].join(', ')}).`);
  }
}
