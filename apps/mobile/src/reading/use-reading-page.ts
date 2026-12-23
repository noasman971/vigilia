import { useImperativeHandle, useRef, useState, type Ref } from 'react';
import type { HostInstance, LayoutChangeEvent } from 'react-native';
import type { LightMeasures } from '../light/light-layer';
import type { ReadingPosition } from '../preferences/reading-position';
import { openContentRuler, type ContentRuler } from './content-ruler';
import { focusBlock } from './focus-block';
import { planJump, type Jump } from './jump-history';
import { anchorAtBlock, locateAnchor, readAnchor, resolveAnchor, type ReadingAnchor } from './reading-anchor';
import {
  findMarkBlocks,
  findNeighbourPart,
  findPartOf,
  findPartRanges,
  type BlockRange,
} from './reading-marks';
import type { ReadingBlock, ReadingController, ReadingMark, StepDirection } from './reading-types';
import { computeMaxScroll, computeThreadTrace, type PageHeights } from './thread-trace';
import { useReadingScroll } from './use-reading-scroll';

type ReadingPageOptions = {
  readonly blocks: readonly ReadingBlock[];
  readonly marks: readonly ReadingMark[];
  readonly bottomBarHeight: number;
  readonly initialPosition: Pick<ReadingPosition, 'blockId' | 'part'> | null;
  readonly controllerRef: Ref<ReadingController>;
  readonly onPositionChange?: (position: { blockId: string; part: number }) => void;
  readonly onMarkChange?: (markId: string) => void;
  readonly onReturnTargetChange?: (target: ReadingMark | null) => void;
};

/** Lieu à tenir si la page change de hauteur, et le repère demandé si un saut y a mené. */
type HeldPlace = { readonly anchor: ReadingAnchor; readonly arrivalIndex: number | null };

const holdPosition = (position: ReadingPageOptions['initialPosition']): HeldPlace | null => {
  if (position === null) return null;
  const start = anchorAtBlock(position.blockId);
  const anchor = position.part > 0 ? { ...start, part: position.part, offset: 0 } : start;
  return { anchor, arrivalIndex: null };
};

const measureParts = (ruler: ContentRuler, ranges: ReadonlyMap<string, BlockRange>) =>
  new Map(
    [...ranges].map(([partId, { first, last }]) => {
      const { top } = ruler.frame(first);
      const end = ruler.frame(last);
      return [partId, { top, height: end.top + end.height - top }];
    }),
  );

