/**
 * Forme de l'écran : combien de place il reste une fois le texte agrandi. Seuils de la maquette C, comptés
 * en lettres (`em` de 18 dp, réglage du téléphone compris), pas en modèles de téléphones.
 */
import { clampFontScale } from '../theme/typography.ts';

/** Échelle du texte prié : lettrines et signes en marge seulement si la colonne le permet. */
export type PrayerScale = 'normal' | 'large' | 'huge';

/** Fenêtre à décrire : sa largeur utile, sans l'encoche ni les boutons du côté (`useSafeWindow`). */
export type WindowSize = { readonly width: number; readonly height: number; readonly fontScale: number };

export type ScreenShape = {
  readonly width: number;
  readonly height: number;
  /** Réglage du téléphone, borné de 1 à 2. */
  readonly fontScale: number;
  /** 700 dp de large et plus : grandes marges de côté. Vrai aussi pour un téléphone couché. */
  readonly isWide: boolean;
  /** Large, et 600 dp de haut au moins : la place de grands titres et de grands blocs. */
  readonly isTablet: boolean;
  /** Fenêtre basse : un téléphone couché. */
  readonly isShort: boolean;
  /** Moins de 16,4 em : onglets sur deux rangées. */
  readonly isNarrow: boolean;
  /** Moins de 14 em : une seule colonne partout. */
  readonly isVeryNarrow: boolean;
  /** Très étroit, ou texte prié de 32 dp et plus : marges réduites. */
  readonly hasSmallMargins: boolean;
  readonly prayerScale: PrayerScale;
};

const REFERENCE_SIZE = 18;
const WIDE_WIDTH = 700;
/** Petit côté des plus petites tablettes (`sw600dp` d'Android) ; un téléphone couché a moins de 460 dp. */
const TABLET_HEIGHT = 600;
const SHORT_HEIGHT = 460;

/** Forme de l'écran pour une fenêtre, un réglage du téléphone et une taille de texte prié. */
export function describeScreenShape(window: WindowSize, prayerSize: number): ScreenShape {
  const fontScale = clampFontScale(window.fontScale);
  const room = window.width / (REFERENCE_SIZE * fontScale);
  const readSize = prayerSize * fontScale;
  const isWide = window.width >= WIDE_WIDTH;
  return {
    width: window.width,
    height: window.height,
    fontScale,
    isWide,
    isTablet: isWide && window.height >= TABLET_HEIGHT,
    isShort: window.height < SHORT_HEIGHT,
    isNarrow: room < 16.4,
    isVeryNarrow: room < 14,
    hasSmallMargins: room < 14 || readSize >= 32,
    prayerScale: readSize <= 23 ? 'normal' : readSize <= 30 ? 'large' : 'huge',
  };
}

/** Marges d'un écran : `rail` porte le fil et sa lampe, `threadX` est l'abscisse du fil. */
export type ScreenMargins = { readonly rail: number; readonly threadX: number; readonly margin: number };

/** Marges des écrans hors lecture (`--g`, `--fil-x`, `--marge` de la maquette C). */
export function selectScreenMargins(shape: ScreenShape): ScreenMargins {
  if (shape.isWide) return { rail: 88, threadX: 44, margin: 36 };
  if (shape.hasSmallMargins) return { rail: 20, threadX: 9, margin: 12 };
  return { rail: 32, threadX: 16, margin: 20 };
}
