/**
 * Ce que le serveur donne à la page, et ce que la page lui demande. Des types seulement, sans rien de Node : la page tourne
 * dans le navigateur.
 */
import type { RightsStatus } from '@vigilia/content-schema';
import type { LatinLine } from './latin.ts';

/** D'où vient le français : copie de sa fiche. */
export type SourceView = {
  readonly name: string;
  readonly authors: readonly string[];
  readonly edition: string;
  readonly url: string;
  readonly rightsStatus: RightsStatus;
  readonly isPublishable: boolean;
};

export type ReviewView = {
  readonly decision: 'accepted' | 'corrected';
  readonly reviewer: string;
  readonly reviewedOn: string;
  readonly corrected: string | null;
};

export type ReviewStatus = 'toReview' | 'accepted' | 'corrected' | 'missingFrench' | 'missingLatin';

export type ItemView = {
  readonly key: string;
  readonly title: string;
  /** Place du latin dans la base. */
  readonly place: string;
  /** Page du livre français. */
  readonly page: string | null;
  readonly latin: { readonly raw: string; readonly lines: readonly LatinLine[] } | null;
  readonly french: string | null;
  readonly status: ReviewStatus;
  /** Relecture qui vaut. */
  readonly review: ReviewView | null;
  /** Relecture qui ne vaut plus, et le français qu'elle jugeait. */
  readonly outdated:
    (ReviewView & { readonly changed: readonly ('latin' | 'french')[]; readonly french: string }) | null;
};

export type SeriesView = {
  readonly title: string;
  readonly source: SourceView;
  /** Nom de la dernière personne qui a relu ; vide au début. */
  readonly reviewer: string;
  /** Dernier texte ouvert. */
  readonly place: string | null;
  readonly items: readonly ItemView[];
};

/** Décision demandée par la page. La date vient du poste, pas de la page. */
export type DecisionRequest = { readonly key: string; readonly reviewer: string } & (
  | { readonly decision: 'accepted' | 'withdrawn' }
  | { readonly decision: 'corrected'; readonly corrected: string }
);
