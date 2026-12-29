/**
 * Relectures : ce qu'une personne a décidé d'un texte, et ce que cette décision vaut encore.
 *
 * Rien ne s'efface : chaque décision s'ajoute aux autres, et la dernière vaut. Elle ne vaut que pour le latin et le français
 * que la personne avait sous les yeux.
 */
import { createHash } from 'node:crypto';
import * as z from 'zod';
import { TEXT_DOMAINS } from '@vigilia/content-schema';
import { keyOfText, type SeriesText } from './series.ts';

const name = () => z.string().trim().min(1);

const signed = {
  domain: z.enum(TEXT_DOMAINS),
  file: name(),
  section: name(),
  condition: z.string(),
  reviewer: name(),
  reviewedOn: z.iso.date(),
  /** Empreinte du latin que la personne a lu. */
  latinFingerprint: z.string().regex(/^sha256:[0-9a-f]{64}$/),
  /** Français que la personne a lu, tel que la série le donnait. */
  french: z.string().min(1),
};

/** Une décision notée. `withdrawn` : la personne annule ce qui était décidé. */
export const reviewSchema = z.discriminatedUnion('decision', [
  z.strictObject({ ...signed, decision: z.literal('accepted') }),
  z.strictObject({ ...signed, decision: z.literal('corrected'), corrected: z.string().min(1) }),
  z.strictObject({ ...signed, decision: z.literal('withdrawn') }),
]);

export type Review = z.output<typeof reviewSchema>;

/** Relecture qui vaut, ou qui a valu. */
export type StandingReview = Exclude<Review, { decision: 'withdrawn' }>;

/** Ce que la personne demande. */
export type AskedDecision = { readonly reviewer: string; readonly reviewedOn: string } & (
  | { readonly decision: 'accepted' | 'withdrawn' }
  | { readonly decision: 'corrected'; readonly corrected: string }
);

/** Ce qui a changé depuis une relecture. */
export type ChangedSide = 'latin' | 'french';

export type TextState =
  | { readonly status: 'accepted' | 'corrected'; readonly review: StandingReview }
  | {
      readonly status: 'toReview';
      /** Relecture qui ne vaut plus : le latin ou le français a changé. */
      readonly outdated?: { readonly changed: readonly ChangedSide[]; readonly review: StandingReview };
    }
  | { readonly status: 'missingFrench' | 'missingLatin' };

const fingerprintOf = (text: string): string => `sha256:${createHash('sha256').update(text).digest('hex')}`;

/** Dernière décision de chaque texte, par sa clé. */
export type ReviewIndex = ReadonlyMap<string, Review>;

/** @param reviews Toutes les décisions, de la plus ancienne à la plus récente. */
export const indexReviews = (reviews: readonly Review[]): ReviewIndex =>
  new Map(reviews.map((review) => [keyOfText(review), review]));

/** Dernière relecture du texte ; `null` si elle est annulée ou s'il n'y en a pas. */
function findStandingReview(text: SeriesText, reviews: ReviewIndex): StandingReview | null {
  const last = reviews.get(keyOfText(text));
  return last === undefined || last.decision === 'withdrawn' ? null : last;
}

/**
 * Dit où en est un texte.
 * @param text Texte de la série.
 * @param latin Son latin dans la base, tel quel ; `null` s'il n'y est pas.
 * @param reviews Dernière décision de chaque texte.
 */
export function judgeText(text: SeriesText, latin: string | null, reviews: ReviewIndex): TextState {
  if (text.french === null) return { status: 'missingFrench' };
  if (latin === null) return { status: 'missingLatin' };
  const review = findStandingReview(text, reviews);
  if (review === null) return { status: 'toReview' };
  const changed: ChangedSide[] = [];
  if (review.latinFingerprint !== fingerprintOf(latin)) changed.push('latin');
  if (review.french !== text.french) changed.push('french');
  return changed.length > 0
    ? { status: 'toReview', outdated: { changed, review } }
    : { status: review.decision, review };
}

function refuseEmptyCorrection(corrected: string, french: string): void {
  if (corrected.trim() === '') throw new Error('La correction est vide : rien n’est enregistré.');
  if (corrected === french) throw new Error('Le texte n’a pas changé : acceptez-le, ou corrigez-le.');
}

/**
 * Fait la décision à noter. Rien n'est complété ni corrigé : le français et la correction sont gardés tels quels.
 * @param text Texte de la série.
 * @param latin Son latin dans la base ; `null` s'il n'y est pas.
 * @param asked Décision de la personne, signée et datée.
 * @param reviews Dernière décision de chaque texte.
 * @throws Error en français, à montrer à la personne.
 */
export function takeDecision(
  text: SeriesText,
  latin: string | null,
  asked: AskedDecision,
  reviews: ReviewIndex,
): Review {
  const { domain, file, section, condition, french } = text;
  if (french === null) throw new Error('Le français est absent : il n’y a rien à relire.');
  if (latin === null) throw new Error('Le latin est absent de la base : ce texte ne peut pas être relu.');
  const reviewer = asked.reviewer.trim();
  if (reviewer === '') throw new Error('Écrivez votre nom : chaque relecture est signée.');
  const place = { domain, file, section, condition };
  const signature = {
    reviewer,
    reviewedOn: asked.reviewedOn,
    latinFingerprint: fingerprintOf(latin),
    french,
  };
  if (asked.decision === 'corrected') {
    refuseEmptyCorrection(asked.corrected, french);
    return { ...place, decision: 'corrected', ...signature, corrected: asked.corrected };
  }
  if (asked.decision === 'withdrawn' && findStandingReview(text, reviews) === null)
    throw new Error('Ce texte n’a pas de relecture à annuler.');
  return { ...place, decision: asked.decision, ...signature };
}
