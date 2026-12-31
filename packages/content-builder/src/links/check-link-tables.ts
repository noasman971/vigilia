/**
 * Contrôle des tables de renvois d'une base écrite. Elles ne sont d'aucune source : elles n'ont donc que des adresses, et seulement
 * vers des livres de cette base. Un livre au statut `a_clarifier` n'y est pas ; l'app publique n'a alors aucun renvoi vers lui.
 */
import type { DatabaseSync } from 'node:sqlite';
import type { BibleLinksDocument, CatenaLinksDocument, DailyQuotesDocument } from '@vigilia/content-schema';
import * as z from 'zod';

export const isLinkTable = (name: string): boolean => name.startsWith('links/');
/** « confessions », « 7.9 », « Tempora/Adv1-0 », « Post Missam ». Jamais une phrase. */
const ADDRESS = /^[\w.\-/]+(?: Missam)?$/u;

/** Chaque mot d'une valeur JSON, clés comprises. */
const listStrings = (value: unknown): readonly string[] => {
  if (typeof value === 'string') return [value];
  if (typeof value !== 'object' || value === null) return [];
  return Object.entries(value).flatMap(([key, inner]) => [key, ...listStrings(inner)]);
};

/** Livres que cette table nomme. */
function listLinkedBooks(name: string, content: unknown): readonly string[] {
  const [, kind, first = ''] = name.split('/');
  if (kind === 'book') return [first];
  if (kind === 'catena')
    return Object.values(content as CatenaLinksDocument).map((place) => place.split('/')[0] ?? '');
  if (kind === 'quotes') return Object.values(content as DailyQuotesDocument).map(([book]) => book);
  if (kind !== 'bible') return [];
  const { comments, citations } = content as BibleLinksDocument;
  return [...comments, ...citations].map(([book]) => book);
}

const rowsSchema = z.array(z.object({ name: z.string(), content: z.string() }));

/** @returns Ce qui ne va pas, une ligne par table et par défaut. */
export function checkLinkTables(database: DatabaseSync): string[] {
  const hasBook = database.prepare('SELECT 1 FROM documents WHERE name = ?');
  const rows = rowsSchema.parse(
    database.prepare("SELECT name, content FROM documents WHERE name LIKE 'links/%' ORDER BY name").all(),
  );
  return rows.flatMap(({ name, content }) => {
    const table: unknown = JSON.parse(content);
    if (listStrings(table).some((text) => !ADDRESS.test(text))) {
      return [`document « ${name} » : une table de renvois n'a que des adresses`];
    }
    return [...new Set(listLinkedBooks(name, table))]
      .filter((book) => hasBook.get(`book/${book}`) === undefined)
      .map((book) => `document « ${name} » : renvoi vers « ${book} », qui n'est pas dans cette base`);
  });
}
