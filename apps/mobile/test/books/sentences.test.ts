// Où une phrase finit. Phrases inventées.
import { expect, it } from 'vitest';
import { listSentences } from '../../src/books/sentences.ts';

const split = (text: string) => listSentences(text).map(({ start, end }) => text.slice(start, end));

it.each([
  ['une seule phrase', 'La mer est grande', ['La mer est grande']],
  ['plusieurs', 'Il part. Il revient ! Où va-t-il ?', ['Il part.', 'Il revient !', 'Où va-t-il ?']],
  [
    'exclamation au milieu',
    'Quoi ! dit-il, tu pars ? et sans moi ?',
    ['Quoi ! dit-il, tu pars ? et sans moi ?'],
  ],
  ['guillemet fermant', 'Il dit : « Pars. » Je pars.', ['Il dit : « Pars. »', 'Je pars.']],
  ['tiret d’un dialogue', 'Viens-tu ? — Oui. — Alors viens.', ['Viens-tu ?', '— Oui.', '— Alors viens.']],
  ['points de suspension', 'Il attend… Puis il part.', ['Il attend…', 'Puis il part.']],
  ['abréviation', 'Selon S. Timon, il part. Il revient.', ['Selon S. Timon, il part.', 'Il revient.']],
  ['initiales', 'M. L. Marin est là.', ['M. L. Marin est là.']],
  ['référence dans la phrase', 'Voyez Rom. VIII, 3. Il part.', ['Voyez Rom. VIII, 3.', 'Il part.']],
  [
    'référence après la phrase',
    'Il part. (Matth. V, 3.) Il revient.',
    ['Il part. (Matth. V, 3.)', 'Il revient.'],
  ],
  [
    'chiffre après un point',
    'Au ch. 4 du livre. 12 marins partent.',
    ['Au ch. 4 du livre. 12 marins partent.'],
  ],
  ['paragraphe numéroté', '1. Il part. 2. Il revient.', ['Il part.', 'Il revient.']],
  ['paragraphe entre crochets', '[2] Il part. [3] Il revient.', ['Il part.', 'Il revient.']],
  ['blancs du bout', '  Il part.  ', ['Il part.']],
  ['numéro seul', 'XII.', []],
  ['rien', '', []],
])('%s', (_name, text, expected) => expect(split(text)).toEqual(expected));
