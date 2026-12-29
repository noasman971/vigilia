import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openReviewFiles } from '../src/review-files.ts';
import { takeDecision, type Review } from '../src/reviews.ts';
import { FILLER_LATIN, fillerText } from './support/filler.ts';

let directory: string;
beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'relecture-'));
});
afterEach(() => rmSync(directory, { recursive: true, force: true }));

const review = (section: string): Review =>
  takeDecision(
    fillerText(section),
    FILLER_LATIN,
    { reviewer: 'Relectrice d’essai', reviewedOn: '2026-12-29', decision: 'accepted' },
    new Map(),
  );
const reviewsPath = () => join(directory, 'relectures.json');

describe('openReviewFiles', () => {
  it('sans fichier, rien n’est relu et rien n’est écrit', () => {
    const files = openReviewFiles(directory);
    expect(files.readReviews()).toEqual([]);
    expect(files.readPlace()).toBeNull();
    expect(readdirSync(directory)).toEqual([]);
  });

  it('garde chaque relecture, dans l’ordre, après la fermeture', () => {
    openReviewFiles(directory).addReview(review('Oratio'));
    openReviewFiles(directory).addReview(review('Secreta'));
    expect(openReviewFiles(directory).readReviews()).toEqual([review('Oratio'), review('Secreta')]);
  });

  it('deux fenêtres ouvertes ne s’effacent pas l’une l’autre', () => {
    const [first, second] = [openReviewFiles(directory), openReviewFiles(directory)];
    first.addReview(review('Oratio'));
    second.addReview(review('Secreta'));
    first.addReview(review('Communio'));
    expect(second.readReviews().map(({ section }) => section)).toEqual(['Oratio', 'Secreta', 'Communio']);
  });

  it('ne laisse aucun fichier de passage', () => {
    openReviewFiles(directory).addReview(review('Oratio'));
    expect(readdirSync(directory)).toEqual(['relectures.json']);
  });

  it.each(['{', '{"version":1}', '{"version":2,"reviews":[]}'])(
    'un fichier abîmé ou d’une autre version arrête tout, et reste tel quel : %s',
    (content) => {
      writeFileSync(reviewsPath(), content);
      const files = openReviewFiles(directory);
      expect(() => files.readReviews()).toThrow('relectures.json');
      expect(() => files.addReview(review('Oratio'))).toThrow('relectures.json');
      expect(readFileSync(reviewsPath(), 'utf8')).toBe(content);
    },
  );

  it('si l’écriture échoue, les relectures d’avant restent', () => {
    const files = openReviewFiles(directory);
    files.addReview(review('Oratio'));
    // Le fichier de passage ne peut pas s'écrire : un dossier a pris son nom.
    mkdirSync(join(directory, 'relectures.json.tmp'));
    expect(() => files.addReview(review('Secreta'))).toThrow('pas enregistrée');
    expect(files.readReviews()).toEqual([review('Oratio')]);
  });

  it('retient le dernier texte ouvert', () => {
    openReviewFiles(directory).keepPlace('clé');
    expect(openReviewFiles(directory).readPlace()).toBe('clé');
  });

  it('une place illisible ne gêne personne', () => {
    writeFileSync(join(directory, 'reprise.json'), '{');
    expect(openReviewFiles(directory).readPlace()).toBeNull();
  });
});
