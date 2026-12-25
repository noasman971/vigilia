import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSideBleed } from '../layout/use-side-bleed';
import { useSettings } from '../preferences/settings-context';
import type { ReadPlace } from '../reading/reading-marks';
import { useReadingRowPresence, type ReadingTab } from '../reading/reading-row-presence';
import { useAppTheme } from '../theme/app-theme';
import { SPACE, STROKE } from '../theme/tokens';
import { FONT } from '../theme/typography';
import { AaMark } from '../ui/aa-mark';
import { AppText, TextSpan } from '../ui/app-text';
import { Icon } from '../ui/icon';
import { Touchable } from '../ui/touchable';
import { PARTS_ICON_GAP } from './reading-row-layout';
import { SlidingBar } from './sliding-bar';
import { useBottomSpace } from './use-bottom-space';

export type ReadingRowProps = {
  /** Onglet de la page qu'on lit. */
  readonly tab: ReadingTab;
  /** Lieu lu : « Introït », ou « Consécration » dans « Canon ». `null` : pas encore connu. */
  readonly place: ReadPlace | null;
  /** `null` : rien de ce côté, la flèche s'éteint. */
  readonly onPrevious: (() => void) | null;
  readonly onNext: (() => void) | null;
  readonly onOpenParts: () => void;
  readonly onOpenTextSettings: () => void;
  /** Lieu quitté par un saut : « Revenir à : Canon ». `null` : la ligne ne paraît pas. */
  readonly comeBack: { readonly title: string; readonly onPress: () => void } | null;
};

/**
 * Commandes de la lecture : le lieu lu, le passage précédent, le suivant (partie ou psaume), « Aa ». Posées sur la barre d'onglets,
 * ou à côté d'elle sur un téléphone couché ; les onglets sont alors dessinés par-dessus leur moitié de la barre.
 * En miroir de la main gauche.
 */
export function ReadingRow({ tab, comeBack, ...commands }: ReadingRowProps) {
  const { settings } = useSettings();
  const bleed = useSideBleed();
  const { isOneLine, tabsWidth, tabSpace, readingSpace, readingRimHeight, readingRow, inset } =
    useBottomSpace();
  useReadingRowPresence(tab);
  const isLeftHand = settings.hand === 'left';
  const besideTabs = {
    height: readingRimHeight - STROKE.hair,
    marginBottom: inset,
    [isLeftHand ? 'marginLeft' : 'marginRight']: tabsWidth,
  };
  const overTabs = { height: readingRow.height - STROKE.hair };
  return (
    <>
      {comeBack !== null && <ComeBackBar {...comeBack} />}
      <SlidingBar bottom={isOneLine ? 0 : tabSpace} travel={readingSpace} style={bleed}>
        <View style={[styles.row, isLeftHand && styles.mirrored, isOneLine ? besideTabs : overTabs]}>
          <Commands {...commands} isLeftHand={isLeftHand} />
        </View>
      </SlidingBar>
    </>
  );
}

type CommandsProps = Omit<ReadingRowProps, 'comeBack' | 'tab'> & { readonly isLeftHand: boolean };

function Commands(props: CommandsProps) {
  const { place, onPrevious, onNext, onOpenParts, onOpenTextSettings, isLeftHand } = props;
  const { colors } = useAppTheme();
  const { aaGap, aaPadding } = useBottomSpace().readingRow;
  const divider = isLeftHand
    ? { marginRight: aaGap, borderRightWidth: STROKE.hair }
    : { marginLeft: aaGap, borderLeftWidth: STROKE.hair };
  return (
    <>
      <PartsButton place={place} isLeftHand={isLeftHand} onPress={onOpenParts} />
      <ArrowButton name="up" label="Passage précédent" onPress={onPrevious} />
      <ArrowButton name="down" label="Passage suivant" onPress={onNext} />
      <Touchable
        accessibilityLabel="Aa, réglages de lecture"
        onPress={onOpenTextSettings}
        style={[styles.textSettings, { paddingHorizontal: aaPadding, borderColor: colors.hairline }, divider]}
      >
        <AaMark />
      </Touchable>
    </>
  );
}

