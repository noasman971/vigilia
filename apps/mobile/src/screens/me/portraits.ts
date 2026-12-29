/** Images de profil : une figure prise dans une gravure, et son cadrage dans un rond. Pur. */
import { GRAVURE_RATIOS, type GravureName } from '../../gravures/gravure-names.ts';
import type { FramePoint } from '../../gravures/place-in-frame.ts';

/** `zoom` : largeur de la gravure, en largeurs du rond. `focus` : son point à garder, en pour cent. */
export type Portrait = {
  readonly gravure: GravureName;
  readonly label: string;
  readonly zoom: number;
  readonly focus: FramePoint;
};

/** Images au choix, dans l'ordre de la grille. */
export const PORTRAITS: readonly Portrait[] = [
  { gravure: 'f-toussaint', label: 'L’Agneau', zoom: 4.2, focus: [50, 38] },
  { gravure: 'f-immaculee', label: 'Notre-Dame', zoom: 3.4, focus: [50, 22] },
  { gravure: 'f-coeur', label: 'Le Sacré-Cœur', zoom: 3.2, focus: [49, 16] },
  { gravure: 'f-joseph', label: 'Saint Joseph', zoom: 3, focus: [50, 0] },
  { gravure: 'f-michel', label: 'Saint Michel', zoom: 3, focus: [53, 0] },
  { gravure: 'f-jean', label: 'Saint Jean', zoom: 2.4, focus: [48, 39] },
  { gravure: 'f-pierre', label: 'Le Bon Pasteur', zoom: 3.6, focus: [50, 3] },
  { gravure: 'f-innocents', label: 'L’Enfant Jésus', zoom: 3, focus: [50, 39] },
  { gravure: 'f-annonciation', label: 'L’ange Gabriel', zoom: 3.4, focus: [29, 1] },
  { gravure: 'ev-mc', label: 'Saint Marc', zoom: 3.3, focus: [25, 24] },
  { gravure: 'cloche', label: 'La cloche', zoom: 1.7, focus: [50, 50] },
  { gravure: 'livres', label: 'Le cierge', zoom: 4.2, focus: [15, 17] },
];

/** Image d'une gravure gardée ; la première si elle n'est plus au choix. */
export const findPortrait = (gravure: GravureName): Portrait =>
  PORTRAITS.find((portrait) => portrait.gravure === gravure) ?? PORTRAITS[0]!;

/** Taille et place de la gravure dans un rond de `side` dp, comme `background-size` et `background-position`. */
export function placePortrait({ gravure, zoom, focus: [x, y] }: Portrait, side: number) {
  const width = side * zoom;
  const height = width / GRAVURE_RATIOS[gravure];
  return { width, height, left: ((side - width) * x) / 100, top: ((side - height) * y) / 100 };
}
