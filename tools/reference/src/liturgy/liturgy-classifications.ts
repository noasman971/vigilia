/**
 * Classement des écarts de la comparaison liturgique : `tools/reference/liturgy-classifications.json`
 * (ADR 0008, sections 7.5 et 8.7).
 *
 * Un objet, de l'unité (`<date>|<domaine>[:<messe>]|<clé>`) vers son classement : catégorie,
 * décision (`decisionId`, facultative), raison courte en français, preuves (fichier et lignes de DO,
 * numéro du Code), et les deux valeurs exactes de l'écart. Un texte y est noté par son empreinte
 * (`sha256:<hex>` du texte normalisé), jamais en clair. Un classement dont l'unité n'est plus en écart,
 * ou dont une valeur a changé, est **périmé** : `--check` échoue. Exception : un jour ôté de la
 * comparaison (dépendant de la plateforme, hors de la plateforme de référence) ; son classement est
 * laissé de côté, avec un avertissement, et contrôlé sur la plateforme de référence.
 *
 * Le fichier ne garde que les écarts de la passe de fidélité (`divinum-officium`). Un écart dû à un
 * réglage n'y entre pas : il est attribué à sa décision (passe des réglages). La raison
 * `r1-pending-temporal-substitutions` est réservée au classement automatique de la garde R1.
 */
import { existsSync, readFileSync } from 'node:fs';
import { validateWithSchema } from '@vigilia/content-schema';
import * as z from 'zod';
import { DIFFERENCE_CATEGORIES, type DifferenceCategory } from '../classifications.ts';
import { describeRepositoryPath } from '../paths.ts';
import { isTextFamily, readUnitKey, type ComparableValue, type KeyFamily } from './comparable-day.ts';
import type { UnitOutcome } from './compare-days.ts';
import { computeTextFingerprint } from './normalize-liturgy.ts';
import { R1_PENDING_REASON } from './r1-pending.ts';

/** Empreinte d'un texte dans un classement. */
const TEXT_FINGERPRINT_PATTERN = /^sha256:[0-9a-f]{64}$/u;

const valueSchema = z.union([z.string(), z.number(), z.boolean(), z.null(), z.array(z.string())]);

const classificationSchema = z.strictObject({
  category: z.enum(DIFFERENCE_CATEGORIES),
  decisionId: z
    .string()
    .regex(/^[a-z][A-Za-z0-9]*$/u)
    .optional(),
  reason: z
    .string()
    .trim()
    .min(1)
    .refine((reason) => reason !== R1_PENDING_REASON, {
      error: `raison réservée au classement automatique de la garde R1 (${R1_PENDING_REASON})`,
    }),
  evidence: z.array(z.string().trim().min(1)).min(1),
  vigiliaValue: valueSchema,
  referenceValue: valueSchema,
});

/** Un classement. */
export type LiturgyClassification = z.infer<typeof classificationSchema>;

function isTextValueRecorded(value: ComparableValue): boolean {
  return value === null || (typeof value === 'string' && TEXT_FINGERPRINT_PATTERN.test(value));
}

/** Contenu du fichier : unité → classement ; unités valides, textes par empreinte. */
export const liturgyClassificationsFileSchema = z
  .record(z.string(), classificationSchema)
  .superRefine((value, context) => {
    for (const [unit, classification] of Object.entries(value)) {
      const key = readUnitKey(unit);
      if (key === null) {
        context.addIssue({ code: 'custom', path: [unit], message: 'unité inconnue ou mal formée' });
      } else if (
        isTextFamily(key.family) &&
        !(
          isTextValueRecorded(classification.vigiliaValue) &&
          isTextValueRecorded(classification.referenceValue)
        )
      ) {
        context.addIssue({
          code: 'custom',
          path: [unit],
          message: 'texte attendu en empreinte « sha256:<hex> » ou null',
        });
      }
    }
  });

/** Classements, par unité. */
export type LiturgyClassifications = Record<string, LiturgyClassification>;

/**
 * Lit et valide le fichier des classements.
 * @param path Chemin du fichier.
 * @throws Error en français si le fichier manque ou est invalide.
 */
export function readLiturgyClassifications(path: string): LiturgyClassifications {
  const label = describeRepositoryPath(path);
  if (!existsSync(path)) throw new Error(`${label} absent : il doit exister, même vide (« {} »).`);
  const result = validateWithSchema(liturgyClassificationsFileSchema, JSON.parse(readFileSync(path, 'utf8')));
  if (!result.success) throw new Error(`${label} invalide :\n- ${result.problems.join('\n- ')}`);
  return result.data;
}

