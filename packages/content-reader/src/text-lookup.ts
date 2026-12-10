/**
 * Lecture synchrone des textes pour la composition (`TextLookup`, ADR 0008, section 4.2).
 *
 * Chaque réponse est gardée en mémoire par clé : la base est en lecture seule, une même section est
 * souvent relue d'un jour à l'autre (communs, ordinaire). L'adaptateur prépare chaque requête une fois.
 */
import type { FileId, StoredVariant, TextDomain, TextLookup } from '@vigilia/content-schema';
import { CALENDAR_LANGUAGE, toStoredVariant } from './calendar-data.ts';
import type { SqlRows } from './sql-rows.ts';

const VARIANTS_SQL = `SELECT variant_condition, content, is_day_dependent FROM texts
  WHERE domain = ? AND file = ? AND section = ? AND language = ? ORDER BY position`;
const FILE_SQL = 'SELECT 1 AS found FROM texts WHERE domain = ? AND file = ? AND language = ? LIMIT 1';

/** Clé de cache sans ambiguïté (les noms de section contiennent des espaces). */
function makeCacheKey(parts: readonly string[]): string {
  return JSON.stringify(parts);
}

/**
 * Crée une lecture des textes sur une base de contenu.
 * @param rows Accès synchrone à la base.
 * @returns Un `TextLookup` qui garde chaque réponse ; une section absente rend un tableau vide.
 * @throws {ContentDatabaseError} `corrupt` (à la lecture) si une valeur n'a pas le type attendu.
 */
export function createTextLookup(rows: SqlRows): TextLookup {
  const variantsByKey = new Map<string, readonly StoredVariant[]>();
  const filesByKey = new Map<string, boolean>();
  return {
    findVariants(
      domain: TextDomain,
      file: FileId,
      section: string,
      language: string,
    ): readonly StoredVariant[] {
      const key = makeCacheKey([domain, file, section, language]);
      let variants = variantsByKey.get(key);
      if (variants === undefined) {
        variants = rows.all(VARIANTS_SQL, domain, file, section, language).map(toStoredVariant);
        variantsByKey.set(key, variants);
      }
      return variants;
    },
    hasFile(domain: TextDomain, file: FileId): boolean {
      const key = makeCacheKey([domain, file]);
      let found = filesByKey.get(key);
      if (found === undefined) {
        found = rows.all(FILE_SQL, domain, file, CALENDAR_LANGUAGE).length > 0;
        filesByKey.set(key, found);
      }
      return found;
    },
  };
}
