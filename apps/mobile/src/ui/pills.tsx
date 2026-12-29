/** Boutons ronds de la maquette : bouton en pastille, bouton d'icône, choix en ligne. */
import { useRef } from 'react';
import {
  ScrollView,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type ScrollViewInstance,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useAppTheme } from '../theme/app-theme';
import { RADIUS, SPACE, STROKE } from '../theme/tokens';
import { FONT } from '../theme/typography';
import { AppText } from './app-text';
import { Icon, type IconName } from './icon';
import { Touchable } from './touchable';

/** Fond clair d'un bouton posé sur une gravure : le papier, à 90 %. */
const PICTURE_ALPHA = 'e6';

type PillButtonProps = {
  readonly label: string;
  readonly onPress: () => void;
  /** Vrai : plein, l'action principale. */
  readonly isMain?: boolean;
  readonly isDisabled?: boolean;
  readonly icon?: IconName;
  /** Couleurs d'un bouton posé sur un bandeau (`Ground`) ; sans elles, celles du thème. */
  readonly paint?: { readonly ground: string; readonly ink: string; readonly border?: string };
  readonly accessibilityLabel?: string;
  readonly style?: StyleProp<ViewStyle>;
};

/** Bouton en pastille. */
export function PillButton(props: PillButtonProps) {
  const {
    label,
    onPress,
    isMain = false,
    isDisabled = false,
    icon,
    paint,
    accessibilityLabel,
    style,
  } = props;
  const { colors } = useAppTheme();
  const main = { ground: colors.ink, ink: colors.background, border: colors.ink };
  const plain = { ground: colors.background, ink: colors.ink, border: colors.hairline };
  const { ground, ink, border = ground } = paint ?? (isMain ? main : plain);
  return (
    <Touchable
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isDisabled }}
      disabled={isDisabled}
      onPress={onPress}
      style={[
        styles.pill,
        { backgroundColor: ground, borderColor: border },
        isDisabled && styles.disabled,
        style,
      ]}
    >
      {icon !== undefined && <Icon name={icon} color={ink} size={20} />}
      <AppText type="label" style={[styles.pillLabel, { color: ink }]}>
        {label}
      </AppText>
    </Touchable>
  );
}

type RoundButtonProps = {
  readonly icon: IconName;
  /** Dit par le lecteur d'écran : l'icône est seule à l'écran. */
  readonly label: string;
  readonly onPress: () => void;
  /** Vrai : posé sur une gravure, sur un rond de papier. */
  readonly isOnPicture?: boolean;
  /** Vrai : sur un rond de la couleur des blocs. */
  readonly isOnBlock?: boolean;
  /** Vrai : l'icône est pleine et rouge (favori gardé). Donné, le bouton est un interrupteur. */
  readonly isActive?: boolean;
  readonly color?: string;
};

/** Bouton d'une seule icône. */
export function RoundButton(props: RoundButtonProps) {
  const { icon, label, onPress, isOnPicture = false, isOnBlock = false, isActive, color } = props;
  const { name, colors } = useAppTheme();
  const paper =
    name === 'church' ? colors.block : name === 'dark' ? colors.block : colors.paper + PICTURE_ALPHA;
  const ground = isOnPicture ? paper : isOnBlock ? colors.block : undefined;
  return (
    <Touchable
      accessibilityLabel={label}
      accessibilityState={isActive === undefined ? undefined : { selected: isActive }}
      onPress={onPress}
      style={[styles.round, { backgroundColor: ground }]}
    >
      <Icon
        name={icon}
        color={isActive === true ? colors.rubric : (color ?? colors.ink)}
        isActive={isActive}
      />
    </Touchable>
  );
}

export type ChipChoice<T> = { readonly value: T; readonly label: string };

type ChipsProps<T> = {
  /** Nom du choix, dit avant chaque pastille : « Mystères : Joyeux ». */
  readonly label: string;
  readonly choices: readonly ChipChoice<T>[];
  readonly value: T;
  readonly onChange: (value: T) => void;
};

/** Pastille de la maquette ; la touche dépasse le dessin et garde 48 dp. */
const CHIP = { size: 13.5, height: 42, slop: 3 } as const;

/** Choix en pastilles, sur une ligne qui défile ; sur plusieurs lignes si le texte est grand. */
export function Chips<T extends string | number>({ label, choices, value, onChange }: ChipsProps<T>) {
  const { colors, shape } = useAppTheme();
  const line = useRef<ScrollViewInstance>(null);
  const isPlaced = useRef(false);
  /** À l'ouverture, le choix en cours est sous les yeux, même loin dans la ligne. */
  const place = ({ nativeEvent: { layout } }: LayoutChangeEvent) => {
    if (isPlaced.current) return;
    isPlaced.current = true;
    if (layout.x + layout.width > shape.width) {
      line.current?.scrollTo({ x: layout.x - SPACE[6], animated: false });
    }
  };
  const chips = choices.map((choice) => {
    const isChosen = choice.value === value;
    const paint = isChosen
      ? { backgroundColor: colors.ink, borderColor: colors.ink }
      : { borderColor: colors.hairline };
    return (
      <Touchable
        key={choice.value}
        accessibilityRole="radio"
        accessibilityLabel={`${label} : ${choice.label}`}
        accessibilityState={{ checked: isChosen }}
        hitSlop={CHIP.slop}
        onLayout={isChosen && !shape.isNarrow ? place : undefined}
        onPress={() => onChange(choice.value)}
        style={[styles.chip, shape.isNarrow && styles.wrapped, paint]}
      >
        <AppText
          type="label"
          family={FONT.touch}
          style={[{ fontSize: CHIP.size * shape.fontScale }, isChosen && { color: colors.background }]}
        >
          {choice.label}
        </AppText>
      </Touchable>
    );
  });
  if (shape.isNarrow) {
    return (
      <View accessibilityRole="radiogroup" style={[styles.chips, styles.chipLines]}>
        {chips}
      </View>
    );
  }
  return (
    <ScrollView
      ref={line}
      horizontal
      accessibilityRole="radiogroup"
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.chips}
      style={styles.chipScroll}
    >
      {chips}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE[2],
    paddingHorizontal: SPACE[6],
    paddingVertical: SPACE[2],
    borderWidth: STROKE.hair,
    borderRadius: RADIUS.round,
  },
  pillLabel: { flexShrink: 1, textAlign: 'center' },
  disabled: { opacity: 0.4 },
  round: { width: 48, height: 48, alignItems: 'center', borderRadius: RADIUS.round },
  chipScroll: { flexGrow: 0 },
  chips: { gap: SPACE[2], paddingHorizontal: SPACE[4], paddingTop: SPACE[1], paddingBottom: SPACE[3] },
  chipLines: { flexDirection: 'row', flexWrap: 'wrap' },
  wrapped: { maxWidth: '100%' },
  chip: {
    minHeight: CHIP.height,
    paddingHorizontal: SPACE[4],
    borderWidth: STROKE.hair,
    borderRadius: RADIUS.round,
  },
});
