import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type LayoutChangeEvent, type ScrollViewInstance } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useScreenReader } from '../../accessibility/use-screen-reader';
import { describeSlide } from '../../light/motion';
import { useAppTheme } from '../../theme/app-theme';
import { MAP_SHADOW, RADIUS, SPACE, TARGET } from '../../theme/tokens';
import { Touchable } from '../../ui/touchable';
import { movePanel, settlePanel, type PanelHeights, type PanelPosition } from './panel-heights';

/** Panneau du bas : où il en est, et où il va. */
export type PanelMotion = {
  readonly position: PanelPosition;
  readonly moveTo: (position: PanelPosition) => void;
  /** Hauteur montrée en ce moment ; elle suit le doigt. */
  readonly height: SharedValue<number>;
};

/** @param isHidden Vrai : la fiche d'une église le remplace, il descend sous l'écran. */
export function usePanelMotion(heights: PanelHeights, isHidden: boolean): PanelMotion {
  const { duration } = useAppTheme();
  const [position, moveTo] = useState<PanelPosition>('middle');
  const goal = isHidden ? 0 : heights[position];
  const height = useSharedValue(goal);
  useEffect(() => {
    height.set(withTiming(goal, describeSlide(duration.medium)));
  }, [goal, duration.medium, height]);
  return { position, moveTo, height };
}

const POSITION_WORDS: Readonly<Record<PanelPosition, string>> = {
  low: 'repliée',
  middle: 'à mi-hauteur',
  high: 'sur tout l’écran',
};
/** Le doigt qui défile un peu de côté ne tire pas le panneau, en dp. */
const DRAG_START = 8;
/** Liste tirée d'autant au-dessus de son début : le panneau redescend. */
const PULL_DOWN = 50;

type MapPanelProps = {
  readonly panel: PanelMotion;
  readonly heights: PanelHeights;
  readonly isHidden: boolean;
  /** En tête : le nombre d'églises. Il reste quand la liste défile. */
  readonly header: ReactNode;
  readonly onHeaderHeight: (height: number) => void;
  readonly children: ReactNode;
};

/** Panneau tiré du bas, à trois hauteurs. Pas tout en haut, le doigt le tire de partout ; en haut, la liste défile. */
export function MapPanel({ panel, heights, isHidden, header, onHeaderHeight, children }: MapPanelProps) {
  const { colors, duration } = useAppTheme();
  const { position, moveTo, height } = panel;
  const isReading = useScreenReader();
  const list = useRef<ScrollViewInstance>(null);
  const start = useSharedValue(0);
  const timing = describeSlide(duration.medium);
  const { low, high } = heights;
  const isHigh = position === 'high';
  useEffect(() => {
    if (!isHigh) list.current?.scrollTo({ y: 0, animated: false });
  }, [isHigh]);

  const createDrag = () =>
    Gesture.Pan()
      .activeOffsetY([-DRAG_START, DRAG_START])
      .onStart(() => start.set(height.get()))
      .onUpdate(({ translationY }) =>
        height.set(Math.min(high, Math.max(Math.min(low, high), start.get() - translationY))),
      )
      .onEnd(({ velocityY }) => {
        const next = settlePanel(height.get(), -velocityY, heights);
        height.set(withTiming(heights[next], timing));
        scheduleOnRN(moveTo, next);
      });
  const place = useAnimatedStyle(() => ({ transform: [{ translateY: high - height.get() }] }));
  const measure = ({ nativeEvent: { layout } }: LayoutChangeEvent) =>
    onHeaderHeight(Math.ceil(layout.height));
  return (
    <Animated.View
      testID="map-panel"
      accessibilityElementsHidden={isHidden}
      importantForAccessibility={isHidden ? 'no-hide-descendants' : 'auto'}
      style={[styles.panel, { height: high, backgroundColor: colors.background }, place]}
    >
      <GestureDetector gesture={createDrag()}>
        <View onLayout={measure} style={styles.header}>
          {header}
          <Touchable
            accessibilityLabel="Liste des églises"
            accessibilityRole="adjustable"
            accessibilityValue={{ text: POSITION_WORDS[position] }}
            accessibilityActions={GRIP_ACTIONS}
            onAccessibilityAction={({ nativeEvent }) =>
              moveTo(movePanel(position, nativeEvent.actionName === 'increment' ? 1 : -1))
            }
            onPress={() => moveTo(isHigh ? 'middle' : movePanel(position, 1))}
            style={styles.grip}
          >
            <View style={[styles.gripLine, { backgroundColor: colors.contour }]} />
          </Touchable>
        </View>
      </GestureDetector>
      <GestureDetector gesture={createDrag().enabled(!isHigh && !isReading)}>
        <View style={styles.body}>
          <ScrollView
            ref={list}
            scrollEnabled={isHigh || isReading}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            onScrollEndDrag={({ nativeEvent }) => {
              if (nativeEvent.contentOffset.y < -PULL_DOWN) moveTo('middle');
            }}
            // Plus bas que tout en haut, la fin de la liste passe sous l'écran : de quoi la faire remonter.
            contentContainerStyle={{ paddingBottom: SPACE[7] + high - heights[position] }}
          >
            {children}
          </ScrollView>
        </View>
      </GestureDetector>
    </Animated.View>
  );
}

const GRIP_ACTIONS = [{ name: 'increment' }, { name: 'decrement' }] as const;
const GRIP = { width: 40, height: 4 } as const;

const styles = StyleSheet.create({
  panel: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: RADIUS.large,
    borderTopRightRadius: RADIUS.large,
    boxShadow: MAP_SHADOW.panel,
  },
  header: { paddingTop: SPACE[5], paddingBottom: SPACE[3] },
  // Sur toute la largeur, par-dessus le haut de la tête : la touche dépasse le trait.
  grip: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: TARGET.normal,
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  gripLine: { ...GRIP, marginTop: SPACE[2], borderRadius: RADIUS.round },
  body: { flex: 1 },
});