/** Mesures, ligne gardée, reprise et sauts d'une page de lecture. */
export function useReadingPage(options: ReadingPageOptions) {
  const { blocks, marks, bottomBarHeight, onPositionChange, onMarkChange, onReturnTargetChange } = options;
  const contentRef = useRef<HostInstance>(null);
  const viewportHeight = useRef(0);
  const jumps = useRef<readonly Jump[]>([]);
  const announcedMark = useRef<string | null>(null);
  const [initialPlace] = useState(() => holdPosition(options.initialPosition));
  const heldPlace = useRef(initialPlace);
  const [isPlaced, setIsPlaced] = useState(initialPlace === null);
  const [markIndex, setMarkIndex] = useState(0);
  const [light, setLight] = useState<LightMeasures | null>(null);

  const openRuler = () => openContentRuler(contentRef.current, blocks.length);
  const readHeights = (ruler: ContentRuler): PageHeights => ({
    viewport: viewportHeight.current,
    content: ruler.contentHeight,
    bottomBar: bottomBarHeight,
  });
  const announceReturn = () => {
    const partId = jumps.current[0]?.fromPartId;
    onReturnTargetChange?.(marks.find((mark) => mark.id === partId) ?? null);
  };

  const scroll = useReadingScroll({
    onMark: (index) => {
      setMarkIndex(index);
      // Une nouvelle mesure redonne le repère : l'écran n'est prévenu que s'il change.
      const markId = marks[index]?.id;
      if (markId === undefined || markId === announcedMark.current) return;
      announcedMark.current = markId;
      onMarkChange?.(markId);
    },
    onDrag: () => {
      heldPlace.current = null;
    },
    onRest: (y, arrivalIndex) => {
      const ruler = openRuler();
      if (ruler === null) return;
      const anchor = readAnchor(blocks, ruler, y);
      heldPlace.current = { anchor, arrivalIndex };
      onPositionChange?.({ blockId: anchor.blockId, part: anchor.part });
    },
    onReturnRange: (isNear) => (isNear ? announceReturn() : onReturnTargetChange?.(null)),
  });

  /** Remet un lieu à sa place dans une page mesurée ; rend le défilement choisi. */
  const goToAnchor = (ruler: ContentRuler, wanted: ReadingAnchor, arrivalIndex: number | null) => {
    const place = locateAnchor(wanted, blocks);
    if (place === null) return null;
    heldPlace.current = { anchor: place.anchor, arrivalIndex };
    const target = resolveAnchor(place.anchor, ruler.frame(place.index));
    const y = Math.min(computeMaxScroll(readHeights(ruler)), Math.max(0, target));
    scroll.goTo(y, arrivalIndex);
    return { y, index: place.index };
  };

  const measure = () => {
    const ruler = openRuler();
    if (ruler === null || viewportHeight.current === 0) return;
    const heights = readHeights(ruler);
    const markTops = findMarkBlocks(marks, blocks).map((index) => (index < 0 ? 0 : ruler.frame(index).top));
    const trace = computeThreadTrace(markTops, heights);
    setLight({ trace, parts: measureParts(ruler, findPartRanges(marks, blocks)) });
    scroll.applyMeasures({
      markTops,
      trace,
      viewportHeight: heights.viewport,
      maxScroll: computeMaxScroll(heights),
    });
    // Une image plus tard : envoyé avec la nouvelle page, le défilement serait borné par l'ancienne hauteur.
    requestAnimationFrame(() => {
      const held = heldPlace.current;
      const laidOut = openRuler();
      if (held !== null && laidOut !== null) goToAnchor(laidOut, held.anchor, held.arrivalIndex);
      setIsPlaced(true);
    });
  };

  /** Après un saut ou un retour : « Revenir à » et le lecteur d'écran suivent. */
  const settle = (landed: { readonly index: number } | null) => {
    scroll.setReturnArrival(jumps.current.at(-1)?.arrival ?? null);
    announceReturn();
    if (landed !== null) focusBlock(contentRef.current, landed.index);
  };

  const jump = (targetIndex: number, arrow: StepDirection | null) => {
    const ruler = openRuler();
    const target = blocks[findMarkBlocks(marks, blocks)[targetIndex] ?? -1];
    if (ruler === null || target === undefined) return;
    const y = scroll.scrollY.get();
    const plan = planJump(jumps.current, arrow, y, viewportHeight.current);
    jumps.current = plan.kept;
    if (plan.kind === 'undo') {
      settle(goToAnchor(ruler, plan.to, null));
      return;
    }
    const from = readAnchor(blocks, ruler, y);
    const fromPartId = findPartOf(marks, marks[markIndex])?.id ?? '';
    const landed = goToAnchor(ruler, anchorAtBlock(target.id), targetIndex);
    if (landed !== null) jumps.current = [...plan.kept, { from, fromPartId, arrow, arrival: landed.y }];
    settle(landed);
  };

  useImperativeHandle(options.controllerRef, () => ({
    jumpTo: (markId) => {
      jump(
        marks.findIndex((mark) => mark.id === markId),
        null,
      );
    },
    step: (direction) => {
      const next = findNeighbourPart(marks, marks[markIndex]?.id ?? '', direction);
      if (next !== null) jump(marks.indexOf(next), direction);
    },
    goBack: () => {
      const first = jumps.current[0];
      const ruler = openRuler();
      if (first === undefined || ruler === null) return;
      jumps.current = [];
      settle(goToAnchor(ruler, first.from, null));
    },
    captureAnchor: () => {
      const ruler = openRuler();
      if (ruler === null) return;
      scroll.freeze();
      const arrivalIndex = heldPlace.current?.arrivalIndex ?? null;
      heldPlace.current = { anchor: readAnchor(blocks, ruler, scroll.scrollY.get()), arrivalIndex };
    },
  }));

  return {
    scrollRef: scroll.scrollRef,
    contentRef,
    scrollY: scroll.scrollY,
    lampY: scroll.lampY,
    light,
    markIndex,
    isPlaced,
    onScroll: scroll.onScroll,
    onContentSizeChange: measure,
    onLayout: (event: LayoutChangeEvent) => {
      const { height } = event.nativeEvent.layout;
      if (height === viewportHeight.current) return;
      viewportHeight.current = height;
      measure();
    },
  };
}
