/**
 * Documents de la bibliothèque qui disent dans quel diocèse on est, et qui le gouverne. Écrits par `npm run contenu:dioceses`,
 * lus par l'app (`docs/dioceses.md`). Types seulement.
 */

/** Noms des deux documents. */
export type DioceseDocumentName = 'dioceses/limits' | 'dioceses/bishops';

export type DioceseOutline = {
  /** Clé du diocèse : « pontoise ». */
  readonly id: string;
  /** Rangs de ses lignes dans `lines`. Un point est dans le diocèse s'il en coupe un nombre impair vers l'est. */
  readonly lines: readonly number[];
};

/** Limites, simplifiées. Une ligne commune à deux diocèses n'y est qu'une fois : ils se touchent sans vide ni recouvrement. */
export type DioceseLimits = {
  /** Jour du relevé, « 2026-12-29 ». */
  readonly date: string;
  /** Dans l'ordre où on les essaie : un territoire pris dans un autre passe avant lui. */
  readonly dioceses: readonly DioceseOutline[];
  /** Latitude et longitude du premier point, puis l'écart de chaque point au précédent, en dix-millièmes de degré. */
  readonly lines: readonly (readonly number[])[];
};

export type StoredBishop = {
  /** « Benoît Bertrand ». */
  readonly name: string;
  /** Prénom français, dit au canon en français : « Benoît ». */
  readonly french: string;
  /** Prénom latin ; `null` tant qu'une personne qui sait le latin ne l'a pas relu : le texte garde « N. ». */
  readonly latin: { readonly accusative: string; readonly ablative: string } | null;
  /** Jour où il prend possession du siège, s'il est à venir au relevé. Avant lui, le siège est vacant. */
  readonly from?: string;
};

export type StoredDiocese = {
  /** « pontoise » : clé stable, gardée dans les réglages de l'app. */
  readonly id: string;
  /** « Diocèse de Pontoise ». */
  readonly name: string;
  /** `null` : siège vacant, ou cas laissé au propriétaire. */
  readonly bishop: StoredBishop | null;
};

/** Qui gouverne chaque diocèse. */
export type DioceseBishops = {
  /** Jour où les sièges ont été contrôlés. */
  readonly date: string;
  readonly dioceses: readonly StoredDiocese[];
};
