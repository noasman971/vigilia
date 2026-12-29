/**
 * Fichiers d'une série, sous `content/private/relecture/<nom>/`, que Git ignore :
 * - `relectures.json` : toutes les décisions, de la plus ancienne à la plus récente ;
 * - `reprise.json` : le dernier texte ouvert. Le perdre ne coûte rien.
 */
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as z from 'zod';
import { validateWithSchema } from '@vigilia/content-schema';
import { reviewSchema, type Review } from './reviews.ts';
import { parseJson } from './series.ts';

const reviewFileSchema = z.strictObject({ version: z.literal(1), reviews: z.array(reviewSchema) });
const placeSchema = z.strictObject({ key: z.string() });

export interface ReviewFiles {
  /** @throws Error si le fichier est abîmé : on ne repart jamais d'une liste vide. */
  readReviews(): readonly Review[];
  /** Ajoute une décision à celles du disque. @throws Error si elle n'a pas pu être enregistrée. */
  addReview(review: Review): void;
  readPlace(): string | null;
  keepPlace(key: string): void;
}

/** Écrit à côté, puis remplace d'un coup : une coupure laisse l'ancien fichier entier. */
function replaceFile(path: string, value: unknown): void {
  const passing = `${path}.tmp`;
  writeFileSync(passing, `${JSON.stringify(value, null, 1)}\n`, { flush: true });
  renameSync(passing, path);
}

function readReviewFile(path: string): readonly Review[] {
  if (!existsSync(path)) return [];
  const result = validateWithSchema(
    reviewFileSchema,
    parseJson(readFileSync(path, 'utf8'), 'relectures.json'),
  );
  if (result.success) return result.data.reviews;
  throw new Error(`relectures.json est abîmé, l'outil n'y touche pas :\n- ${result.problems.join('\n- ')}`);
}

function readPlaceFile(path: string): string | null {
  try {
    return placeSchema.parse(JSON.parse(readFileSync(path, 'utf8'))).key;
  } catch {
    return null;
  }
}

/** Ouvre les fichiers d'une série. Rien n'est gardé en mémoire : deux fenêtres ouvertes ne s'effacent pas. */
export function openReviewFiles(directory: string): ReviewFiles {
  const reviewsPath = join(directory, 'relectures.json');
  const placePath = join(directory, 'reprise.json');
  return {
    readReviews: () => readReviewFile(reviewsPath),
    addReview(review) {
      const reviews = [...readReviewFile(reviewsPath), review];
      try {
        replaceFile(reviewsPath, { version: 1, reviews });
      } catch (cause) {
        throw new Error('La relecture n’est pas enregistrée : le fichier n’a pas pu être écrit.', { cause });
      }
    },
    readPlace: () => readPlaceFile(placePath),
    keepPlace: (key) => replaceFile(placePath, { key }),
  };
}
