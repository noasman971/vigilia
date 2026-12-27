/**
 * Typographie : familles et tailles. Une famille par fichier de police, sans `fontWeight` ni `fontStyle`
 * (Android fabriquerait un faux gras ou une fausse italique).
 *
 * Noto Sans : titres et tout ce qui se touche. EB Garamond : tout ce qui se lit. Cormorant : les lettrines, comme dans la
 * maquette finale (le propriétaire avait choisi EB Garamond le 26 décembre 2026 : à lui de confirmer). Vigilia Signes : ✠, absent des deux autres. ℣ et ℟ sont dans EB Garamond.
 */
export const FONT = {
  titleMedium: 'NotoSans_600SemiBold',
  titleSemiBold: 'NotoSans_600SemiBold',
  titleBold: 'NotoSans_700Bold',
  /** Nom d'un bouton, d'un onglet, d'une ligne qui se touche. */
  touch: 'NotoSans_500Medium',
  touchStrong: 'NotoSans_600SemiBold',
  /** Lettrine. */
  capital: 'Cormorant_500Medium',
  text: 'EBGaramond_400Regular',
  textItalic: 'EBGaramond_400Regular_Italic',
  textMedium: 'EBGaramond_500Medium',
  textSemiBold: 'EBGaramond_600SemiBold',
  /** Image d'un verset, et compte du silence (maquette). */
  display: 'Cormorant_500Medium',
  /** Les deux autres lettres du texte prié (réglage « Lettre »). */
  cormorantItalic: 'Cormorant_500Medium_Italic',
  simple: 'NotoSans_400Regular',
  simpleItalic: 'NotoSans_400Regular_Italic',
  signs: 'VigiliaSignes-Regular',
} as const;

/** Famille de police embarquée. */
export type FontFamily = (typeof FONT)[keyof typeof FONT];

/** Taille : dp à 100 %, plafond en part de la largeur de l'écran, interligne. */
export type TypeSize = { readonly size: number; readonly widthShare?: number; readonly leading: number };

/** Tailles de l'interface ; le texte prié suit le réglage « Aa » (`prayer-text/`). */
export const TYPE = {
  /** Nom d'un onglet. */
  tab: { size: 12, leading: 1.25 },
  /** Bouton, ligne qui se touche. */
  label: { size: 15, leading: 1.3 },
  small: { size: 16, leading: 1.25 },
  ui: { size: 18, leading: 1.3 },
  lead: { size: 21, leading: 1.25 },
  block: { size: 20, widthShare: 0.095, leading: 1.25 },
  part: { size: 22, widthShare: 0.1, leading: 1.22 },
  mass: { size: 25, widthShare: 0.105, leading: 1.2 },
  day: { size: 29, widthShare: 0.115, leading: 1.18 },
  count: { size: 40, widthShare: 0.16, leading: 1.1 },
} as const satisfies Readonly<Record<string, TypeSize>>;

/** Nom d'une taille de l'interface. */
export type TypeName = keyof typeof TYPE;

/** Resserrement des deux plus grands titres, en part du corps. */
export const TITLE_TRACKING: Partial<Readonly<Record<TypeName, number>>> = { mass: -0.01, day: -0.012 };

/** Le réglage de taille du téléphone est suivi de 100 % à 200 %. */
export const MIN_FONT_SCALE = 1;
export const MAX_FONT_SCALE = 2;

/** Réglage de taille du téléphone, borné. */
export function clampFontScale(fontScale: number): number {
  return Math.min(MAX_FONT_SCALE, Math.max(MIN_FONT_SCALE, fontScale));
}

/**
 * Taille d'un texte de l'interface en dp, réglage du téléphone compris. Le `Text` porte donc
 * `allowFontScaling={false}` : Android agrandit le corps et l'interligne selon deux courbes différentes.
 */
export function resolveTypeSize(name: TypeName, fontScale: number, screenWidth: number) {
  const type: TypeSize = TYPE[name];
  const scaled = type.size * clampFontScale(fontScale);
  const fontSize = type.widthShare === undefined ? scaled : Math.min(scaled, screenWidth * type.widthShare);
  return { fontSize, lineHeight: fontSize * type.leading };
}
