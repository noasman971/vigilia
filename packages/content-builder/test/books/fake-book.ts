/** Un petit livre inventé, avec sa table, et la page de Wikisource qui le porterait. Le dépôt est public : aucun vrai texte. */
import type { BookPlan } from '../../src/books/split-book.ts';
import type { SourceBlock } from '../../src/books/wikisource-html.ts';

export const heading = (text: string): SourceBlock => ({ kind: 'heading', text });
export const centered = (text: string): SourceBlock => ({ kind: 'centered', text });
export const paragraph = (text: string): SourceBlock => ({ kind: 'paragraph', text });

export const PLAN: BookPlan = {
  parts: [
    { heading: 'PARTIE UNE.', name: 'Partie une', title: 'De la mer.', chapterCount: 2 },
    { heading: 'PARTIE DEUX.', name: 'Partie deux', title: 'De l’île.', chapterCount: 1 },
  ],
  table: 'TABLE.',
  endOfText: /^REMARQUES?\.$/u,
  titles: {},
  numbering: {},
  cutWords: [],
};

export const BLOCKS: readonly SourceBlock[] = [
  heading('PARTIE UNE.'),
  centered('DE LA MER.'),
  heading('CHAPITRE PREMIER .'),
  centered('QU’IL FAUT RAMER A L’AUBE.'),
  paragraph('1. Le bateau est ⟦petit⟧.'),
  paragraph('La mer est grande.'),
  paragraph('2. Il avance.'),
  centered('REMARQUE.'),
  paragraph('Une note du traducteur.'),
  heading('CHAPITRE II'),
  centered('DU VENT.'),
  centered('⟦Voix du marin.⟧'),
  paragraph('Il souffle.'),
  centered('REMARQUES.'),
  paragraph('Une autre note.'),
  heading('PARTIE DEUX.'),
  centered('DE L’ÎLE.'),
  heading('APPEL A LA TERRE.'),
  centered('⟦Voix du phare.⟧'),
  paragraph('Venez.'),
  centered('REMARQUE.'),
  heading('CHAPITRE PREMIER .'),
  centered('DU SABLE.'),
  paragraph('Il est chaud.'),
  centered('REMARQUE.'),
  centered('TABLE.'),
  paragraph('Avant-propos.'),
  paragraph('5'),
  centered('PARTIE UNE.'),
  centered('DE LA MER.'),
  paragraph('CHAP. I. — Qu’il faut ramer à l’aube.'),
  paragraph('7'),
  paragraph('Chap. II, Du vent.'),
  paragraph('9'),
  centered('PARTIE DEUX.'),
  centered('DE L’ÎLE.'),
  paragraph('Appel à la terre.'),
  paragraph('11'),
  paragraph('CHAP. I : Du sable.'),
  paragraph('12'),
  heading('INDEX'),
  paragraph('SABLE, 12.'),
];

const TAGS = {
  heading: ['<h2>', '</h2>'],
  centered: ['<div style="text-align:center;">', '</div>'],
  paragraph: ['<p>', '</p>'],
} as const;

/** Réponse de Wikisource pour ce livre. */
export function answerPage(blocks: readonly SourceBlock[] = BLOCKS, progress = 'V'): unknown {
  const body = blocks.map(({ kind, text }, index) => {
    const [open, close] = TAGS[kind];
    return `${index === 0 ? '<h2 id="DEBUT">' : open}${text.replace(/⟦/gu, '<i>').replace(/⟧/gu, '</i>')}${close}`;
  });
  const head = `<div class="ws-noexport"><span class="ws-progress">${progress}</span></div>`;
  return { parse: { title: 'Un livre', text: `<div>${head}<p>Préface.</p>${body.join('')}</div>` } };
}
