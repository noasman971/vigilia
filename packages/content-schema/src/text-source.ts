import * as z from 'zod';
import { RIGHTS_STATUSES } from './rights-status.ts';

/** Identifiant d'une source : minuscules, chiffres et tirets, comme le nom de sa fiche. */
export const SOURCE_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Identifiants interdits aux fiches : `assets` est le manifeste des actifs
 * (content/sources/assets.json), rangé dans le même dossier.
 */
export const RESERVED_SOURCE_IDS: readonly string[] = ['assets'];

const nonEmptyText = () => z.string().trim().min(1);

/**
 * Relecture humaine de la **fiche** (analyse des droits) : qui l'a validée, et quand (AAAA-MM-JJ).
 * Ce n'est pas la relecture des textes, notée texte par texte dans la base.
 */
export const sourceReviewSchema = z.strictObject({
  reviewer: nonEmptyText(),
  reviewedOn: z.iso.date(),
});

/** Accord du titulaire : qui, quand (AAAA-MM-JJ), et ce qu'il couvre. */
export const authorizationSchema = z.strictObject({
  grantedBy: nonEmptyText(),
  grantedOn: z.iso.date(),
  covers: nonEmptyText(),
});

const textSourceFields = z.strictObject({
  /** Identifiant stable, égal au nom du fichier sans « .json ». */
  id: z
    .string()
    .regex(SOURCE_ID_PATTERN, {
      error: 'identifiant attendu en minuscules, chiffres et tirets (ex. do-latin)',
    })
    .refine((id) => !RESERVED_SOURCE_IDS.includes(id), {
      error: `identifiant réservé (${RESERVED_SOURCE_IDS.join(', ')}) : il désigne le manifeste des actifs`,
    }),
  /** Nom lisible de la source. */
  name: nonEmptyText(),
  /** Auteurs, traducteurs ou projet responsables du texte. */
  authors: z.array(nonEmptyText()).min(1),
  /** Édition ou version précise utilisée (date, commit, volume…). */
  edition: nonEmptyText(),
  /** Lien vers la source utilisée. */
  url: z.url({ protocol: /^https?$/ }),
  /** Licence ou situation juridique, en clair. */
  license: nonEmptyText(),
  /** Statut de droits pour l'application : seul un statut publiable entre dans la base publique. */
  rightsStatus: z.enum(RIGHTS_STATUSES),
  /**
   * Statut de droits pour le dépôt public, noté à part (spécification, section 5).
   * Absent : rien de cette source ne peut être versionné. Contrôlé pour content/bibliotheque.
   */
  repositoryRightsStatus: z.enum(RIGHTS_STATUSES).optional(),
  /** Où et comment le statut a été établi : fichier de licence, crédits, date de décès… */
  proof: nonEmptyText(),
  /** Fichier numérique utilisé (numérisation, OCR, saisie) : origine, conditions, preuve. */
  digitalFile: nonEmptyText(),
  /** Remarques utiles : réserves, contrôles restants. */
  note: nonEmptyText(),
  /** Accord du titulaire ; obligatoire au statut `autorisation_accordee`. */
  authorization: authorizationSchema.optional(),
  /** Ce qui reste à prouver ou à demander ; obligatoire au statut `retenu_par_nadleycode`. */
  toProve: nonEmptyText().optional(),
  /** Relecture humaine de la fiche, si elle a eu lieu. */
  review: sourceReviewSchema.optional(),
});

/** Champ qu'un statut exige. Les autres l'admettent : changer le statut d'une fiche doit suffire à retirer sa source. */
const STATUS_FIELDS = [
  ['authorization', 'autorisation_accordee'],
  ['toProve', 'retenu_par_nadleycode'],
] as const;

/**
 * Fiche de droits d'une source de textes (content/sources/<id>.json).
 *
 * Tous les champs sont obligatoires et non vides, sauf `repositoryRightsStatus`, `review`, et les deux champs liés à un
 * statut. Un champ inconnu est refusé, pour attraper les fautes de frappe (et les anciens noms français).
 */
export const textSourceSchema = textSourceFields.superRefine((source, context) => {
  for (const [field, status] of STATUS_FIELDS) {
    const isRequired = source.rightsStatus === status || source.repositoryRightsStatus === status;
    if (!isRequired || source[field] !== undefined) continue;
    context.addIssue({ code: 'custom', path: [field], message: `champ obligatoire au statut « ${status} »` });
  }
});

/** Fiche de droits d'une source, après validation. */
export type TextSource = z.infer<typeof textSourceSchema>;

/** Relecture humaine notée dans une fiche. */
export type SourceReview = z.infer<typeof sourceReviewSchema>;
