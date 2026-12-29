/** Bureau de relecture : une série, son latin, sa source et ses relectures, réunis pour la page. */
import { isPublishableRightsStatus, type TextSource } from '@vigilia/content-schema';
import type { DecisionRequest, ItemView, ReviewView, SeriesView, SourceView } from './contract.ts';
import { showLatin } from './latin.ts';
import type { ReviewFiles } from './review-files.ts';
import { indexReviews, judgeText, takeDecision, type ReviewIndex, type StandingReview } from './reviews.ts';
import { describePlace, keyOfText, type ReviewSeries, type SeriesText, type TextPlace } from './series.ts';

export interface DeskParts {
  readonly series: ReviewSeries;
  readonly source: TextSource;
  /** Latin brut d'un texte ; `null` si la base ne l'a pas. */
  latinOf(place: TextPlace): string | null;
  readonly files: ReviewFiles;
  /** Date du jour sur le poste, AAAA-MM-JJ. */
  today(): string;
}

export interface Desk {
  describe(): SeriesView;
  /** Note une décision. @throws Error en français, à montrer à la personne. */
  decide(key: string, asked: WithoutKey<DecisionRequest>): ItemView;
  /** Retient le texte ouvert, pour y revenir la prochaine fois. */
  keepPlace(key: string): void;
}

type WithoutKey<T> = T extends unknown ? Omit<T, 'key'> : never;
type ReadText = { readonly text: SeriesText; readonly latin: string | null };

const describeSource = ({ name, authors, edition, url, rightsStatus }: TextSource): SourceView => ({
  name,
  authors,
  edition,
  url,
  rightsStatus,
  isPublishable: isPublishableRightsStatus(rightsStatus),
});

const describeReview = (review: StandingReview): ReviewView => ({
  decision: review.decision,
  reviewer: review.reviewer,
  reviewedOn: review.reviewedOn,
  corrected: review.decision === 'corrected' ? review.corrected : null,
});

function describeItem({ text, latin }: ReadText, reviews: ReviewIndex): ItemView {
  const state = judgeText(text, latin, reviews);
  const outdated = state.status === 'toReview' ? state.outdated : undefined;
  return {
    key: keyOfText(text),
    title: text.title ?? `${text.section}, ${text.file}`,
    place: describePlace(text),
    page: text.page ?? null,
    latin: latin === null ? null : { raw: latin, lines: showLatin(latin, text) },
    french: text.french,
    status: state.status,
    review: 'review' in state ? describeReview(state.review) : null,
    outdated:
      outdated === undefined
        ? null
        : { ...describeReview(outdated.review), changed: outdated.changed, french: outdated.review.french },
  };
}

/** Ouvre le bureau. Le latin se lit ici, une fois : la base peut ensuite être fermée. */
export function openDesk({ series, source, latinOf, files, today }: DeskParts): Desk {
  const texts = new Map(
    series.texts.map((text): [string, ReadText] => [keyOfText(text), { text, latin: latinOf(text) }]),
  );
  const find = (key: string): ReadText => {
    const found = texts.get(key);
    if (found === undefined) throw new Error('Ce texte n’est pas dans la série.');
    return found;
  };
  return {
    describe() {
      const reviews = files.readReviews();
      const index = indexReviews(reviews);
      const place = files.readPlace();
      return {
        title: series.title,
        source: describeSource(source),
        reviewer: reviews.at(-1)?.reviewer ?? '',
        place: place !== null && texts.has(place) ? place : null,
        items: [...texts.values()].map((read) => describeItem(read, index)),
      };
    },
    decide(key, asked) {
      const read = find(key);
      const decided = { ...asked, reviewedOn: today() };
      files.addReview(takeDecision(read.text, read.latin, decided, indexReviews(files.readReviews())));
      return describeItem(read, indexReviews(files.readReviews()));
    },
    keepPlace(key) {
      find(key);
      files.keepPlace(key);
    },
  };
}
