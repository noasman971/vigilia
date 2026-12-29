import { describe, expect, it } from 'vitest';
import { indexReviews, judgeText, takeDecision, type Review } from '../src/reviews.ts';
import { FILLER_FRENCH, FILLER_LATIN, fillerText } from './support/filler.ts';

const text = fillerText('Oratio');
const none = indexReviews([]);
const by = { reviewer: 'Relectrice d’essai', reviewedOn: '2026-12-29' };
const accept = (): Review => takeDecision(text, FILLER_LATIN, { ...by, decision: 'accepted' }, none);
const CORRECTED = '[Remplissage] Une phrase corrigée.';
const correct = (): Review =>
  takeDecision(text, FILLER_LATIN, { ...by, decision: 'corrected', corrected: CORRECTED }, none);

describe('takeDecision', () => {
  it('note qui accepte, quand, et le français lu', () => {
    expect(accept()).toMatchObject({ ...by, decision: 'accepted', section: 'Oratio', french: FILLER_FRENCH });
  });

  it('une correction garde le texte d’origine à côté du texte corrigé', () => {
    expect(correct()).toMatchObject({ decision: 'corrected', french: FILLER_FRENCH, corrected: CORRECTED });
  });

  it('garde la correction telle qu’elle est écrite', () => {
    const corrected = ' [Remplissage] deux  espaces\n';
    const review = takeDecision(text, FILLER_LATIN, { ...by, decision: 'corrected', corrected }, none);
    expect(review).toMatchObject({ corrected });
  });

  it.each(['', '  \n'])('refuse une correction vide : %j', (corrected) => {
    const decide = () => takeDecision(text, FILLER_LATIN, { ...by, decision: 'corrected', corrected }, none);
    expect(decide).toThrow('vide');
  });

  it('refuse une correction qui ne change rien', () => {
    const asked = { ...by, decision: 'corrected', corrected: FILLER_FRENCH } as const;
    expect(() => takeDecision(text, FILLER_LATIN, asked, none)).toThrow('acceptez');
  });

  it('refuse une relecture sans nom', () => {
    const asked = { ...by, reviewer: '  ', decision: 'accepted' } as const;
    expect(() => takeDecision(text, FILLER_LATIN, asked, none)).toThrow('nom');
  });

  it('refuse de relire un français absent', () => {
    const absent = fillerText('Oratio', { french: null });
    expect(() => takeDecision(absent, FILLER_LATIN, { ...by, decision: 'accepted' }, none)).toThrow('absent');
  });

  it('refuse de relire sans latin', () => {
    expect(() => takeDecision(text, null, { ...by, decision: 'accepted' }, none)).toThrow('latin');
  });

  it('refuse d’annuler ce qui n’est pas relu', () => {
    expect(() => takeDecision(text, FILLER_LATIN, { ...by, decision: 'withdrawn' }, none)).toThrow('annuler');
  });
});

describe('judgeText', () => {
  it('un texte sans relecture reste à relire', () => {
    expect(judgeText(text, FILLER_LATIN, none)).toEqual({ status: 'toReview' });
  });

  it('un texte accepté l’est, un texte corrigé aussi', () => {
    expect(judgeText(text, FILLER_LATIN, indexReviews([accept()]))).toMatchObject({ status: 'accepted' });
    expect(judgeText(text, FILLER_LATIN, indexReviews([correct()]))).toMatchObject({ status: 'corrected' });
  });

  it('la dernière relecture vaut', () => {
    expect(judgeText(text, FILLER_LATIN, indexReviews([accept(), correct()]))).toMatchObject({
      status: 'corrected',
    });
  });

  it('une relecture annulée ne vaut plus, celle d’avant non plus', () => {
    const reviews = [correct(), accept()];
    const withdrawn = takeDecision(
      text,
      FILLER_LATIN,
      { ...by, decision: 'withdrawn' },
      indexReviews(reviews),
    );
    expect(judgeText(text, FILLER_LATIN, indexReviews([...reviews, withdrawn]))).toEqual({
      status: 'toReview',
    });
  });

  it('ne prend pas la relecture d’un autre texte', () => {
    expect(judgeText(fillerText('Secreta'), FILLER_LATIN, indexReviews([accept()]))).toEqual({
      status: 'toReview',
    });
  });

  it('si le latin change, le texte est à relire, et la relecture passée se montre', () => {
    const review = correct();
    expect(judgeText(text, 'Alius TEXTUS FICTUS.', indexReviews([review]))).toEqual({
      status: 'toReview',
      outdated: { changed: ['latin'], review },
    });
  });

  it('si le français change, fût-ce d’un signe, le texte est à relire', () => {
    const changed = fillerText('Oratio', { french: `${FILLER_FRENCH} ` });
    expect(judgeText(changed, FILLER_LATIN, indexReviews([accept()]))).toMatchObject({
      status: 'toReview',
      outdated: { changed: ['french'] },
    });
  });

  it('un français absent est dit absent, même s’il avait été relu', () => {
    const absent = fillerText('Oratio', { french: null });
    expect(judgeText(absent, FILLER_LATIN, indexReviews([accept()]))).toEqual({ status: 'missingFrench' });
  });

  it('un latin absent de la base est dit absent', () => {
    expect(judgeText(text, null, none)).toEqual({ status: 'missingLatin' });
  });
});
