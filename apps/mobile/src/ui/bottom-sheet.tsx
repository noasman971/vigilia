import { useEffect, useEffectEvent, useRef, useState, type ReactNode, type Ref } from 'react';
import {
  AccessibilityInfo,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type HostInstance,
  type ModalProps,
  type ScrollViewInstance,
  type ViewStyle,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import type { ScreenShape } from '../layout/screen-shape';
import { describeSlide } from '../light/motion';
import { useSettings } from '../preferences/settings-context';
import { useBars } from '../reading/bars-context';
import { useAppTheme } from '../theme/app-theme';
import { RADIUS, SPACE, STROKE } from '../theme/tokens';
import { AppText } from './app-text';
import { useKeyboardHeight } from './keyboard-room';
import { RoundButton } from './pills';

/**
 * `half` : la page reste visible au-dessus, sans voile. `tall` : liste ou lecture, page voilée. `full` : un champ à
 * remplir ; toute la hauteur, le champ en haut. Ailleurs, le clavier le couvrirait : une fenêtre `Modal` bord à bord ne se
 * réduit pas sous Android, et iOS pose le clavier par-dessus.
 */
export type SheetVariant = 'half' | 'tall' | 'full';

/** Hauteur au plus, en part de l'écran. Sur un écran bas, une moitié ne montrerait rien. */
const MAX_HEIGHT = { half: 0.6, tall: 0.84, tallOnTablet: 0.7, short: 0.92 } as const;
/** Voile de la page, et ombre d'une feuille sans voile : la couleur de la barre, suivie de son opacité. */
const VEIL_ALPHA = '77';
const SHADOW_ALPHA = '44';
const TABLET_WIDTH = 480;
/** Toutes : par défaut, une fenêtre `Modal` ne s'ouvre que droite sur iPhone. */
const SHEET_ORIENTATIONS: NonNullable<ModalProps['supportedOrientations']> = [
  'portrait',
  'portrait-upside-down',
  'landscape-left',
  'landscape-right',
];

export type BottomSheetProps = {
  readonly visible: boolean;
  /** En haut de la feuille, à côté de la croix ; dit à l'ouverture. */
  readonly title: string;
  readonly titleLanguage?: 'fr' | 'la';
  readonly variant: SheetVariant;
  readonly onClose: () => void;
  /** Appelé une fois la fenêtre partie. Avant, un ordre ou une phrase pour le lecteur d'écran se perd sous elle. */
  readonly onClosed?: () => void;
  /** Défilement du contenu, pour ouvrir une liste à la bonne ligne. */
  readonly scrollRef?: Ref<ScrollViewInstance>;
  readonly children: ReactNode;
};

/**
 * Feuille du bas. Une fenêtre à part (`Modal`) : le bouton retour la ferme, le lecteur d'écran n'en sort pas.
 * Tant qu'elle est ouverte, les barres de lecture restent en place.
 */
export function BottomSheet(props: BottomSheetProps) {
  const { visible, title, titleLanguage = 'fr', variant, onClose, onClosed, scrollRef, children } = props;
  const { colors, margins } = useAppTheme();
  const { bottom } = useSafeAreaInsets();
  const { isMounted, motion, opacity } = useSheetMotion(visible);
  const frame = useSheetFrame(variant);
  const keyboard = useKeyboardHeight(variant === 'full');
  const titleRef = useRef<HostInstance>(null);
  useSteadyBars(visible);
  useClosedCall(isMounted, onClosed);

  const focusTitle = () => {
    if (titleRef.current !== null) AccessibilityInfo.sendAccessibilityEvent(titleRef.current, 'focus');
  };
  return (
    <Modal
      visible={isMounted}
      transparent
      // Sans lui, un iPhone couché se remettrait droit à l'ouverture d'une feuille.
      supportedOrientations={SHEET_ORIENTATIONS}
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
      onShow={focusTitle}
      onDismiss={onClosed}
    >
      {variant !== 'half' && (
        <Animated.View
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.rim + VEIL_ALPHA }, opacity]}
        />
      )}
      {/* Muette pour le lecteur d'écran : « Fermer » et le bouton retour lui suffisent. */}
      <Pressable
        accessible={false}
        importantForAccessibility="no"
        onPress={onClose}
        style={StyleSheet.absoluteFill}
      />
      <Animated.View
        testID="bottom-sheet"
        accessibilityViewIsModal
        onAccessibilityEscape={onClose}
        style={[frame, motion]}
      >
        <View style={[styles.header, { paddingLeft: margins.margin }]}>
          <AppText ref={titleRef} type="block" heading language={titleLanguage} style={styles.title}>
            {title}
          </AppText>
          <RoundButton icon="close" label="Fermer" onPress={onClose} />
        </View>
        <ScrollView
          testID="sheet-scroll"
          ref={scrollRef}
          style={styles.scroll}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.content,
            { paddingHorizontal: margins.margin, paddingBottom: SPACE[6] + bottom + keyboard },
          ]}
        >
          {children}
        </ScrollView>
      </Animated.View>
    </Modal>
  );
}

