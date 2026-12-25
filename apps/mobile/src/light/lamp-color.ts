/**
 * Couleur et force de la lampe, calculées d'avance.
 *
 * La lumière passe derrière le texte : l'encre n'est jamais voilée. Sur un fond uni, fondre une couleur en
 * « multiply » (thème clair) ou en « screen » (thèmes sombres) revient à mêler simplement la couleur déjà
 * fondue. Aucun mode de fusion n'est donc demandé au téléphone (Android l'ignore avant l'API 29).
 */
import type { LiturgicalColor } from '@vigilia/liturgy-engine';
import { COLORS, type ThemeName } from '../theme/tokens.ts';

/** Surface sous la lampe : le fond de l'écran, ou la nappe de la partie lue. */
export type LampBase = 'background' | 'blockLit';

/** Distance, en dp, de la lampe à la première encre secondaire, et au premier signe rouge s'il y en a. */
export type NearbyInk = { readonly inkSoft: number; readonly rubric: number | null };

/** Réglage d'une lampe : `ink` absent, sa lueur s'arrête avant le texte. */
export type LampSetting = {
  readonly theme: ThemeName;
  readonly color: LiturgicalColor;
  readonly base: LampBase;
  readonly radius: number;
  readonly ink?: NearbyInk;
};

/** Lampe du milieu, en grand texte : le bouton « Église » a besoin du milieu, elle se range à cette place. */
export const NARROW_LAMP_X = 36;

/** Le petit texte le plus proche de la lampe du milieu compte au plus à cette distance. */
const FARTHEST_CENTER_INK = 80;

/**
 * Encre secondaire autour de la lampe du milieu. `distance` : bout du petit texte le plus proche, en dp. Le
 * plafond donne la même lampe à tous les téléphones où le texte est assez loin.
 */
export const describeCenterInk = (distance: number): NearbyInk => ({
  inkSoft: Math.min(FARTHEST_CENTER_INK, distance),
  rubric: null,
});

type Rgb = readonly [number, number, number];

/** Contraste gardé sous la lampe (WCAG 1.4.3, niveau AA). */
const MINIMUM_CONTRAST = 4.5;
/** L'écran arrondit chaque couleur sur 8 bits : dans ces tons, le contraste peut y perdre 0,035. */
const ROUNDING_MARGIN = 0.04;

/** Force du halo du centre au bord : part du rayon, puis part de la force du centre. */
const FALLOFF = [
  [0, 1],
  [0.34, 0.42],
  [0.66, 0.12],
  [1, 0],
] as const;

/** Forces de la maquette C. En lecture, la lampe touche des signes et des références : elle est plus faible. */
const STRENGTH = {
  reading: { light: 0.34, dark: 0.3, church: 0.21 },
  display: { light: 0.34, dark: 0.42, church: 0.26 },
} as const;

/** Un jour blanc, en clair, la lampe éclaire comme une flamme : sa couleur pâle demande plus de force. */
const WHITE_STRENGTH_IN_LIGHT = 0.78;

/** Pas de la recherche d'une force qui garde le contraste. */
const STRENGTH_STEP = 0.005;

const readHex = (hex: string): Rgb => {
  const channel = (start: number) => Number.parseInt(hex.slice(start, start + 2), 16) / 255;
  return [channel(1), channel(3), channel(5)];
};

const combine = (a: Rgb, b: Rgb, blend: (x: number, y: number) => number): Rgb => [
  blend(a[0], b[0]),
  blend(a[1], b[1]),
  blend(a[2], b[2]),
];

const mix = (a: Rgb, b: Rgb, share: number) => combine(a, b, (x, y) => x * (1 - share) + y * share);

const writeRgba = (color: Rgb, alpha: number) =>
  `rgba(${color.map((channel) => Math.round(channel * 255)).join(',')},${Number(alpha.toFixed(4))})`;

/** Couleur d'un jeton (`#rrggbb`) à une opacité donnée. */
export function fadeColor(hex: string, alpha: number): string {
  return writeRgba(readHex(hex), alpha);
}

/** Contraste de deux couleurs opaques (WCAG 2, luminance relative). */
function measureContrast(a: Rgb, b: Rgb): number {
  const linear = (channel: number) =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  const luminance = ([red, green, blue]: Rgb) =>
    0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue);
  const [lighter, darker] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (lighter + 0.05) / (darker + 0.05);
}

