import type { LiturgicalColor } from '@vigilia/liturgy-engine';
import { memo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import type { ReadingColumn } from '../reading/reading-column';
import { findPartOf } from '../reading/reading-marks';
import type { ReadingMark } from '../reading/reading-types';
import type { ThreadTrace } from '../reading/thread-trace';
import { LampDot } from './lamp-dot';
import { LampHalo } from './lamp-halo';
import { PartGlow, type TextFrame } from './part-glow';
import { ReadingThread } from './reading-thread';

/** Mesures du texte dont la lumière a besoin. */
export type LightMeasures = {
  readonly trace: ThreadTrace;
  readonly parts: ReadonlyMap<string, TextFrame>;
};

type LightLayerProps = {
  readonly color: LiturgicalColor;
  readonly column: ReadingColumn;
  readonly marks: readonly ReadingMark[];
  readonly markIndex: number;
  readonly measures: LightMeasures;
  /** Éclairer la partie lue. */
  readonly isPartLit: boolean;
  readonly topInset: number;
  readonly scrollY: SharedValue<number>;
  readonly lampY: SharedValue<number>;
};

/**
 * Lumière d'une page de lecture : nappe, halo, fil, nœuds, pastille, du fond vers le dessus. Elle se pose
 * sous le texte, qui reste transparent. Pendant le défilement, seules trois translations changent.
 */
export const LightLayer = memo(function LightLayer(props: LightLayerProps) {
  const { color, column, marks, markIndex, measures, isPartLit, topInset, scrollY, lampY } = props;
  const partId = findPartOf(marks, marks[markIndex])?.id ?? null;
  const withLamp = useAnimatedStyle(() => ({ transform: [{ translateY: lampY.get() }] }));
  const lampPoint = [styles.point, { left: column.threadX }, withLamp];
  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {isPartLit && <PartGlows partId={partId} frames={measures.parts} scrollY={scrollY} />}
      <Animated.View style={lampPoint}>
        <LampHalo
          color={color}
          radius={column.haloRadius}
          base={isPartLit ? 'blockLit' : 'background'}
          ink={column.nearbyInk}
        />
      </Animated.View>
      <ReadingThread
        x={column.threadX}
        trace={measures.trace}
        marks={marks}
        markIndex={markIndex}
        topInset={topInset}
      />
      <Animated.View style={lampPoint}>
        <LampDot color={color} size={column.lampSize} />
      </Animated.View>
    </View>
  );
});

type PartGlowsProps = {
  readonly partId: string | null;
  readonly frames: ReadonlyMap<string, TextFrame>;
  readonly scrollY: SharedValue<number>;
};

/** Nappe de la partie lue, et celle qui s'éteint : jamais plus de deux. */
function PartGlows({ partId, frames, scrollY }: PartGlowsProps) {
  const [shown, setShown] = useState({ current: partId, previous: null as string | null });
  if (shown.current !== partId) setShown({ current: partId, previous: shown.current });
  const withText = useAnimatedStyle(() => ({ transform: [{ translateY: -scrollY.get() }] }));
  const glows = [shown.previous, shown.current].flatMap((id) => {
    const frame = id === null ? undefined : frames.get(id);
    return id === null || frame === undefined ? [] : [{ id, frame }];
  });
  return (
    <Animated.View style={[StyleSheet.absoluteFill, withText]}>
      {glows.map(({ id, frame }) => (
        <PartGlow key={id} frame={frame} isLit={id === partId} />
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({ point: { position: 'absolute', top: 0, width: 0, height: 0 } });
