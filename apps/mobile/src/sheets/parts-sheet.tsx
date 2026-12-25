import type { LiturgicalColor } from '@vigilia/liturgy-engine';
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

/** Fil de la liste : abscisse, bouts, et diamètres de ses nœuds, en dp. */
const THREAD = { x: 6.5, end: SPACE[6], opacity: 0.6 } as const;
const NODE_SIZE = { part: 9, place: 3, current: 15 } as const;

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
  /** Couleur de la lampe, sur la ligne en cours. */
  readonly color: LiturgicalColor;
  readonly onJump: (markId: string) => void;
  /** Lieu quitté par un saut ; `null` : rien à proposer. */
  readonly comeBack: { readonly title: string; readonly onPress: () => void } | null;
};

/** Feuille « Parties » : la page entière d'un coup d'œil, et où l'on en est. */
export function PartsSheet(props: PartsSheetProps) {
  const { visible, onClose, title, parts, marks, currentMarkId, omittedWords, color, comeBack } = props;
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
      <View>
        <View style={[styles.thread, { backgroundColor: colors.contour }]} />
        {listPartsRows(parts, marks, currentMarkId, omittedWords).map((row) => (
          <PartRow
            key={row.id}
            row={row}
            color={color}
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
  readonly color: LiturgicalColor;
  readonly rowRef?: Ref<HostInstance>;
  readonly onLayout?: () => void;
  readonly onJump: (markId: string) => void;
};

function PartRow({ row, color, rowRef, onLayout, onJump }: PartRowProps) {
  const { colors } = useAppTheme();
  const { id, isCurrent, isInsidePart, isOmitted } = row;
  const style = [
    styles.row,
    isInsidePart && styles.inside,
    isCurrent && [styles.current, { backgroundColor: colors.selected }],
  ];
  const content = (
    <>
      <RowNode row={row} color={color} />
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

function RowText({ row: { title, titleLanguage, isCurrent, words } }: { readonly row: PartsRow }) {
  return (
    <>
      <AppText
        type="ui"
        family={isCurrent ? FONT.textSemiBold : FONT.textMedium}
        language={titleLanguage}
        numerals="oldstyle"
        style={styles.title}
      >
        {title}
      </AppText>
      {words !== '' && (
        <AppText type="small" tone={isCurrent ? 'ink' : 'inkSoft'} style={styles.words}>
          {words}
        </AppText>
      )}
    </>
  );
}

/** Nœud du fil : un rond par partie, un point par lieu, la lampe sur la ligne en cours. */
function RowNode({ row, color }: { readonly row: PartsRow; readonly color: LiturgicalColor }) {
  const { colors } = useAppTheme();
  const size = NODE_SIZE[row.isCurrent ? 'current' : row.isInsidePart ? 'place' : 'part'];
  const fill = row.isCurrent ? colors.liturgical[color] : row.isInsidePart ? colors.contour : colors.blockLit;
  return (
    <View style={[styles.nodePlace, { left: THREAD.x - size / 2 }]}>
      <View
        style={[
          styles.node,
          { width: size, height: size, backgroundColor: fill, borderColor: colors.contour },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  comeBack: { justifyContent: 'flex-start', marginBottom: SPACE[3] },
  thread: {
    position: 'absolute',
    left: THREAD.x - STROKE.hair / 2,
    top: THREAD.end,
    bottom: THREAD.end,
    width: STROKE.hair,
    opacity: THREAD.opacity,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    // Une ligne qui peut se couper se range en haut de sa case, sauf si on le dit.
    alignContent: 'center',
    alignItems: 'center',
    justifyContent: 'flex-start',
    columnGap: SPACE[2],
    minHeight: TARGET.normal,
    paddingVertical: SPACE[1],
    paddingLeft: SPACE[7],
  },
  inside: { paddingLeft: SPACE[7] + SPACE[5] },
  current: { borderRadius: RADIUS.small },
  // Le titre et les mots se partagent la ligne : ni l'un ni l'autre dans une case à sa mesure (`AppText`).
  title: { flexGrow: 1, flexShrink: 1 },
  words: { flexGrow: 1, flexShrink: 1, paddingRight: SPACE[2], textAlign: 'right' },
  // Toute la hauteur de la ligne, et non « top: 50 % » : Yoga ne compte pas les marges du haut et du bas.
  nodePlace: { position: 'absolute', top: 0, bottom: 0, justifyContent: 'center' },
  node: { borderRadius: RADIUS.round, borderWidth: STROKE.contour },
});
