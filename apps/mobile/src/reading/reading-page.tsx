import type { LiturgicalColor } from '@vigilia/liturgy-engine';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useFocusEffect } from 'expo-router';
import { memo, useCallback, useEffect, type JSX, type Ref } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LightLayer } from '../light/light-layer';
import { useBottomSpace } from '../navigation/use-bottom-space';
import type { ReadingPosition } from '../preferences/reading-position';
import { useSettings } from '../preferences/settings-context';
import { useAppTheme } from '../theme/app-theme';
import { SPACE } from '../theme/tokens';
import { useReadingBars } from './bars-context';
import { PartBand } from './part-band';
import { describeReadingColumn, widenColumn } from './reading-column';
import type { ReadingBlock, ReadingController, ReadingMark } from './reading-types';
import { useReadingPage } from './use-reading-page';
import { useTextPress, type TextPressHandlers } from './use-text-press';

export type ReadingPageProps<B extends ReadingBlock> = {
  /** Tous les blocs de la page, dans l'ordre. Une autre messe demande une autre page (`key`). */
  readonly blocks: readonly B[];
  /** Repères du fil, dans l'ordre du texte. Une partie omise n'en a pas. */
  readonly marks: readonly ReadingMark[];
  readonly color: LiturgicalColor;
  /** Rend un bloc, sans fond : la lumière passe dessous. */
  renderBlock(block: B): JSX.Element;
  /** Place à reprendre, lue une seule fois. */
  readonly initialPosition?: Pick<ReadingPosition, 'blockId' | 'part'> | null;
  /** Bloc demandé, où la page s'ouvre : il passe avant la place à reprendre, quel que soit le réglage. */
  readonly openingBlockId?: string | null;
  /** Place lue, 400 ms après l'arrêt du défilement, si le réglage « Reprendre » le permet. */
  onPositionChange?(position: { blockId: string; part: number }): void;
  readonly controllerRef: Ref<ReadingController>;
  onMarkChange?(markId: string): void;
  /** Partie quittée par le premier saut, tant que « Revenir à : … » se propose ; `null` sinon. */
  onReturnTargetChange?(target: ReadingMark | null): void;
};

/** Objet constant : un nouvel objet à chaque rendu relancerait l'ancrage natif. */
const KEEP_READ_LINE = { minIndexForVisible: 0 } as const;
const KEEP_AWAKE_TAG = 'lecture';

/**
 * Page de lecture : la lumière dessous, le texte par-dessus, le nom de la partie quand les barres s'effacent.
 * Elle occupe tout l'écran, barre d'état et encoche comprises : la lumière y passe, le texte s'arrête avant.
 */
export function ReadingPage<B extends ReadingBlock>(props: ReadingPageProps<B>): JSX.Element {
  const { blocks, marks, color, renderBlock } = props;
  const { settings } = useSettings();
  const { colors, shape } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { readingSpace } = useBottomSpace();
  const { show: showBars, toggle: toggleBars } = useReadingBars();
  const press = useTextPress(toggleBars);
  const column = widenColumn(describeReadingColumn(shape, settings), insets);
  const { scrollRef, contentRef, scrollY, lampY, light, markIndex, isPlaced, ...handlers } = useReadingPage({
    blocks,
    marks,
    bottomBarHeight: readingSpace,
    initialPosition: settings.resumeReading ? (props.initialPosition ?? null) : null,
    openingBlockId: props.openingBlockId ?? null,
    controllerRef: props.controllerRef,
    onPositionChange: settings.resumeReading ? props.onPositionChange : undefined,
    onMarkChange: props.onMarkChange,
    onReturnTargetChange: props.onReturnTargetChange,
  });
  useScreenAwake(settings.keepAwake);
  // Une page qui s'en va barres effacées ne laisse pas l'app sans barres.
  useEffect(() => showBars, [showBars]);

  const visibility = { opacity: isPlaced ? 1 : 0 };
  const padding = {
    paddingTop: SPACE[3],
    paddingLeft: column.paddingLeft,
    paddingRight: column.paddingRight,
    paddingBottom: readingSpace + SPACE[6],
  };
  const frame = { paddingTop: insets.top, marginLeft: -insets.left, marginRight: -insets.right };
  return (
    <View style={[styles.screen, frame, { backgroundColor: colors.background }]}>
      <View style={[styles.fill, visibility]}>
        {light !== null && (
          <LightLayer
            color={color}
            column={column}
            marks={marks}
            markIndex={markIndex}
            measures={light}
            isPartLit={settings.lightCurrentPart}
            topInset={insets.top}
            scrollY={scrollY}
            lampY={lampY}
          />
        )}
        <Animated.ScrollView
          {...handlers}
          ref={scrollRef}
          innerViewRef={contentRef}
          scrollEventThrottle={1}
          maintainVisibleContentPosition={KEEP_READ_LINE}
          showsVerticalScrollIndicator={false}
          style={styles.fill}
          contentContainerStyle={padding}
        >
          {blocks.map((block) => (
            <TextBlock key={block.id} block={block} render={renderBlock} press={press} />
          ))}
        </Animated.ScrollView>
      </View>
      <PartBand marks={marks} markIndex={markIndex} />
    </View>
  );
}

type TextBlockProps<B> = {
  readonly block: B;
  render(block: B): JSX.Element;
  /** Stable : un nouvel objet redessinerait les 300 blocs. */
  readonly press: TextPressHandlers;
};

/**
 * Un bloc, une vue, enfant directe du défilement : l'ancrage natif et les mesures ne voient que celles-là.
 * Quoi que rende `render`, le rang de la vue est celui du bloc.
 */
function PlainTextBlock<B>({ block, render, press }: TextBlockProps<B>) {
  return (
    <View {...press} collapsable={false}>
      {render(block)}
    </View>
  );
}
const TextBlock = memo(PlainTextBlock) as typeof PlainTextBlock;

/**
 * Écran allumé pendant la lecture. Suivi par écran affiché, pas par composant monté : un onglet quitté reste
 * monté, et l'écran resterait allumé partout.
 */
function useScreenAwake(isKeptAwake: boolean) {
  useFocusEffect(
    useCallback(() => {
      if (!isKeptAwake) return undefined;
      // Un refus du téléphone laisse seulement l'écran s'éteindre comme d'habitude.
      activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => undefined);
      return () => {
        deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => undefined);
      };
    }, [isKeptAwake]),
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, overflow: 'hidden' },
  fill: { flex: 1 },
});
