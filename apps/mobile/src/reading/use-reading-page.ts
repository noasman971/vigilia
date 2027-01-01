import { useEffect, useEffectEvent, useImperativeHandle, useRef, useState, type Ref } from 'react';
import type { HostInstance, LayoutChangeEvent } from 'react-native';
import type { LightMeasures } from '../light/light-layer';
import type { ReadingPosition } from '../preferences/reading-position';
import { openContentRuler, type ContentRuler } from './content-ruler';
import { focusBlock } from './focus-block';
import { planJump, type Jump } from './jump-history';
import type { RestPlace } from './line-place';
import { isAtPlace, judgeRest } from './page-rest';
import { anchorAtBlock, locateAnchor, readAnchor, resolveAnchor, type ReadingAnchor } from './reading-anchor';
import {
  findLastTextBlock,
  findMarkBlocks,
  findNeighbourStep,
  findPartRanges,
  findReachedMark,
  findStepOf,
  type BlockRange,
} from './reading-marks';
import type { ReadingBlock, ReadingController, ReadingMark, StepDirection } from './reading-types';
import { computeMaxScroll, computeThreadTrace, type PageHeights } from './thread-trace';
import { useReadingScroll } from './use-reading-scroll';

type ReadingPageOptions = {
  readonly blocks: readonly ReadingBlock[];
  readonly marks: readonly ReadingMark[];
  readonly openingMarks: readonly ReadingMark[];
  readonly bottomBarHeight: number;
  readonly initialPosition: Pick<ReadingPosition, 'blockId' | 'part'> | null;
  readonly openingBlockId: string | null;
  readonly controllerRef: Ref<ReadingController>;
  readonly onPositionChange?: (place: RestPlace) => void;
  readonly onMarkChange?: (markId: string) => void;
  readonly onReturnTargetChange?: (target: ReadingMark | null) => void;
};

/** Lieu à tenir si la page change de hauteur, et le repère demandé si un saut y a mené. */
type HeldPlace = { readonly anchor: ReadingAnchor; readonly arrivalIndex: number | null };

/** Remises en place d'une ligne après une mise en page, au plus : l'ancrage natif peut passer après l'une d'elles. */
const MOST_PUT_BACKS = 3;

const findBlock = (blocks: readonly ReadingBlock[], blockId: string | null) =>
  blocks.findIndex(({ id }) => id === blockId);

/** Ouverture de la page. `left` : la place à reprendre, si un bloc demandé passe avant elle. */
type Opening = { readonly place: HeldPlace | null; readonly left: ReadingAnchor | null };

function anchorAtPosition({ blockId, part }: Pick<ReadingPosition, 'blockId' | 'part'>): ReadingAnchor {
  const start = anchorAtBlock(blockId);
  return part > 0 ? { ...start, part, offset: 0 } : start;
}

