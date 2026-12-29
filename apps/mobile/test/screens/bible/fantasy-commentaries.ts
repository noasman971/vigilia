// Commentaires de fantaisie : la forme des vrais, des noms et des textes inventés. Le dépôt est public : aucun mot de la
// Chaîne d'or ni d'un autre commentaire n'entre ici.
import type { CommentaryChapter, CommentaryNote } from '../../../src/companion/texts.ts';

const makeBook = (introduction: readonly string[] = [], titles: Readonly<Record<string, string>> = {}) => ({
  ...{ introduction, titles },
  notes: [],
});

/** Passage de vingt citations : plus que la feuille n'en montre d'un coup. */
export const LONG_PASSAGE: readonly CommentaryNote[] = Array.from({ length: 20 }, (_, index) => [
  ...([`Père ${index + 1}`, '', `Citation inventée ${index + 1}.`] as const),
]);

/** Les Pères de fantaisie sur Saint Jean 2, qui a vingt-cinq versets. */
export const FATHERS_ON_JOHN: CommentaryChapter = {
  1: [
    ['Père Aîné', 'Livre inventé', 'Première parole inventée.'],
    ['', '', '« Mots inventés du verset. »'],
    ['Père Cadet', '', 'Seconde parole inventée.'],
  ],
  4: [['Père Aîné', '', 'Parole inventée, seule.']],
  5: LONG_PASSAGE,
};

const FATHERS = {
  'commentary/peres/jn': makeBook(['Introduction inventée des Pères.']),
  'commentary/peres/jn/2': FATHERS_ON_JOHN,
};

const OTHERS = {
  'commentary/fillion/jn': makeBook(['Introduction inventée de Fillion.']),
  'commentary/fillion/jn/2': {
    1: [['', 'Explication inventée, du début.']],
    10: [['', 'Explication inventée, de la fin.']],
  },
  'commentary/fillion/ps': makeBook(['Introduction inventée aux psaumes.']),
  'commentary/fillion/ps/108': { 1: [['', 'Explication inventée du psaume d’avant.']] },
  'commentary/fillion/ps/109': {
    1: [['', 'Explication inventée du psaume.']],
    5: [['', 'Autre explication inventée du psaume.']],
  },
  'commentary/crampon/jn': makeBook(),
  'commentary/crampon/jn/2': { 3: [['', 'Note inventée, au verset 3.']] },
  'commentary/crampon/ps': makeBook([], { 109: 'Sommaire inventé du psaume.' }),
  'commentary/crampon/ps/109': { 2: [['', 'Note inventée du psaume.']] },
};

/** Tous les commentaires de fantaisie, ou tous sauf les Pères. */
export const FANTASY_COMMENTARIES: Readonly<Record<string, unknown>> = { ...FATHERS, ...OTHERS };
export const WITHOUT_FATHERS: Readonly<Record<string, unknown>> = OTHERS;