/**
 * Valeur telle qu'écrite dans un classement ou un rapport sans texte : un texte devient son empreinte.
 * @param family Famille de l'unité.
 * @param value Valeur comparée (texte normalisé en clair pour les propres).
 */
export function recordComparableValue(family: KeyFamily, value: ComparableValue): ComparableValue {
  return isTextFamily(family) && typeof value === 'string' ? computeTextFingerprint(value) : value;
}

/** Classement automatique (garde R1). */
export type AutomaticClassification = { category: DifferenceCategory; reason: string; evidence: string[] };

/** Un écart de la passe de fidélité, avec son classement. */
export type ClassifiedOutcome = {
  outcome: UnitOutcome;
  /** `unclassified` : aucun classement valable. */
  category: DifferenceCategory | 'unclassified';
  classification: LiturgyClassification | AutomaticClassification | null;
  isAutomatic: boolean;
};

/** Un classement périmé : l'unité n'est plus en écart, ou ses valeurs ont changé. */
export type StaleLiturgyClassification = { unit: string; reason: 'no-longer-different' | 'values-changed' };

/** Résultat du classement. */
export type LiturgyClassificationOutcome = {
  differences: ClassifiedOutcome[];
  stale: StaleLiturgyClassification[];
  /**
   * Unités classées dont le jour est ôté de la comparaison (jour dépendant de la plateforme, hors de la
   * plateforme de référence) : ni périmées ni contrôlées ici, signalées en avertissement.
   */
  skipped: string[];
};

function haveSameValues(classification: LiturgyClassification, outcome: UnitOutcome): boolean {
  const recorded = (value: ComparableValue) => JSON.stringify(recordComparableValue(outcome.family, value));
  return (
    JSON.stringify(classification.vigiliaValue) === recorded(outcome.vigiliaValue) &&
    JSON.stringify(classification.referenceValue) === recorded(outcome.referenceValue)
  );
}

function classifyOutcome(
  outcome: UnitOutcome,
  classification: LiturgyClassification | undefined,
  classifyAutomatically: (outcome: UnitOutcome) => AutomaticClassification | null,
): ClassifiedOutcome {
  if (classification !== undefined && haveSameValues(classification, outcome)) {
    return { outcome, category: classification.category, classification, isAutomatic: false };
  }
  const automatic = classification === undefined ? classifyAutomatically(outcome) : null;
  if (automatic !== null)
    return { outcome, category: automatic.category, classification: automatic, isAutomatic: true };
  return { outcome, category: 'unclassified', classification: null, isAutomatic: false };
}

/** Classements périmés, hors des jours ôtés ; et ceux des jours ôtés, laissés de côté. */
function checkRecordedClassifications(
  differences: readonly UnitOutcome[],
  classifications: LiturgyClassifications,
  excludedDates: ReadonlySet<string>,
): Pick<LiturgyClassificationOutcome, 'stale' | 'skipped'> {
  const byUnit = new Map(differences.map((outcome) => [outcome.unit, outcome]));
  const stale: StaleLiturgyClassification[] = [];
  const skipped: string[] = [];
  for (const [unit, classification] of Object.entries(classifications)) {
    const outcome = byUnit.get(unit);
    if (excludedDates.has(readUnitKey(unit)?.date ?? '')) skipped.push(unit);
    else if (outcome === undefined) stale.push({ unit, reason: 'no-longer-different' });
    else if (!haveSameValues(classification, outcome)) stale.push({ unit, reason: 'values-changed' });
  }
  return { stale, skipped };
}

/**
 * Rapproche les écarts de la passe de fidélité de leurs classements.
 * @param differences Unités en écart (`different`).
 * @param classifications Classements du fichier.
 * @param classifyAutomatically Classement automatique (garde R1) d'un écart sans classement écrit.
 * @param excludedDates Jours ôtés de la comparaison (hors de la plateforme de référence) : leurs
 *   classements ne sont pas jugés périmés (ADR 0008, section 8.9).
 */
export function applyLiturgyClassifications(
  differences: readonly UnitOutcome[],
  classifications: LiturgyClassifications,
  classifyAutomatically: (outcome: UnitOutcome) => AutomaticClassification | null,
  excludedDates: ReadonlySet<string> = new Set(),
): LiturgyClassificationOutcome {
  return {
    differences: differences.map((outcome) =>
      classifyOutcome(outcome, classifications[outcome.unit], classifyAutomatically),
    ),
    ...checkRecordedClassifications(differences, classifications, excludedDates),
  };
}
