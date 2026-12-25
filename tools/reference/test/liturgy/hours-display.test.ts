// Ce que l'affichage de Divinum Officium change dans un texte, refait du côté de la comparaison. Textes de remplissage.
import { describe, expect, test } from 'vitest';
import { displayLesson } from '../../src/liturgy/hours-display.ts';

describe('displayLesson', () => {
  test('majuscule au premier mot de chaque verset numéroté, et là seulement', () => {
    expect(displayLesson('!Liber 1:1-2\n1 fictus textus.\n2 æque fictus.')).toBe(
      '!Liber 1:1-2\n1 Fictus textus.\n2 Æque fictus.',
    );
    expect(displayLesson('fictus 1 textus.\nsine numero.')).toBe('fictus 1 textus.\nsine numero.');
  });
});
