import { describe, expect, it } from 'vitest';
import { openDesk } from '../src/desk.ts';
import type { ReviewFiles } from '../src/review-files.ts';
import type { Review } from '../src/reviews.ts';
import { keyOfText, type SeriesText } from '../src/series.ts';
import { FILLER_FRENCH, FILLER_LATIN, fillerSeries, fillerSource, fillerText } from './support/filler.ts';

/** Fichiers en mémoire, gardés d'une ouverture à l'autre. */
function memoryFiles(): ReviewFiles {
  const reviews: Review[] = [];
  let place: string | null = null;
  return {
    readReviews: () => [...reviews],
    addReview: (review) => void reviews.push(review),
    readPlace: () => place,
    keepPlace: (key) => void (place = key),
  };
}

const open = (texts: readonly SeriesText[], files = memoryFiles(), latin: string | null = FILLER_LATIN) =>
  openDesk({
    series: fillerSeries(texts),
    source: fillerSource,
    latinOf: () => latin,
    files,
    today: () => '2026-12-29',
  });

const [first, second] = [fillerText('Oratio'), fillerText('Secreta')];
const reviewer = 'Relectrice d’essai';

describe('openDesk', () => {
  it('montre le latin, le français et leur source', () => {
    const view = open([first]).describe();
    expect(view.source).toEqual({
      name: fillerSource.name,
      authors: fillerSource.authors,
      edition: fillerSource.edition,
      url: fillerSource.url,
      rightsStatus: 'libre',
      isPublishable: true,
    });
    expect(view.items).toMatchObject([
      {
        title: 'Oratio, Tempora/Essai',
        place: 'missa Tempora/Essai [Oratio]',
        french: FILLER_FRENCH,
        status: 'toReview',
      },
    ]);
    expect(view.items[0]?.latin).toEqual({
      raw: FILLER_LATIN,
      lines: [{ kind: 'said', text: FILLER_LATIN }],
    });
  });

  it('un titre donné par la série remplace celui de la base', () => {
    expect(open([{ ...first, title: 'Collecte' }]).describe().items[0]?.title).toBe('Collecte');
  });

  it('on relit la série du début à la fin, on ferme, et tout est là à la réouverture', () => {
    const files = memoryFiles();
    const desk = open([first, second], files);
    expect(desk.decide(keyOfText(first), { reviewer, decision: 'accepted' })).toMatchObject({
      status: 'accepted',
      review: { reviewer, reviewedOn: '2026-12-29' },
    });
    desk.keepPlace(keyOfText(second));
    const reopened = open([first, second], files);
    expect(reopened.describe()).toMatchObject({ reviewer, place: keyOfText(second) });
    const corrected = '[Remplissage] corrigé';
    reopened.decide(keyOfText(second), { reviewer, decision: 'corrected', corrected });
    expect(open([first, second], files).describe().items).toMatchObject([
      { status: 'accepted' },
      { status: 'corrected', french: FILLER_FRENCH, review: { corrected } },
    ]);
  });

  it('un texte changé redevient à relire, avec ce qui avait été décidé', () => {
    const files = memoryFiles();
    const corrected = '[Remplissage] corrigé';
    open([first], files).decide(keyOfText(first), { reviewer, decision: 'corrected', corrected });
    const [item] = open([first], files, 'Alius TEXTUS FICTUS').describe().items;
    expect(item).toMatchObject({
      status: 'toReview',
      outdated: { changed: ['latin'], reviewer, decision: 'corrected', corrected, french: FILLER_FRENCH },
    });
  });

  it('un français absent se dit absent, et ne se décide pas', () => {
    const absent = { ...first, french: null };
    const files = memoryFiles();
    const desk = open([absent], files);
    expect(desk.describe().items).toMatchObject([{ french: null, status: 'missingFrench' }]);
    expect(() => desk.decide(keyOfText(absent), { reviewer, decision: 'accepted' })).toThrow('absent');
    expect(files.readReviews()).toEqual([]);
  });

  it('un latin absent de la base se dit absent', () => {
    expect(open([first], memoryFiles(), null).describe().items).toMatchObject([
      { latin: null, status: 'missingLatin' },
    ]);
  });

  it('une place qui n’est plus dans la série est oubliée', () => {
    const files = memoryFiles();
    files.keepPlace('ancienne clé');
    expect(open([first], files).describe().place).toBeNull();
  });

  it('refuse un texte qui n’est pas de la série', () => {
    expect(() => open([first]).decide('autre', { reviewer, decision: 'accepted' })).toThrow('série');
    expect(() => open([first]).keepPlace('autre')).toThrow('série');
  });
});
