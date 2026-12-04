/**
 * Classement des écarts (ADR 0007, section 6.5) : `tools/reference/classifications.json`, versionné.
 *
 * Chaque écart `different` ou `missing-from-vigilia` reçoit une catégorie et une explication courte,
 * en français, sans recopier de texte liturgique. Les empreintes SHA-256 des deux textes **normalisés**
 * (`null` pour un texte absent) lient le classement à l'écart vu : si une empreinte ne correspond
 * plus, ou si la clé n'a plus ce statut, le classement est **périmé**.
 *
 * Aucune règle de rubrique n'est tranchée par l'outil : `owner-decision` renvoie au propriétaire.
 */
import { readFileSync } from 'node:fs';
import { TEXT_DOMAINS, validateWithSchema, type TextDomain } from '@vigilia/content-schema';
import * as z from 'zod';
import type { FidelityEntry, FidelityStatus } from './fidelity-comparison.ts';
import { computeNormalizedTextSha256 } from './normalization.ts';
import { describeSectionKey } from './reference-dump.ts';

/** Catégories d'écart. */
export const DIFFERENCE_CATEGORIES = [
  /** Bug chez nous : à corriger dans une PR à part, avec la liste des textes changés. */
  'vigilia-bug',
  /** Bug chez Divinum Officium : à signaler en amont, notre texte reste. */
  'divinum-officium-bug',
  /** Choix documenté (ADR, docs/) : l'écart est voulu. */
  'documented-choice',
  /** Dépend d'une règle de rubrique ou d'un choix de contenu : citer la règle, le propriétaire tranche. */
  'owner-decision',
] as const;

/** Catégorie d'écart. */
export type DifferenceCategory = (typeof DIFFERENCE_CATEGORIES)[number];

/** Statuts qui demandent un classement. */
export const CLASSIFIED_STATUSES = [
  'different',
  'missing-from-vigilia',
] as const satisfies readonly FidelityStatus[];

/** Statut qui demande un classement. */
export type ClassifiedStatus = (typeof CLASSIFIED_STATUSES)[number];

const sha256Schema = z.string().regex(/^[0-9a-f]{64}$/, {
  error: 'empreinte SHA-256 attendue (64 caractères hexadécimaux en minuscules)',
});

const classificationSchema = z.strictObject({
  domain: z.enum(TEXT_DOMAINS),
  file: z.string().min(1),
  section: z.string().min(1),
  status: z.enum(CLASSIFIED_STATUSES),
  category: z.enum(DIFFERENCE_CATEGORIES),
  explanation: z.string().trim().min(1),
  vigiliaTextSha256: sha256Schema.nullable(),
  referenceTextSha256: sha256Schema.nullable(),
});

/** Contenu de classifications.json. */
export const classificationsFileSchema = z
  .strictObject({ classifications: z.array(classificationSchema) })
  .superRefine((value, context) => {
    const seen = new Set<string>();
    value.classifications.forEach((classification, index) => {
      const key = describeSectionKey(classification);
      if (seen.has(key)) {
        context.addIssue({
          code: 'custom',
          path: ['classifications', index],
          message: `écart classé deux fois : ${classification.domain}/${classification.file} [${classification.section}]`,
        });
      }
      seen.add(key);
    });
  });

/** Un classement. */
export type Classification = z.infer<typeof classificationSchema>;

/**
 * Valide le contenu de classifications.json.
 * @param value JSON analysé.
 * @param sourceLabel Nom du fichier dans le message d'erreur.
 * @throws Error en français si le contenu est invalide.
 */
export function parseClassifications(value: unknown, sourceLabel = 'classifications.json'): Classification[] {
  const result = validateWithSchema(classificationsFileSchema, value);
  if (!result.success) throw new Error(`${sourceLabel} invalide :\n- ${result.problems.join('\n- ')}`);
  return result.data.classifications;
}

/**
 * Lit et valide classifications.json.
 * @param path Chemin du fichier.
 */
export function readClassifications(path: string): Classification[] {
  return parseClassifications(JSON.parse(readFileSync(path, 'utf8')), path);
}

/** Empreintes d'un écart, au format du classement. */
export type DifferenceFingerprints = { vigiliaTextSha256: string | null; referenceTextSha256: string | null };

