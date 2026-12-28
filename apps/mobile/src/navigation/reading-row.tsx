import { useState } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { useSettings } from '../preferences/settings-context';
import type { ReadPlace } from '../reading/reading-marks';
import { useReadingRowPresence, type ReadingTab } from '../reading/reading-row-presence';
import { useAppTheme } from '../theme/app-theme';
import { RADIUS, SPACE, STROKE } from '../theme/tokens';
import { FONT } from '../theme/typography';
import { AppText, TextSpan } from '../ui/app-text';
import { Icon } from '../ui/icon';
import { Touchable } from '../ui/touchable';
import {
  CHEVRON_GAP,
  CHEVRON_SIZE,
  fitsBeside,
  NAME_LEADING,
  READING_ROW_PADDING,
  READING_ROW_SIDE,
} from './reading-row-layout';
import { SlidingBar } from './sliding-bar';
import { useBottomSpace } from './use-bottom-space';

export type ReadingRowProps = {
  /** Onglet de la page qu'on lit. */
  readonly tab: ReadingTab;
  /** Lieu lu : « Introït », ou « Consécration » dans « Canon ». `null` : pas encore connu. */
  readonly place: ReadPlace | null;
  /** Attitude du moment : « Debout ». */
  readonly posture?: string | null;
  /** Nom du passage suivant, écrit après le lieu : « puis Kyrie ». */
  readonly nextTitle?: string | null;
  /** `null` : rien de ce côté, la flèche s'éteint. */
  readonly onPrevious: (() => void) | null;
  readonly onNext: (() => void) | null;
  readonly onOpenParts: () => void;
  readonly onOpenTextSettings: () => void;
  /** Lieu quitté par un saut : « Revenir à : Canon ». `null` : la ligne ne paraît pas. */
  readonly comeBack: { readonly title: string; readonly onPress: () => void } | null;
};

/** Ombre de la pastille : la couleur de la barre, écrite en fin de « #rrggbb ». */
const SHADOW_ALPHA = '44';
const FAINT = 0.35;

/**
 * Espace insécable après un nom : dans une case à sa mesure, Android 15 couperait sa dernière lettre (`AppText`).
 */
const SLACK = String.fromCharCode(0xa0);

/**
 * Barre de lecture : une pastille qui flotte au-dessus des onglets, ou à côté d'eux sur un téléphone couché. Passage
 * précédent, lieu lu (il ouvre la liste des parties), passage suivant, et les réglages de lecture du côté du pouce.
 */
export function ReadingRow({ tab, comeBack, ...commands }: ReadingRowProps) {
  const { settings } = useSettings();
  const { isOneLine, tabSpace, readingSpace, readingRimHeight, readingRow, inset } = useBottomSpace();
  const paint = usePillPaint();
  const side = usePillSide();
  useReadingRowPresence(tab);
  const { height, gapBelow } = readingRow;
  const bottom = isOneLine ? inset + (readingRimHeight - height) / 2 : tabSpace + gapBelow;
  const isLeftHand = settings.hand === 'left';
  return (
    <>
      {comeBack !== null && <ComeBackPill {...comeBack} />}
      <SlidingBar isFloating bottom={bottom} travel={readingSpace} style={[side, styles.pill, paint]}>
        <View style={[styles.row, isLeftHand && styles.mirrored, { minHeight: height - 2 * STROKE.hair }]}>
          <View style={styles.commands}>
            <ArrowButton name="left" label="Passage précédent" onPress={commands.onPrevious} />
            <PlaceButton
              place={commands.place}
              posture={commands.posture ?? null}
              nextTitle={commands.nextTitle ?? null}
              onPress={commands.onOpenParts}
            />
            <ArrowButton name="right" label="Passage suivant" onPress={commands.onNext} />
          </View>
          <TextSettingsButton onPress={commands.onOpenTextSettings} />
        </View>
      </SlidingBar>
    </>
  );
}

/** Fond de la pastille : la barre brune ; dans les thèmes sombres, un cran plus clair que les onglets, avec un filet. */
function usePillPaint(): ViewStyle {
  const { name, colors } = useAppTheme();
  const paint =
    name === 'light'
      ? { backgroundColor: colors.rim, borderColor: colors.rim }
      : { backgroundColor: colors.block, borderColor: colors.hairline };
  return { ...paint, boxShadow: `0 6px 18px ${colors.rim}${SHADOW_ALPHA}` };
}

/** Largeur et côté : sous le pouce ; téléphone couché, dans la moitié que les onglets laissent libre. */
function usePillSide(): ViewStyle {
  const { settings } = useSettings();
  const { isOneLine, readingRow } = useBottomSpace();
  const isOnLeft = (settings.hand === 'left') !== isOneLine;
  const { width } = readingRow;
  return isOnLeft ? { left: READING_ROW_SIDE, width } : { right: READING_ROW_SIDE, width };
}

/** « Canon · Consécration », ou « Introït » : les deux noms, pour le lecteur d'écran. */
const speakPlace = ({ mark, part }: ReadPlace): string =>
  part === null ? mark.title : `${part.title} · ${mark.title}`;

type PlaceButtonProps = {
  readonly place: ReadPlace | null;
  readonly posture: string | null;
  readonly nextTitle: string | null;
  readonly onPress: () => void;
};

