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
import { describeTiming } from '../light/motion';
import { useSettings } from '../preferences/settings-context';
import { useBars } from '../reading/bars-context';
import { useAppTheme } from '../theme/app-theme';
import { RADIUS, SPACE, STROKE } from '../theme/tokens';
import { FONT } from '../theme/typography';
import { AppText } from './app-text';
import { Touchable } from './touchable';

/** `half` : le texte reste visible au-dessus, sans voile. `tall` : liste ou lecture, page voilée. */
export type SheetVariant = 'half' | 'tall';

/** Hauteur au plus, en part de l'écran. Sur un écran bas, une moitié ne montrerait rien. */
const MAX_HEIGHT = { half: 0.5, tall: 0.82, tallOnTablet: 0.7, short: 0.92 } as const;
/** Voile de la page : le fond du thème à 72 %, écrit en fin de « #rrggbb ». */
const VEIL_ALPHA = 'b8';
const ENTRY_TRAVEL = 24;
const TABLET_WIDTH = 480;
const CLOSE_HEIGHT = 56;
/** Toutes : par défaut, une fenêtre `Modal` ne s'ouvre que droite sur iPhone. */
const SHEET_ORIENTATIONS: NonNullable<ModalProps['supportedOrientations']> = [
  'portrait',
  'portrait-upside-down',
  'landscape-left',
  'landscape-right',
];

export type BottomSheetProps = {
  readonly visible: boolean;
  /** Dit à l'ouverture. À l'écran pour `tall` ; pour le seul lecteur d'écran sinon, faute de place. */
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
  const { isMounted, motion, opacity } = useSheetMotion(visible);
  const frame = useSheetFrame(variant);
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
      {variant === 'tall' && (
        <Animated.View
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.background + VEIL_ALPHA }, opacity]}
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
        <ScrollView
          ref={scrollRef}
          style={styles.scroll}
          contentContainerStyle={[styles.content, { paddingHorizontal: margins.margin }]}
        >
          <AppText
            ref={titleRef}
            type="block"
            heading
            language={titleLanguage}
            style={variant === 'tall' ? styles.title : styles.spokenTitle}
          >
            {title}
          </AppText>
          {children}
        </ScrollView>
        <CloseButton onPress={onClose} />
      </Animated.View>
    </Modal>
  );
}

function CloseButton({ onPress }: { readonly onPress: () => void }) {
  const { colors } = useAppTheme();
  const { bottom } = useSafeAreaInsets();
  return (
    <View style={[styles.closeRow, { borderColor: colors.hairline, paddingBottom: bottom }]}>
      <Touchable onPress={onPress} style={styles.close}>
        <AppText type="ui" family={FONT.textSemiBold}>
          Fermer
        </AppText>
      </Touchable>
    </View>
  );
}

/** Entrée et sortie. La fenêtre reste montée jusqu'à la fin de la sortie. */
function useSheetMotion(visible: boolean) {
  const { duration } = useAppTheme();
  const [isMounted, setMounted] = useState(visible);
  const progress = useSharedValue(0);
  if (visible && !isMounted) setMounted(true);

  useEffect(() => {
    const target = visible ? 1 : 0;
    progress.set(
      withTiming(target, describeTiming(duration.medium), (isFinished) => {
        if (isFinished === true && target === 0) scheduleOnRN(setMounted, false);
      }),
    );
  }, [visible, duration.medium, progress]);

  const motion = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ translateY: (1 - progress.get()) * ENTRY_TRAVEL }],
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
 * Cadre : un seul grand coin rond, du côté du fil ; sur tablette, une colonne sous le pouce. Le contenu s'écarte
 * de l'encoche des bords que le cadre touche.
 */
function useSheetFrame(variant: SheetVariant): ViewStyle {
  const { colors, shape } = useAppTheme();
  const { settings } = useSettings();
  const { left, right } = useSafeAreaInsets();
  const isLeftHand = settings.hand === 'left';
  return {
    ...styles.sheet,
    paddingLeft: shape.isWide && !isLeftHand ? 0 : left,
    paddingRight: shape.isWide && isLeftHand ? 0 : right,
    ...(isLeftHand ? styles.roundRight : styles.roundLeft),
    ...(shape.isWide && (isLeftHand ? styles.columnLeft : styles.columnRight)),
    // En dp, jamais en « % » : Android ouvre la fenêtre sans la place des barres, puis l'agrandit, et la feuille ne
    // reprendrait sa part qu'au premier changement de son contenu. Elle montait alors sous le doigt.
    maxHeight: Math.round(shape.height * selectHeightShare(variant, shape)),
    backgroundColor: colors.blockLit,
    borderColor: colors.contour,
  };
}

function selectHeightShare(variant: SheetVariant, shape: ScreenShape): number {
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
  },
  roundLeft: { borderTopLeftRadius: RADIUS.large },
  roundRight: { borderTopRightRadius: RADIUS.large },
  columnRight: { left: 'auto', width: TABLET_WIDTH, borderLeftWidth: STROKE.hair },
  columnLeft: { right: 'auto', width: TABLET_WIDTH, borderRightWidth: STROKE.hair },
  // Rétrécit sous la hauteur au plus, mais ne grandit pas : une feuille courte reste basse.
  scroll: { flexGrow: 0, flexShrink: 1 },
  content: { paddingTop: SPACE[5], paddingBottom: SPACE[3] },
  // Une marge intérieure, reprise à l'extérieur : le bas des « q » et des « j » a sa place dans la boîte du titre. Au
  // premier choix dans la feuille, Expo Go 58.0.6 réécrit ce texte et le coupe à sa boîte (voir `AppText`).
  title: { marginTop: -SPACE[2], paddingVertical: SPACE[2], marginBottom: SPACE[3] - SPACE[2] },
  spokenTitle: { position: 'absolute', height: 1, overflow: 'hidden', color: 'transparent' },
  closeRow: { borderTopWidth: STROKE.hair },
  close: { minHeight: CLOSE_HEIGHT, alignItems: 'center' },
});