/**
 * Empreintes des deux textes d'un écart (normalisés). `null` pour un texte absent.
 * @param entry Écart `different` (une seule variante chez nous) ou `missing-from-vigilia`.
 */
export function computeDifferenceFingerprints(entry: FidelityEntry): DifferenceFingerprints {
  const [variant] = entry.vigiliaVariants;
  return {
    vigiliaTextSha256: variant === undefined ? null : computeNormalizedTextSha256(variant.content),
    referenceTextSha256:
      entry.referenceText === null ? null : computeNormalizedTextSha256(entry.referenceText),
  };
}

/** Un écart et son classement. */
export type ClassifiedDifference = {
  entry: FidelityEntry;
  fingerprints: DifferenceFingerprints;
  /** `unclassified` : aucun classement valable (absent ou périmé). */
  category: DifferenceCategory | 'unclassified';
  classification: Classification | null;
};

/** Pourquoi un classement est périmé. */
export type StaleReason = 'status-changed' | 'vigilia-text-changed' | 'reference-text-changed';

/** Un classement périmé. */
export type StaleClassification = {
  domain: TextDomain;
  file: string;
  section: string;
  classifiedStatus: ClassifiedStatus;
  /** Statut actuel de la clé, ou `null` si elle n'existe plus d'aucun côté. */
  currentStatus: FidelityStatus | null;
  reasons: StaleReason[];
};

/** Résultat de l'application des classements. */
export type ClassificationOutcome = {
  differences: ClassifiedDifference[];
  staleClassifications: StaleClassification[];
};

function isClassifiedStatus(status: FidelityStatus): status is ClassifiedStatus {
  return (CLASSIFIED_STATUSES as readonly FidelityStatus[]).includes(status);
}

/** Pourquoi un classement ne vaut plus pour sa clé ; vide s'il vaut encore. */
function listStaleReasons(classification: Classification, entry: FidelityEntry | undefined): StaleReason[] {
  if (!entry || entry.status !== classification.status) return ['status-changed'];
  const reasons: StaleReason[] = [];
  const fingerprints = computeDifferenceFingerprints(entry);
  if (fingerprints.vigiliaTextSha256 !== classification.vigiliaTextSha256)
    reasons.push('vigilia-text-changed');
  if (fingerprints.referenceTextSha256 !== classification.referenceTextSha256) {
    reasons.push('reference-text-changed');
  }
  return reasons;
}

function findStaleClassifications(
  entriesByKey: Map<string, FidelityEntry>,
  classifications: readonly Classification[],
): StaleClassification[] {
  const staleClassifications: StaleClassification[] = [];
  for (const classification of classifications) {
    const entry = entriesByKey.get(describeSectionKey(classification));
    const reasons = listStaleReasons(classification, entry);
    if (reasons.length === 0) continue;
    staleClassifications.push({
      domain: classification.domain,
      file: classification.file,
      section: classification.section,
      classifiedStatus: classification.status,
      currentStatus: entry?.status ?? null,
      reasons,
    });
  }
  return staleClassifications;
}

/**
 * Rapproche les écarts de leurs classements.
 * @param entries Toutes les entrées de la comparaison.
 * @param classifications Classements lus dans classifications.json.
 * @returns Les écarts avec leur catégorie (`unclassified` sans classement valide), et les classements périmés.
 */
export function applyClassifications(
  entries: readonly FidelityEntry[],
  classifications: readonly Classification[],
): ClassificationOutcome {
  const entriesByKey = new Map(entries.map((entry) => [describeSectionKey(entry), entry]));
  const classificationsByKey = new Map(
    classifications.map((classification) => [describeSectionKey(classification), classification]),
  );
  const staleClassifications = findStaleClassifications(entriesByKey, classifications);
  const staleKeys = new Set(staleClassifications.map((stale) => describeSectionKey(stale)));
  const differences = entries
    .filter((entry) => isClassifiedStatus(entry.status))
    .map((entry): ClassifiedDifference => {
      const key = describeSectionKey(entry);
      const classification = staleKeys.has(key) ? null : (classificationsByKey.get(key) ?? null);
      return {
        entry,
        fingerprints: computeDifferenceFingerprints(entry),
        category: classification?.category ?? 'unclassified',
        classification,
      };
    });
  return { differences, staleClassifications };
}