/** Dit où l'on en est, et ce qui suit ; ouvre la liste des parties. */
function PlaceButton({ place, posture, nextTitle, onPress }: PlaceButtonProps) {
  const { colors, shape } = useAppTheme();
  const { hasChevron } = useBottomSpace().readingRow;
  return (
    <Touchable
      accessibilityLabel={place === null ? 'Parties' : `Parties, ${speakPlace(place)}`}
      onPress={onPress}
      style={styles.place}
    >
      <PlaceNames place={place} posture={posture} nextTitle={nextTitle} />
      {hasChevron && <Icon name="up" size={CHEVRON_SIZE * shape.fontScale} color={colors.onRimSoft} />}
    </Touchable>
  );
}

/** Sur une ligne : le lieu en gras, l'attitude du moment, et ce qui suit. Ce qui ne tient pas entier ne s'écrit pas. */
function PlaceNames({ place, posture, nextTitle }: Omit<PlaceButtonProps, 'onPress'>) {
  const { colors } = useAppTheme();
  const { readingRow } = useBottomSpace();
  const { nameSize, nextSize } = readingRow;
  const name = place?.mark.title ?? 'Parties';
  const next = nextTitle == null ? null : `puis ${nextTitle}`;
  const rest = [[posture, next], [posture]]
    .map((words) => words.filter((word) => word != null).join(', '))
    .find((words) => fitsBeside(name, words, readingRow));
  return (
    <AppText
      type="label"
      language={place?.mark.titleLanguage}
      numberOfLines={1}
      style={[styles.names, { fontSize: nameSize, lineHeight: nameSize * NAME_LEADING, color: colors.onRim }]}
    >
      {name}
      {rest !== undefined && rest !== '' && (
        <TextSpan family={FONT.touch} style={{ fontSize: nextSize, color: colors.onRimSoft }}>
          {`${SLACK}${SLACK}${rest}`}
        </TextSpan>
      )}
      {SLACK}
    </AppText>
  );
}

type ArrowButtonProps = {
  readonly name: 'left' | 'right';
  readonly label: string;
  readonly onPress: (() => void) | null;
};

function ArrowButton({ name, label, onPress }: ArrowButtonProps) {
  const { colors } = useAppTheme();
  const { arrowWidth } = useBottomSpace().readingRow;
  return (
    <Touchable
      accessibilityLabel={label}
      disabled={onPress === null}
      onPress={onPress ?? undefined}
      style={[styles.button, { width: arrowWidth, minWidth: arrowWidth }, onPress === null && styles.faint]}
    >
      <Icon name={name} color={colors.onRim} />
    </Touchable>
  );
}

function TextSettingsButton({ onPress }: { readonly onPress: () => void }) {
  const { colors } = useAppTheme();
  const { aaWidth } = useBottomSpace().readingRow;
  return (
    <Touchable
      accessibilityLabel="Réglages de lecture"
      onPress={onPress}
      style={[styles.button, { width: aaWidth }]}
    >
      <Icon name="settings" color={colors.onRim} />
    </Touchable>
  );
}

/** « Revenir à : … », au-dessus de la barre : un saut ne fait jamais perdre sa place. */
function ComeBackPill({ title, onPress }: { readonly title: string; readonly onPress: () => void }) {
  const { colors } = useAppTheme();
  const { readingSpace } = useBottomSpace();
  const side = usePillSide();
  const [height, setHeight] = useState(0);
  const paint = { backgroundColor: colors.background, borderColor: colors.hairline };
  return (
    <SlidingBar
      isFloating
      bottom={readingSpace}
      travel={readingSpace + height}
      onLayout={(event) => setHeight(event.nativeEvent.layout.height)}
      style={[side, styles.pill, paint]}
    >
      <Touchable onPress={onPress} style={styles.comeBack}>
        <Icon name="return" />
        <AppText type="label" family={FONT.touch} style={styles.comeBackText}>
          {'Revenir à : '}
          <TextSpan family={FONT.touchStrong}>{title}</TextSpan>
        </AppText>
      </Touchable>
    </SlidingBar>
  );
}

const styles = StyleSheet.create({
  pill: { borderWidth: STROKE.hair, borderRadius: RADIUS.large + SPACE[1] },
  row: { flexDirection: 'row', alignItems: 'stretch', paddingHorizontal: READING_ROW_PADDING - STROKE.hair },
  // Seul le bouton des réglages change de côté : la flèche gauche mène toujours au passage d'avant.
  mirrored: { flexDirection: 'row-reverse' },
  commands: {
    minWidth: 0,
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  place: {
    minWidth: 0,
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: CHEVRON_GAP,
    borderRadius: RADIUS.medium,
  },
  names: { flexShrink: 1, minWidth: 0, overflow: 'hidden' },
  button: { alignItems: 'center', borderRadius: RADIUS.round },
  faint: { opacity: FAINT },
  comeBack: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: SPACE[3],
    paddingVertical: SPACE[1],
    paddingHorizontal: SPACE[4],
    borderRadius: RADIUS.large,
  },
  comeBackText: { flexGrow: 1, flexShrink: 1 },
});
