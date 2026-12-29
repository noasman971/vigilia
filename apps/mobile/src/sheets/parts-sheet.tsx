import { useEffect, useRef, type Ref } from 'react';
import { StyleSheet, View, type HostInstance, type ScrollViewInstance } from 'react-native';
import { holdBlockFocus, releaseBlockFocus } from '../reading/focus-block';
import type { ReadingMark } from '../reading/reading-types';
import { useAppTheme } from '../theme/app-theme';
import { RADIUS, SPACE, STROKE, TARGET } from '../theme/tokens';
import { FONT } from '../theme/typography';
import { AppText } from '../ui/app-text';
import { BottomSheet } from '../ui/bottom-sheet';
import { Button } from '../ui/button';
import { Touchable } from '../ui/touchable';
import { listPartsRows, type ListedPart, type PartsRow } from './parts-list';

/** Colonne du fil, en dp ; le fil passe en son milieu, et s'arrête avant les bouts de la liste. */
const RAIL = { width: 16, end: SPACE[6] } as const;
/** Pastilles : une partie, un lieu dans une partie, la partie en cours. `halo` les détache du fil. */
const DOT = { part: 9, place: 4, current: 15, halo: 4 } as const;

export type PartsSheetProps = {
  readonly visible: boolean;
  readonly onClose: () => void;
  /** « Parties de la messe ». */
  readonly title: string;
  readonly parts: readonly ListedPart[];
  readonly marks: readonly ReadingMark[];
  /** Repère de la ligne lue ; la feuille s'ouvre sur lui. */
  readonly currentMarkId: string | null;
  /** Ce qui se dit d'une partie omise : « pas aujourd'hui ». */
  readonly omittedWords: string;
  readonly onJump: (markId: string) => void;
  /** Lieu quitté par un saut ; `null` : rien à proposer. */
  readonly comeBack: { readonly title: string; readonly onPress: () => void } | null;
};

/** Feuille « Parties » : la page entière d'un coup d'œil, et où l'on en est. */
export function PartsSheet(props: PartsSheetProps) {
  const { visible, onClose, title, parts, marks, currentMarkId, omittedWords, comeBack } = props;
  const { colors } = useAppTheme();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const currentRef = useRef<HostInstance>(null);
  // La page peut partir avant sa feuille : rien ne doit rester retenu.
  useEffect(() => releaseBlockFocus, []);
  // La page défile tout de suite, sous le voile ; le lecteur d'écran, lui, attend que la feuille soit partie.
  const leaveFor = (move: () => void) => {
    holdBlockFocus();
    onClose();
    move();
  };
  return (
    <BottomSheet
      visible={visible}
      title={title}
      variant="tall"
      onClose={onClose}
      onClosed={releaseBlockFocus}
      scrollRef={scrollRef}
    >
      {comeBack !== null && (
        <Button
          icon="return"
          label={`Revenir à : ${comeBack.title}`}
          onPress={() => leaveFor(comeBack.onPress)}
          style={styles.comeBack}
        />
      )}
      <View style={styles.list}>
        <View style={[styles.thread, { backgroundColor: colors.hairline }]} />
        {listPartsRows(parts, marks, currentMarkId, omittedWords).map((row) => (
          <PartRow
            key={row.id}
            row={row}
            rowRef={row.isCurrent ? currentRef : undefined}
            onLayout={row.isCurrent ? () => showInMiddle(scrollRef.current, currentRef.current) : undefined}
            onJump={(markId) => leaveFor(() => props.onJump(markId))}
          />
        ))}
      </View>
    </BottomSheet>
  );
}

/** Amène une ligne au milieu de la feuille, avant qu'elle ne paraisse. La liste n'a pas encore défilé. */
function showInMiddle(scroll: ScrollViewInstance | null, row: HostInstance | null) {
  if (scroll === null || row === null) return;
  const frame = scroll.getBoundingClientRect();
  const { y, height } = row.getBoundingClientRect();
  scroll.scrollTo({ y: Math.max(0, y - frame.y - (frame.height - height) / 2), animated: false });
}

type PartRowProps = {
  readonly row: PartsRow;
  readonly rowRef?: Ref<HostInstance>;
  readonly onLayout?: () => void;
  readonly onJump: (markId: string) => void;
};

