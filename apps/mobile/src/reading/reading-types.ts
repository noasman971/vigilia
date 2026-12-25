/** Ce qu'une page de lecture reçoit : des blocs à plat, des repères, une couleur. */

/** Repère du fil : une partie (`parentId` nul), ou un lieu nommé dans une partie longue. */
export type ReadingMark = {
  /** Partie : le `partId` de ses blocs. Sous-repère : l'`id` du bloc où il commence. */
  readonly id: string;
  readonly title: string;
  readonly titleLanguage: 'fr' | 'la';
  readonly parentId: string | null;
  /** Vrai : les flèches s'y arrêtent, comme à une partie. Un psaume, parmi plusieurs. */
  readonly isStep?: true;
};

/** Bloc de texte : un enfant direct du défilement. */
export type ReadingBlock = { readonly id: string; readonly partId: string; readonly isPartTitle: boolean };

/** Sens d'un pas : étape précédente ou suivante. */
export type StepDirection = -1 | 1;

/** Commandes d'une page de lecture. */
export type ReadingController = {
  /** Va à un repère ; la place quittée est gardée. */
  jumpTo(markId: string): void;
  /**
   * Va à un bloc ; la place quittée est gardée. Si la page est cachée, ou si ce bloc n'y est pas encore, elle y
   * va dès qu'elle est mise en page.
   */
  goToBlock(blockId: string): void;
  /** Va à l'étape voisine : une partie, ou un psaume. La flèche inverse défait la flèche si on a lu moins d'un écran. */
  step(direction: StepDirection): void;
  /** Revient à la place du premier saut (« Revenir à : … »). */
  goBack(): void;
  /** À appeler juste avant un réglage qui change la hauteur du texte : la ligne lue ne bouge pas. */
  captureAnchor(): void;
};
