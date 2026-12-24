/**
 * Mesure du texte affiché : une lecture de l'arbre déjà mis en page, à la demande, plutôt que 300 `onLayout`.
 * Les lectures sont synchrones. Le défilement s'annule : tout se compte depuis le haut du contenu.
 */

/** Place d'un bloc dans la page, en dp. */
export type BlockFrame = { readonly top: number; readonly height: number };

/** Vue mesurable : ce que ce fichier demande à une vue de React Native. */
export type MeasurableView = {
  readonly children: { readonly length: number; item(index: number): Measurable | null };
} & Measurable;

type Measurable = { getBoundingClientRect(): { readonly y: number; readonly height: number } };

/** Règle posée sur la page. `frame` ne mesure un bloc que si on le demande. */
export type ContentRuler = {
  readonly contentHeight: number;
  readonly blockCount: number;
  frame(index: number): BlockFrame;
};

/**
 * Règle pour une page de `blockCount` blocs, ou `null` si la mesure serait fausse : page pas encore montée,
 * ou onglet quitté (Android le cache et toutes ses hauteurs valent 0).
 */
export function openContentRuler(content: MeasurableView | null, blockCount: number): ContentRuler | null {
  if (content === null) return null;
  const { children } = content;
  const box = content.getBoundingClientRect();
  if (box.height === 0 || blockCount === 0 || children.length !== blockCount) return null;
  return {
    contentHeight: box.height,
    blockCount,
    frame(index) {
      const rect = children.item(index)?.getBoundingClientRect();
      return rect === undefined ? { top: 0, height: 0 } : { top: rect.y - box.y, height: rect.height };
    },
  };
}
