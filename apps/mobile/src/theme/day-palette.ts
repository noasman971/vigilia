/**
 * Couleurs des gravures et des bandeaux : celle du jour, et celle de chaque partie de l'app (maquette du 26 décembre 2026).
 * « L'image suit l'heure, la couleur suit le jour. »
 */
import type { LiturgicalColor } from '@vigilia/liturgy-engine';
import type { ThemeColors, ThemeName } from './tokens.ts';

/** Encre d'une gravure, et fond d'un bandeau sous elle. */
type InkAndGround = { readonly ink: string; readonly ground: string };

/** Couleur d'un jour liturgique. */
export const DAY_INKS: Readonly<Record<LiturgicalColor, InkAndGround>> = {
  white: { ink: '#6b5316', ground: '#7a6428' },
  green: { ink: '#1f4a2d', ground: '#2c5c3a' },
  violet: { ink: '#431d60', ground: '#4d2569' },
  red: { ink: '#7d1414', ground: '#8c1a1a' },
  rose: { ink: '#86405a', ground: '#9a4c69' },
  black: { ink: '#1c1813', ground: '#1c1813' },
};

/** Couleurs fixes des parties de l'app. */
export const SECTION_INKS = {
  gold: '#7a6428',
  azure: '#183763',
  green: '#285734',
  purple: '#5a2a7a',
  red: '#8c1a1a',
  rose: '#8d3d5c',
  black: '#1c1813',
  /** Lectio divina. */
  brown: '#4a2c17',
} as const;

export type SectionInk = keyof typeof SECTION_INKS;

/** Encre claire posée sur un bandeau de couleur : 5:1 au moins sur chacun. */
const ON_GROUND = '#f8f2e6';
/** Bouton plein sur un bandeau. */
const PILL_ON_GROUND = { ground: '#f8f2e6', ink: '#1c1813' } as const;

/** Bandeau de couleur : fond, encre des mots, encre de sa gravure, bouton plein. */
export type Ground = {
  readonly ground: string;
  readonly onGround: string;
  readonly ink: string;
  readonly pill: { readonly ground: string; readonly ink: string };
};

function describeGround({ ink, ground }: InkAndGround, name: ThemeName, colors: ThemeColors): Ground {
  // « Église » : aucune image, aucune plage claire.
  if (name === 'church') {
    return {
      ground: colors.block,
      onGround: colors.ink,
      ink: colors.ink,
      pill: { ground: colors.ink, ink: colors.background },
    };
  }
  return { ground, onGround: ON_GROUND, ink, pill: PILL_ON_GROUND };
}

/** Bandeau à la couleur du jour ; l'or d'un jour blanc tant qu'elle n'est pas calculée. */
export const describeDayGround = (
  color: LiturgicalColor | null,
  name: ThemeName,
  colors: ThemeColors,
): Ground => describeGround(DAY_INKS[color ?? 'white'], name, colors);

/** Bandeau à la couleur d'une partie de l'app. */
export const describeSectionGround = (section: SectionInk, name: ThemeName, colors: ThemeColors): Ground =>
  describeGround({ ink: SECTION_INKS[section], ground: SECTION_INKS[section] }, name, colors);