/** Part de la force du centre qui reste à `distance` de la lampe. */
function readFalloff(distance: number, radius: number): number {
  const place = distance / radius;
  for (let index = 1; index < FALLOFF.length; index += 1) {
    const [from, high] = FALLOFF[index - 1]!;
    const [to, low] = FALLOFF[index]!;
    if (place <= to) return high + ((place - from) / (to - from)) * (low - high);
  }
  return 0;
}

/** Couleur de la lueur, déjà fondue avec sa surface. */
function blendGlow(theme: ThemeName, color: LiturgicalColor, base: LampBase): Rgb {
  const colors = COLORS[theme];
  const glow = readHex(color === 'white' ? colors.whiteGlow : colors.liturgical[color]);
  const surface = readHex(colors[base]);
  return theme === 'light'
    ? combine(surface, glow, (x, y) => x * y)
    : combine(surface, glow, (x, y) => x + y - x * y);
}

/**
 * Contraste le plus bas des signes rouges et de l'encre secondaire sous une lampe de cette force. La nappe
 * s'arrête aux bords de la partie : le halo déborde sur le fond, et les deux surfaces comptent.
 */
function measureLampContrast(setting: LampSetting & { readonly ink: NearbyInk }, strength: number) {
  const { theme, color, base, radius, ink } = setting;
  const colors = COLORS[theme];
  const glow = blendGlow(theme, color, base);
  const surfaces: readonly LampBase[] = base === 'blockLit' ? ['blockLit', 'background'] : [base];
  const contrasts = surfaces.flatMap((surface) =>
    (['rubric', 'inkSoft'] as const).flatMap((name) => {
      const distance = ink[name];
      if (distance === null) return [];
      const lit = mix(readHex(colors[surface]), glow, strength * readFalloff(distance, radius));
      return measureContrast(readHex(colors[name]), lit);
    }),
  );
  return Math.min(...contrasts);
}

/** Force du halo en son centre : celle de la maquette, baissée s'il le faut pour garder le contraste. */
export function computeLampStrength(setting: LampSetting): number {
  const { theme, color, ink } = setting;
  if (color === 'black') return 0;
  const isFlame = theme === 'light' && color === 'white';
  const wanted = isFlame
    ? WHITE_STRENGTH_IN_LIGHT
    : STRENGTH[typeof ink?.rubric === 'number' ? 'reading' : 'display'][theme];
  if (ink === undefined) return wanted;
  const least = MINIMUM_CONTRAST + ROUNDING_MARGIN;
  let strength = wanted;
  while (strength > 0 && measureLampContrast({ ...setting, ink }, strength) < least) {
    strength = Math.max(0, strength - STRENGTH_STEP);
  }
  return strength;
}

/** Dégradé du halo, ou `null` si la lampe est éteinte (noir : Vendredi saint, messe des morts). */
export function describeHalo(setting: LampSetting): string | null {
  const strength = computeLampStrength(setting);
  if (strength === 0) return null;
  const glow = blendGlow(setting.theme, setting.color, setting.base);
  const stops = FALLOFF.map(([place, share]) => `${writeRgba(glow, strength * share)} ${place * 100}%`);
  return `radial-gradient(circle closest-side, ${stops.join(', ')})`;
}

/**
 * Part de la couleur du jour dans l'anneau du grain éclairé ; le reste est l'encre. La maquette en mettait 55 % :
 * un jour blanc, sur le fond clair, l'anneau n'avait que 2,1:1.
 */
const RING_SHARE = 0.4;

/**
 * Grain éclairé du chapelet : son fond, et l'anneau autour de lui. Un jour noir, ou sans couleur, le grain est rouge
 * comme une rubrique : il doit toujours se voir.
 */
export function describeLitBead(
  theme: ThemeName,
  color: LiturgicalColor | null,
): { fill: string; ring: string } {
  const colors = COLORS[theme];
  if (color === null || color === 'black') return { fill: colors.rubric, ring: colors.rubric };
  const fill = colors.liturgical[color];
  return { fill, ring: writeRgba(mix(readHex(colors.ink), readHex(fill), RING_SHARE), 1) };
}

/** Pastille de la lampe. Éteinte : le fond de l'écran, cerné. */
export function describeLampDot(theme: ThemeName, color: LiturgicalColor): { fill: string; border: string } {
  const colors = COLORS[theme];
  if (color === 'black') return { fill: colors.background, border: colors.contour };
  const fill = colors.liturgical[color];
  if (theme === 'light') return { fill, border: colors.contour };
  return { fill, border: writeRgba(mix(readHex(colors.ink), readHex(fill), 0.55), 1) };
}
