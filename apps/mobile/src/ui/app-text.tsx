import { Children, type ReactNode, type Ref } from 'react';
import { StyleSheet, Text, type HostInstance, type TextProps, type TextStyle } from 'react-native';
import { useAppTheme } from '../theme/app-theme';
import { FONT, resolveTypeSize, TITLE_TRACKING, type FontFamily, type TypeName } from '../theme/typography';
import { protectFrenchSpacing, raiseOrdinals, writesFirst } from './french-spacing';

/** Encre d'un texte ; jamais la seule marque d'un sens. */
export type TextTone = 'ink' | 'inkSoft' | 'rubric';

/** Titres et commandes en Noto Sans, texte en EB Garamond, comme la maquette. */
const DEFAULT_FAMILY: Readonly<Record<TypeName, FontFamily>> = {
  tab: FONT.touch,
  label: FONT.touchStrong,
  small: FONT.textMedium,
  ui: FONT.textMedium,
  lead: FONT.textMedium,
  block: FONT.titleSemiBold,
  part: FONT.titleSemiBold,
  mass: FONT.titleMedium,
  day: FONT.titleMedium,
  count: FONT.titleMedium,
};

const TITLES: ReadonlySet<TypeName> = new Set(['block', 'part', 'mass', 'day']);
/** Interligne trop serré pour leurs lettres : les titres, et le grand compte du chapelet. L'appelant en serre d'autres. */
const TIGHT_TYPES: ReadonlySet<TypeName> = new Set([...TITLES, 'count']);

export type AppTextProps = Omit<
  TextProps,
  'allowFontScaling' | 'accessibilityLanguage' | 'accessibilityRole' | 'role'
> & {
  readonly ref?: Ref<HostInstance>;
  readonly type: TypeName;
  readonly family?: FontFamily;
  readonly tone?: TextTone;
  /** Langue du texte entier, dite au lecteur d'écran d'iOS (Android l'ignore dans React Native). */
  readonly language?: 'fr' | 'la';
  /** Vrai : un titre, où le lecteur d'écran s'arrête. */
  readonly heading?: boolean;
  /** Chiffres elzéviriens dans une phrase, alignés dans un compte ou un réglage, et toujours autour de « 1ᵉʳ ». */
  readonly numerals?: 'oldstyle' | 'lining';
};

/**
 * Texte de l'interface. La taille du téléphone est déjà comptée par `resolveTypeSize`, d'où
 * `allowFontScaling={false}`. Le texte prié passe par `prayer-text/`, jamais par ce composant.
 *
 * Dans une rangée, un texte de plusieurs mots prend la place libre (`flexGrow: 1`, ou une seule phrase sur toute la
 * largeur). Dans une case faite à sa mesure, Android 15 peut le couper : React Native mesure la chasse des lettres,
 * Android coupe d'après leur encre, qui dépasse d'une fraction de point (« Répons / bref »). React Native le corrige,
 * mais pas dans l'Expo Go 58.0.6.
 *
 * Un titre, ou un texte dont l'appelant donne l'interligne, est une vue neuve quand le thème ou ses mots changent
 * (`key`). Repeint à sa place, sans changer de taille, un texte se coupe à sa boîte malgré `overflow` : le bas des
 * « g », des « ç » et du « J » de « Janvier » manquait. Même cause, et même remède, dans `prayer-text/`.
 */
export function AppText({
  type,
  family = DEFAULT_FAMILY[type],
  tone = 'ink',
  language = 'fr',
  heading = false,
  numerals,
  style,
  children,
  ...rest
}: AppTextProps) {
  const { name: themeName, colors, shape } = useAppTheme();
  const { fontSize, lineHeight } = resolveTypeSize(type, shape.fontScale, shape.width);
  const tracking = TITLE_TRACKING[type];
  const hasOrdinals = language === 'fr' && family.startsWith('EBGaramond') && typeof children === 'string';
  const words = hasOrdinals ? raiseOrdinals(children) : children;
  const figures = typeof words === 'string' && writesFirst(words) ? 'lining' : numerals;
  const isTight = TIGHT_TYPES.has(type) || StyleSheet.flatten(style)?.lineHeight !== undefined;
  return (
    <Text
      key={isTight ? `${themeName} ${typeof words === 'string' ? words : ''}` : undefined}
      textBreakStrategy={TITLES.has(type) ? 'balanced' : 'highQuality'}
      {...(heading ? { accessible: true, accessibilityRole: 'header' } : {})}
      // Un lecteur d'écran lit mal l'exposant : il garde « 1er ».
      {...(words === children ? {} : { accessibilityLabel: String(children) })}
      // Sans lui, iOS couvre de gris un texte qui se touche.
      suppressHighlighting
      {...rest}
      allowFontScaling={false}
      accessibilityLanguage={language}
      style={[
        styles.text,
        { color: colors[tone], fontFamily: family, fontSize, lineHeight },
        tracking !== undefined && { letterSpacing: tracking * fontSize },
        figures !== undefined && { fontVariant: [figures === 'lining' ? 'lining-nums' : 'oldstyle-nums'] },
        style,
      ]}
    >
      {language === 'fr' ? protectChildren(words) : words}
    </Text>
  );
}

/** Les phrases données telles quelles ; un morceau stylé (`TextSpan`) garde les siennes. */
function protectChildren(children: ReactNode): ReactNode {
  return Children.map(children, (child) => (typeof child === 'string' ? protectFrenchSpacing(child) : child));
}

type TextSpanProps = {
  readonly family?: FontFamily;
  readonly tone?: TextTone;
  /** Corps ou couleur à part, dans une barre d'une seule ligne. */
  readonly style?: Pick<TextStyle, 'color' | 'fontSize' | 'backgroundColor'>;
  /** Le morceau se touche ; `accessibilityLabel` le nomme alors. */
  readonly onPress?: (() => void) | undefined;
  readonly accessibilityLabel?: string | undefined;
  readonly children: ReactNode;
};

/**
 * Morceau stylé à l'intérieur d'un `AppText`. Sans interligne : sur Android, l'interligne d'un
 * morceau s'applique à toutes les lignes du paragraphe.
 */
export function TextSpan(props: TextSpanProps) {
  const { family, tone, style, onPress, accessibilityLabel, children } = props;
  const { colors } = useAppTheme();
  return (
    <Text
      allowFontScaling={false}
      {...(onPress !== undefined && {
        onPress,
        accessibilityLabel,
        accessibilityRole: 'link' as const,
        suppressHighlighting: true,
      })}
      style={[
        family !== undefined && { fontFamily: family },
        tone !== undefined && { color: colors[tone] },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  // `overflow` : les capitales accentuées dépassent un interligne serré, et React Native les couperait.
  text: { includeFontPadding: false, overflow: 'visible' },
});