/** Entrée et sortie : la feuille monte du bas de l'écran. La fenêtre reste montée jusqu'à la fin de la sortie. */
function useSheetMotion(visible: boolean) {
  const { duration, shape } = useAppTheme();
  const travel = shape.height;
  const [isMounted, setMounted] = useState(visible);
  const progress = useSharedValue(0);
  if (visible && !isMounted) setMounted(true);

  useEffect(() => {
    const target = visible ? 1 : 0;
    progress.set(
      withTiming(target, describeSlide(duration.page), (isFinished) => {
        if (isFinished === true && target === 0) scheduleOnRN(setMounted, false);
      }),
    );
  }, [visible, duration.page, progress]);

  const motion = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - progress.get()) * travel }],
  }));
  const opacity = useAnimatedStyle(() => ({ opacity: progress.get() }));
  return { isMounted, motion, opacity };
}

/**
 * Fin de la feuille sur Android, où `onDismiss` n'existe pas : la fenêtre part avec le rendu qui l'ôte. iOS, lui,
 * rend d'abord le lecteur d'écran au bouton qui a ouvert la feuille : il faut y attendre `onDismiss`.
 */
function useClosedCall(isMounted: boolean, onClosed: (() => void) | undefined) {
  const callClosed = useEffectEvent(() => onClosed?.());
  const wasMounted = useRef(isMounted);
  useEffect(() => {
    if (Platform.OS !== 'ios' && wasMounted.current && !isMounted) callClosed();
    wasMounted.current = isMounted;
  }, [isMounted]);
}

function useSteadyBars(visible: boolean) {
  const { lock } = useBars();
  useEffect(() => (visible ? lock('sheet') : undefined), [visible, lock]);
}

/**
 * Cadre aux coins ronds ; sur tablette, une colonne sous le pouce. Le contenu s'écarte
 * de l'encoche des bords que le cadre touche.
 */
function useSheetFrame(variant: SheetVariant): ViewStyle {
  const { colors, shape } = useAppTheme();
  const { settings } = useSettings();
  const { top, left, right } = useSafeAreaInsets();
  const isLeftHand = settings.hand === 'left';
  return {
    ...styles.sheet,
    paddingLeft: shape.isWide && !isLeftHand ? 0 : left,
    paddingRight: shape.isWide && isLeftHand ? 0 : right,
    ...(shape.isWide && (isLeftHand ? styles.columnLeft : styles.columnRight)),
    // En dp, jamais en « % » : Android ouvre la fenêtre sans la place des barres, puis l'agrandit, et la feuille ne
    // reprendrait sa part qu'au premier changement de son contenu. Elle montait alors sous le doigt.
    ...(variant === 'full'
      ? // Tenue par le haut : si l'écran se réduit devant le clavier, le champ ne descend pas dessous.
        { top, bottom: 'auto', height: Math.round(shape.height - top) }
      : { maxHeight: Math.round(shape.height * selectHeightShare(variant, shape)) }),
    backgroundColor: colors.background,
    borderColor: colors.hairline,
    ...(variant === 'half' && { boxShadow: `0 -10px 34px ${colors.rim}${SHADOW_ALPHA}` }),
  };
}

function selectHeightShare(variant: Exclude<SheetVariant, 'full'>, shape: ScreenShape): number {
  if (shape.isShort) return MAX_HEIGHT.short;
  if (variant === 'half') return MAX_HEIGHT.half;
  return shape.isTablet ? MAX_HEIGHT.tallOnTablet : MAX_HEIGHT.tall;
}

const styles = StyleSheet.create({
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
    borderTopWidth: STROKE.hair,
    borderTopLeftRadius: RADIUS.large,
    borderTopRightRadius: RADIUS.large,
  },
  columnRight: { left: 'auto', width: TABLET_WIDTH, borderLeftWidth: STROKE.hair },
  columnLeft: { right: 'auto', width: TABLET_WIDTH, borderRightWidth: STROKE.hair },
  // Rétrécit sous la hauteur au plus, mais ne grandit pas : une feuille courte reste basse.
  scroll: { flexGrow: 0, flexShrink: 1 },
  content: { paddingTop: SPACE[1] },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE[2],
    paddingTop: SPACE[3],
    paddingBottom: SPACE[1],
    paddingRight: SPACE[2],
  },
  // Sa marge intérieure garde le bas des « g » et des « q », que Expo Go 58.0.6 coupe au premier choix (`AppText`).
  title: { flexGrow: 1, flexShrink: 1, flexBasis: 0, paddingVertical: SPACE[2] },
});