function PartRow({ row, rowRef, onLayout, onJump }: PartRowProps) {
  const { colors } = useAppTheme();
  const { id, isCurrent, isInsidePart, isOmitted } = row;
  const style = [styles.row, isInsidePart && styles.inside, isCurrent && { backgroundColor: colors.block }];
  const content = (
    <>
      <RowDot row={row} />
      <RowText row={row} />
    </>
  );
  // Rien à lire dans une partie omise : la ligne se lit, elle ne se touche pas.
  if (isOmitted) {
    return (
      <View accessible style={style}>
        {content}
      </View>
    );
  }
  return (
    <Touchable
      ref={rowRef}
      onLayout={onLayout}
      accessibilityState={{ selected: isCurrent }}
      onPress={() => onJump(id)}
      style={style}
    >
      {content}
    </Touchable>
  );
}

function RowText({ row }: { readonly row: PartsRow }) {
  const { title, titleLanguage, isCurrent, isInsidePart, isOmitted, words } = row;
  const isStrong = isCurrent || (!isInsidePart && !isOmitted);
  return (
    <>
      <AppText
        type="label"
        family={isStrong ? FONT.touchStrong : FONT.touch}
        tone={isOmitted ? 'inkSoft' : 'ink'}
        language={titleLanguage}
        style={styles.title}
      >
        {title}
      </AppText>
      {words !== '' && (
        <AppText type="small" family={FONT.text} tone="inkSoft" style={styles.words}>
          {words}
        </AppText>
      )}
    </>
  );
}

/** Pastille du fil : pleine pour une partie, un point pour un lieu, un cercle pour une partie omise, rouge pour « ici ». */
function RowDot({ row: { isCurrent, isInsidePart, isOmitted } }: { readonly row: PartsRow }) {
  const { colors } = useAppTheme();
  const size = DOT[isCurrent ? 'current' : isInsidePart ? 'place' : 'part'];
  const fill = isCurrent ? colors.rubric : isInsidePart ? colors.inkSoft : colors.ink;
  const paint = isOmitted
    ? { borderWidth: STROKE.hair, borderColor: colors.inkSoft }
    : { backgroundColor: fill };
  return (
    <View style={styles.dotPlace}>
      <View style={[styles.halo, !isCurrent && { backgroundColor: colors.background }]}>
        <View style={[styles.dot, { width: size, height: size }, paint]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  comeBack: { justifyContent: 'flex-start', marginBottom: SPACE[3] },
  // La pastille des mots dépasse un peu la marge de la feuille, comme sur la maquette.
  list: { marginHorizontal: -SPACE[2] },
  thread: {
    position: 'absolute',
    left: SPACE[2] + (RAIL.width - STROKE.hair) / 2,
    top: RAIL.end,
    bottom: RAIL.end,
    width: STROKE.hair,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    // Une ligne qui peut se couper se range en haut de sa case, sauf si on le dit.
    alignContent: 'center',
    alignItems: 'center',
    justifyContent: 'flex-start',
    columnGap: SPACE[3],
    minHeight: TARGET.normal,
    paddingVertical: SPACE[1],
    paddingLeft: SPACE[2] + RAIL.width + SPACE[3],
    paddingRight: SPACE[3],
    borderRadius: RADIUS.medium,
  },
  inside: { paddingLeft: SPACE[2] + RAIL.width + SPACE[7] },
  // Le titre et les mots se partagent la ligne : ni l'un ni l'autre dans une case à sa mesure (`AppText`).
  title: { flexGrow: 1, flexShrink: 1 },
  words: { flexGrow: 1, flexShrink: 1, textAlign: 'right' },
  // Toute la hauteur de la ligne, et non « top: 50 % » : Yoga ne compte pas les marges du haut et du bas.
  dotPlace: {
    position: 'absolute',
    left: SPACE[2],
    top: 0,
    bottom: 0,
    width: RAIL.width,
    alignItems: 'center',
    justifyContent: 'center',
  },
  halo: { padding: DOT.halo, borderRadius: RADIUS.round },
  dot: { borderRadius: RADIUS.round },
});
