import * as z from 'zod';
import { RIGHTS_STATUSES } from './rights-status.ts';

/** Identifiant d'une source : minuscules, chiffres et tirets, comme le nom de sa fiche. */
const SOURCE_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const nonEmptyText = () => z.string().trim().min(1);

/** Relecture humaine notée dans une fiche : qui, et quand (AAAA-MM-JJ). */
export const sourceReviewSchema = z.strictObject({
  relecteur: nonEmptyText(),
  date: z.iso.date(),
});

/**
 * Fiche de droits d'une source de textes (content/sources/<id>.json).
 *
 * Tous les champs sont obligatoires et non vides, sauf `relecture`.
 * Un champ inconnu est refusé, pour attraper les fautes de frappe.
 */
export const textSourceSchema = z.strictObject({
  /** Identifiant stable, égal au nom du fichier sans « .json ». */
  id: z.string().regex(SOURCE_ID_PATTERN, {
    error: 'identifiant attendu en minuscules, chiffres et tirets (ex. do-latin)',
  }),
  /** Nom lisible de la source. */
  nom: nonEmptyText(),
  /** Auteurs, traducteurs ou projet responsables du texte. */
  auteurs: z.array(nonEmptyText()).min(1),
  /** Édition ou version précise utilisée (date, commit, volume…). */
  edition: nonEmptyText(),
  /** Lien vers la source utilisée. */
  lien: z.url({ protocol: /^https?$/ }),
  /** Licence ou situation juridique, en clair. */
  licence: nonEmptyText(),
  /** Statut de droits : seul un statut publiable entre dans la base publique. */
  statut: z.enum(RIGHTS_STATUSES),
  /** Où et comment le statut a été établi : fichier de licence, crédits, date de décès… */
  preuve: nonEmptyText(),
  /** Remarques utiles : réserves, contrôles restants. */
  note: nonEmptyText(),
  /** Relecture humaine de la source, si elle a eu lieu. */
  relecture: sourceReviewSchema.optional(),
});

/** Fiche de droits d'une source, après validation. */
export type TextSource = z.infer<typeof textSourceSchema>;

/** Relecture humaine notée dans une fiche. */
export type SourceReview = z.infer<typeof sourceReviewSchema>;