/** « Canon · Consécration », ou « Introït » : les deux noms, pour le lecteur d'écran. */
const speakPlace = ({ mark, part }: ReadPlace): string =>
  part === null ? mark.title : `${part.title} · ${mark.title}`;

type PartsButtonProps = {
  readonly place: ReadPlace | null;
  readonly isLeftHand: boolean;
  readonly onPress: () => void;
};

/** Ouvre la liste des parties, et dit où l'on en est. */
function PartsButton({ place, isLeftHand, onPress }: PartsButtonProps) {
  const { start, nameGap, hasIcon } = useBottomSpace().readingRow;
  const sides = isLeftHand
    ? { paddingLeft: nameGap, paddingRight: start }
    : { paddingLeft: start, paddingRight: nameGap };
  return (
    <Touchable
      accessibilityLabel={place === null ? 'Parties' : `Parties, ${speakPlace(place)}`}
      onPress={onPress}
      style={[styles.parts, sides]}
    >
      {hasIcon && <Icon name="parts" />}
      <PlaceNames place={place} />
    </Touchable>
  );
}

/** Le lieu en gras, comme la maquette ; au-dessus, la partie qui le contient, ou « Parties ». */
function PlaceNames({ place }: { readonly place: ReadPlace | null }) {
  const { nameLines, labelLineHeight, nameLineHeight } = useBottomSpace().readingRow;
  const hasName = nameLines > 0;
  const part = hasName ? (place?.part ?? null) : null;
  return (
    <View style={styles.names}>
      <AppText
        type="small"
        tone={hasName ? 'inkSoft' : 'ink'}
        family={hasName ? FONT.textMedium : FONT.textSemiBold}
        language={part?.titleLanguage}
        numberOfLines={1}
        style={{ lineHeight: labelLineHeight }}
      >
        {part?.title ?? 'Parties'}
      </AppText>
      {hasName && place !== null && (
        <AppText
          type="ui"
          family={FONT.textSemiBold}
          language={place.mark.titleLanguage}
          numerals="oldstyle"
          numberOfLines={nameLines}
          style={{ lineHeight: nameLineHeight }}
        >
          {place.mark.title}
        </AppText>
      )}
    </View>
  );
}

type ArrowButtonProps = {
  readonly name: 'up' | 'down';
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
      style={[styles.arrow, { width: arrowWidth }]}
    >
      <Icon name={name} color={onPress === null ? colors.contour : colors.ink} />
    </Touchable>
  );
}

/** « Revenir à : … », au-dessus des autres barres : un saut ne fait jamais perdre sa place. */
function ComeBackBar({ title, onPress }: { readonly title: string; readonly onPress: () => void }) {
  const { colors } = useAppTheme();
  const bleed = useSideBleed();
  const { readingSpace } = useBottomSpace();
  const [height, setHeight] = useState(0);
  return (
    <SlidingBar
      bottom={readingSpace}
      travel={readingSpace + height}
      onLayout={(event) => setHeight(event.nativeEvent.layout.height)}
      style={[bleed, { backgroundColor: colors.selected }]}
    >
      <Touchable onPress={onPress} style={styles.comeBack}>
        <Icon name="return" />
        <AppText type="ui" style={styles.comeBackText}>
          {'Revenir à : '}
          <TextSpan family={FONT.textSemiBold}>{title}</TextSpan>
        </AppText>
      </Touchable>
    </SlidingBar>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'stretch' },
  mirrored: { flexDirection: 'row-reverse' },
  parts: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: PARTS_ICON_GAP,
  },
  names: { flexGrow: 1, flexShrink: 1 },
  arrow: { alignItems: 'center' },
  textSettings: { alignItems: 'center' },
  comeBack: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: SPACE[3],
    paddingVertical: SPACE[1],
    paddingHorizontal: SPACE[4],
  },
  comeBackText: { flexGrow: 1, flexShrink: 1 },
});