/** Lieu où la page s'ouvre : le bloc demandé, sinon la place à reprendre. */
function planOpening(options: ReadingPageOptions): Opening {
  const { blocks, openingMarks, initialPosition, openingBlockId } = options;
  const resumed = initialPosition === null ? null : anchorAtPosition(initialPosition);
  if (openingBlockId === null)
    return { place: resumed === null ? null : { anchor: resumed, arrivalIndex: null }, left: null };
  // Les repères d'après n'ont pas encore de bloc : ils ne comptent pas.
  const arrivalIndex = findReachedMark(openingMarks, blocks, findBlock(blocks, openingBlockId));
  return { place: { anchor: anchorAtBlock(openingBlockId), arrivalIndex }, left: resumed };
}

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
  /** Faux : seul le début de la page est monté. */
  const isWhole = marks.length === options.openingMarks.length;
  const contentRef = useRef<HostInstance>(null);
  const viewportHeight = useRef(0);
  const jumps = useRef<readonly Jump[]>([]);
  const announcedMark = useRef<string | null>(null);
  const [opening] = useState(() => planOpening(options));
  /** Ligne tenue. `null` : le doigt a repris la page, la ligne se relève à l'arrêt. */
  const heldPlace = useRef(opening.place);
  /** Hauteur du texte aux dernières mesures. */
  const measuredHeight = useRef(0);
  /** Remises en place encore permises depuis la dernière mise en page. 0 : la page ne bouge plus sans le lecteur. */
  const putBacksLeft = useRef(0);
  /** Vrai : un arrêt est venu avant les mesures de sa page. */
  const isRestMissed = useRef(false);
  /** Place à reprendre qu'un bloc demandé a devancée : la page entière en fait la place quittée. */
  const leftPlace = useRef(opening.left);
  /** Défilement où la page s'est ouverte ; `null` tant qu'elle n'est pas placée. */
  const openedAt = useRef<number | null>(null);
  /** Bloc demandé pendant que la page ne pouvait pas y aller. */
  const awaitedBlockId = useRef<string | null>(null);
  const [isPlaced, setIsPlaced] = useState(opening.place === null);
  const [markIndex, setMarkIndex] = useState(0);
  const [light, setLight] = useState<LightMeasures | null>(null);

  const openRuler = () => openContentRuler(contentRef.current, blocks.length);
  const readHeights = (ruler: ContentRuler): PageHeights => ({
    viewport: viewportHeight.current,
    content: ruler.contentHeight,
    bottomBar: bottomBarHeight,
  });
  const announceReturn = () => {
    const stepId = jumps.current[0]?.fromStepId;
    onReturnTargetChange?.(marks.find((mark) => mark.id === stepId) ?? null);
  };

  /** Défilement où un bloc est à sa place, dans les bornes de la page. */
  const resolveScroll = (ruler: ContentRuler, anchor: ReadingAnchor, index: number) =>
    Math.min(computeMaxScroll(readHeights(ruler)), Math.max(0, resolveAnchor(anchor, ruler.frame(index))));
  /** Défilement où la ligne tenue est à sa place ; `null` : aucune ne l'est, ou il n'en reste rien. */
  const findHeldScroll = (ruler: ContentRuler): number | null => {
    const place = heldPlace.current === null ? null : locateAnchor(heldPlace.current.anchor, blocks);
    return place === null ? null : resolveScroll(ruler, place.anchor, place.index);
  };

  /** Vrai si la dernière ligne du texte se voit. Le début d'une longue page, seul, n'a pas de repères : jamais vrai. */
  const isEndInView = (ruler: ContentRuler): boolean => {
    const last = findLastTextBlock(marks, blocks);
    if (last < 0) return false;
    const { top, height } = ruler.frame(last);
    return top + height <= ruler.scrollY + viewportHeight.current - bottomBarHeight;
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
      putBacksLeft.current = 0;
      awaitedBlockId.current = null;
    },
    onRest: (arrivalIndex) => {
      const ruler = openRuler();
      if (ruler === null) return;
      const verdict = judgeRest({
        y: ruler.scrollY,
        heldY: findHeldScroll(ruler),
        contentHeight: ruler.contentHeight,
        measuredHeight: measuredHeight.current,
        isSettling: putBacksLeft.current > 0,
      });
      const held = heldPlace.current;
      isRestMissed.current = verdict === 'wait';
      if (verdict === 'wait') return;
      if (verdict === 'putBack' && held !== null) {
        putBacksLeft.current -= 1;
        goToAnchor(ruler, held.anchor, held.arrivalIndex);
        return;
      }
      putBacksLeft.current = 0;
      if (verdict === 'read') {
        heldPlace.current = { anchor: readAnchor(blocks, ruler, ruler.scrollY), arrivalIndex };
      }
      const place = heldPlace.current?.anchor;
      if (place === undefined) return;
      onPositionChange?.({ blockId: place.blockId, part: place.part, isEndInView: isEndInView(ruler) });
    },
    onReturnRange: (isNear) => (isNear ? announceReturn() : onReturnTargetChange?.(null)),
  });

  /** Remet un lieu à sa place dans une page mesurée ; rend le défilement choisi. */
  const goToAnchor = (ruler: ContentRuler, wanted: ReadingAnchor, arrivalIndex: number | null) => {
    const place = locateAnchor(wanted, blocks);
    if (place === null) return null;
    heldPlace.current = { anchor: place.anchor, arrivalIndex };
    const y = resolveScroll(ruler, place.anchor, place.index);
    scroll.goTo(y, arrivalIndex);
    return { y, index: place.index };
  };

  const measure = () => {
    const ruler = openRuler();
    if (ruler === null || viewportHeight.current === 0) return;
    measuredHeight.current = ruler.contentHeight;
    // Dès maintenant : un arrêt peut passer avant l'image suivante, où la ligne est remise.
    putBacksLeft.current = heldPlace.current === null ? 0 : MOST_PUT_BACKS;
    const heights = readHeights(ruler);
    const markTops = findMarkBlocks(marks, blocks).map((index) => (index < 0 ? 0 : ruler.frame(index).top));
    const trace = computeThreadTrace(markTops, heights);
    const parts = measureParts(ruler, findPartRanges(marks, blocks));
    // Une page qui se monte n'a pas encore de repères : chaque morceau ajouté redessinerait pour rien la même lumière.
    setLight((known) => (known?.parts.size === 0 && parts.size === 0 ? known : { trace, parts }));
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
      if (held !== null && laidOut !== null) {
        const landed = goToAnchor(laidOut, held.anchor, held.arrivalIndex);
        if (landed !== null) openedAt.current = landed.y;
      } else if (isRestMissed.current) scroll.watchRest();
      noteLeftPlace();
      if (awaitedBlockId.current !== null) goToBlock(awaitedBlockId.current, held?.anchor);
      setIsPlaced(true);
    });
  };

  const proposeReturn = () => {
    scroll.setReturnArrival(jumps.current.at(-1)?.arrival ?? null);
    announceReturn();
  };

  /**
   * Ouvrir la page à un bloc demandé, c'est quitter la place à reprendre : « Revenir à » y ramène, une fois la page entière. Le
   * doigt peut l'avoir reprise avant.
   */
  const noteLeftPlace = () => {
    const [from, arrival] = [leftPlace.current, openedAt.current];
    if (from === null || arrival === null || !isWhole) return;
    leftPlace.current = null;
    const markLeft = marks[findReachedMark(marks, blocks, findBlock(blocks, from.blockId))];
    jumps.current = [{ from, fromStepId: findStepOf(marks, markLeft)?.id ?? '', arrow: null, arrival }];
    proposeReturn();
  };

  /** Après un saut ou un retour : « Revenir à » et le lecteur d'écran suivent. */
  const settle = (landed: { readonly index: number } | null) => {
    proposeReturn();
    if (landed !== null) focusBlock(contentRef.current, landed.index);
  };

  /** À l'ouverture, le lecteur d'écran va au bloc demandé, une fois la page visible : transparente, il l'ignorerait (supposé). */
  const focusOpening = useEffectEvent(() => {
    const index = findBlock(blocks, options.openingBlockId);
    if (isPlaced && index >= 0) focusBlock(contentRef.current, index);
  });
  useEffect(() => focusOpening(), [isPlaced]);

  /**
   * Saute à un bloc. `arrivalIndex` : le repère qu'il ouvre, ou qui le contient. `left` : la place quittée, si
   * le défilement ne la dit pas encore.
   */
  const jump = (
    target: ReadingBlock | undefined,
    arrivalIndex: number,
    arrow: StepDirection | null,
    left?: ReadingAnchor,
  ) => {
    const ruler = openRuler();
    if (ruler === null || target === undefined) return;
    const y = scroll.scrollY.get();
    const plan = planJump(jumps.current, arrow, y, viewportHeight.current);
    jumps.current = plan.kept;
    if (plan.kind === 'undo') {
      settle(goToAnchor(ruler, plan.to, null));
      return;
    }
    const from = left ?? readAnchor(blocks, ruler, y);
    const fromStepId = findStepOf(marks, marks[markIndex])?.id ?? '';
    const landed = goToAnchor(ruler, anchorAtBlock(target.id), arrivalIndex);
    if (landed !== null) jumps.current = [...plan.kept, { from, fromStepId, arrow, arrival: landed.y }];
    settle(landed);
  };

  const jumpToMark = (index: number, arrow: StepDirection | null) =>
    jump(blocks[findMarkBlocks(marks, blocks)[index] ?? -1], index, arrow);

  /** Saute à un bloc, ou le note : la mise en page qui vient y mènera. */
  const goToBlock = (blockId: string, left?: ReadingAnchor) => {
    const place = findBlock(blocks, blockId);
    const canGo = place >= 0 && viewportHeight.current > 0 && openRuler() !== null;
    awaitedBlockId.current = canGo ? null : blockId;
    if (canGo) jump(blocks[place], findReachedMark(marks, blocks, place), null, left);
  };

  useImperativeHandle(options.controllerRef, () => ({
    jumpTo: (markId) => {
      jumpToMark(
        marks.findIndex((mark) => mark.id === markId),
        null,
      );
    },
    goToBlock: (blockId) => goToBlock(blockId),
    step: (direction) => {
      const next = findNeighbourStep(marks, marks[markIndex]?.id ?? '', direction);
      if (next !== null) jumpToMark(marks.indexOf(next), direction);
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
      const heldY = findHeldScroll(ruler);
      // Déjà tenue : la relever d'après la hauteur la ferait glisser un peu à chaque réglage.
      if (heldY !== null && isAtPlace(ruler.scrollY, heldY)) return;
      const arrivalIndex = heldPlace.current?.arrivalIndex ?? null;
      heldPlace.current = { anchor: readAnchor(blocks, ruler, ruler.scrollY), arrivalIndex };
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
    /** Faux : la lampe serait en haut du fil, puis sauterait à sa place avec les repères de la page entière. */
    isLampPlaced: isWhole || opening.place === null,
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
