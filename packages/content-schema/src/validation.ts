import * as z from 'zod';
import { assetManifestSchema, type AssetManifest } from './asset-manifest.ts';
import { textSourceSchema, type TextSource } from './text-source.ts';

/** Résultat d'une validation : la donnée typée, ou la liste des problèmes en français. */
export type ValidationResult<T> = { success: true; data: T } | { success: false; problems: string[] };

// Messages de zod en français pour cette validation seulement : rien de global n'est modifié.
const FRENCH_ERROR_MESSAGES = z.locales.fr().localeError;

function describeIssue(issue: z.core.$ZodIssue): string {
  const location = issue.path.length > 0 ? issue.path.map(String).join('.') : '(fiche entière)';
  return `${location} : ${issue.message}`;
}

/**
 * Valide une donnée extérieure avec un schéma zod.
 * @param schema Schéma à appliquer.
 * @param value Donnée lue, par exemple un JSON analysé.
 * @returns La donnée typée, ou un problème par champ fautif (« champ : message »).
 */
export function validateWithSchema<T>(schema: z.ZodType<T>, value: unknown): ValidationResult<T> {
  const result = schema.safeParse(value, { error: FRENCH_ERROR_MESSAGES });
  if (result.success) return { success: true, data: result.data };
  return { success: false, problems: result.error.issues.map(describeIssue) };
}

/**
 * Valide une fiche de source (content/sources/<id>.json).
 * @param value JSON analysé de la fiche.
 */
export function validateTextSource(value: unknown): ValidationResult<TextSource> {
  return validateWithSchema(textSourceSchema, value);
}

/**
 * Valide le manifeste des actifs (content/sources/assets.json).
 * @param value JSON analysé du manifeste.
 */
export function validateAssetManifest(value: unknown): ValidationResult<AssetManifest> {
  return validateWithSchema(assetManifestSchema, value);
}
