/** Les versets que les *Homélies sur saint Matthieu* expliquent, imprimés en capitales : de quoi les écrire en minuscules. */
import type { TitleWords } from './capital-titles.ts';

type Fixes = TitleWords['fixes'];

/** « A » et « à » s'y confondent : tout devient « à », puis le verbe reprend sa place. */
const HAVE_OR_TO: Fixes = [
  [' a ', ' à '],
  ['jusqu’a ', 'jusqu’à '],
  ['est-a-dire', 'est-à-dire'],
  ['qui à été', 'qui a été'],
  ['qu’il à été', 'qu’il a été'],
  ['vous à avertis', 'vous a avertis'],
  ['à déjà commis', 'a déjà commis'],
  ['il y à d', 'il y a d'],
  ['y en à quelques', 'y en a quelques'],
  ['vous à plu', 'vous a plu'],
  ['frère à péché', 'frère a péché'],
  ['t’à frappé', 't’a frappé'],
  ['imposteur à dit', 'imposteur a dit'],
];

/** Les accents que l'imprimeur ne met pas toujours sur une capitale. */
const ACCENTS: Fixes = [
  ['deja', 'déjà'],
  ['déja', 'déjà'],
  ['temps-la', 'temps-là'],
  ['celui-la', 'celui-là'],
  ['au-dela', 'au-delà'],
  ['parti de la,', 'parti de là,'],
  ['partit de la,', 'partit de là,'],
  ['était la seul', 'était là seul'],
  ['j’irai la pour', 'j’irai là pour'],
  ['demandèrent, ou est', 'demandèrent, où est'],
  ['d’eux ou devait', 'd’eux où devait'],
  ['Ou voulez-vous', 'Où voulez-vous'],
  ['naitre', 'naître'],
  ['maitre', 'maître'],
  ['haira', 'haïra'],
  ['jeunez', 'jeûnez'],
  ['jeunent', 'jeûnent'],
  ['impots', 'impôts'],
  ['diner', 'dîner'],
  ['paque', 'Pâque'],
  ['voila', 'voilà'],
  ['Voila', 'Voilà'],
  ['fut accomplie', 'fût accomplie'],
];

/** Les capitales du livre, dans son texte : « le Fils de l’homme », « mon Père ». */
const CAPITALS: Fixes = [
  ['fils de l’homme', 'Fils de l’homme'],
  ['volonté de mon père', 'volonté de mon Père'],
  ['gloire, mon père', 'gloire, mon Père'],
  ['Oui, mon père', 'Oui, mon Père'],
  ['à votre père qui', 'à votre Père qui'],
  ['et votre père qui voit', 'et votre Père qui voit'],
  ['emmené par l’esprit', 'emmené par l’Esprit'],
  ['prophète: — et vous', 'prophète: — Et vous'],
  ['Jean-baptiste', 'Jean-Baptiste'],
  ['Éli, éli', 'Éli, Éli'],
  ['Pierre sur Pierre', 'pierre sur pierre'],
  ['le Seigneur de la vigne', 'le seigneur de la vigne'],
];

/** Deux points qui n'ouvrent pas une parole. */
const CLAUSES: Fixes = [
  ['désert : Et', 'désert : et'],
  ['jour : Ce', 'jour : ce'],
  ['crucifient : Et', 'crucifient : et'],
  ['engraisser: Tout', 'engraisser: tout'],
  ['bâtiments: Je', 'bâtiments: je'],
  ['proche : Je', 'proche : je'],
];

export const MATTHEW_VERSE_WORDS: TitleWords = {
  names: [
    ...['Abraham', 'Babylone', 'Béthanie', 'Bethléem', 'Capharnaüm', 'Césarée', 'Christ', 'David', 'Dieu'],
    ...['Élie', 'Emmanuel', 'Galilée', 'Gethsemani', 'Hérode', 'Israël', 'Jean', 'Jéricho', 'Jérusalem'],
    ...['Jésus', 'Jonas', 'Jourdain', 'Juda', 'Judée', 'Juifs', 'Marie', 'Matthieu', 'Moïse', 'Nazareth'],
    ...[
      'Nephtali',
      'Orient',
      'Pâque',
      'Philippes',
      'Pierre',
      'Pilate',
      'Satan',
      'Seigneur',
      'Sidon',
      'Simon',
      'Tyr',
    ],
    ...['Zabulon', 'Zébédée'],
  ],
  fixes: [...ACCENTS, ...HAVE_OR_TO, ...CAPITALS, ...CLAUSES],
};
