import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View, type ViewStyle } from 'react-native';
import { formatCelebrationLink } from '../../liturgy/celebration-name';
import { describeColorLines, FACT_SEPARATOR } from '../../liturgy/color-lines';
import type { DayView } from '../../liturgy/day-view';
import { useSettings } from '../../preferences/settings-context';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE, TARGET } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText, TextSpan } from '../../ui/app-text';
import { useBlockShape } from '../../ui/block';
import { ThreadDate } from '../../ui/date-button';
import { ColorLineRow, formatColorLine, MemoryLines } from '../../ui/day-lines';
import { Touchable } from '../../ui/touchable';
import { MASS_FAILED_TEXT, YearNotice } from '../../ui/year-notice';
import { describeMassCount, type TodayContent } from './today-content';
import { isLowScreen, resolveActionHeights, resolveDateGap, resolveOrdinaryTitle } from './today-sizes';
import { TomorrowSheet } from './tomorrow-sheet';

/** Part de la messe et du chapelet, côte à côte sur tablette. */
const TABLET_SHARES = { mass: 1.5, rosary: 1 } as const;
/** Largeur du titre sur tablette, en corps : trois ou quatre mots par ligne. */
const TABLET_TITLE_EM = 9;

/** Jour ordinaire : la lampe est sur le fil ; la date, la fête, puis ce qu'on peut prier, sous le pouce. */
export function OrdinaryDay({ content }: { readonly content: TodayContent }) {
  return (
    <>
      <DayHeading content={content} />
      <View style={styles.actions}>
        <DayActions content={content} />
        {content.tomorrow === null ? (
          <View style={styles.noTomorrow} />
        ) : (
          <TomorrowRow day={content.tomorrow} />
        )}
      </View>
    </>
  );
}

function DayHeading({ content }: { readonly content: TodayContent }) {
  const { shape, margins } = useAppTheme();
  const { settings } = useSettings();
  const { scale: density } = useWindowDimensions();
  const threadSide = margins.rail + margins.margin;
  const sides =
    settings.hand === 'left'
      ? { paddingLeft: margins.margin, paddingRight: threadSide }
      : { paddingLeft: threadSide, paddingRight: margins.margin };
  const { day, colorLines } = content;
  const [mainLine, ...otherLines] = colorLines;
  const titleSize = resolveOrdinaryTitle(shape, { title: day.title, density });
  const bottom = SPACE[shape.isTablet ? 10 : isLowScreen(shape) ? 3 : 5];
  return (
    <View style={[sides, { paddingTop: resolveDateGap(shape), paddingBottom: bottom }]}>
      <ThreadDate date={day.date} type="lead" />
      <AppText
        type="day"
        heading
        language="la"
        style={[
          styles.title,
          titleSize,
          shape.isTablet && { maxWidth: titleSize.fontSize * TABLET_TITLE_EM },
        ]}
      >
        {day.title}
      </AppText>
      <View style={styles.lines}>
        {mainLine === undefined ? (
          <AppText type="ui">Couleur non déterminée.</AppText>
        ) : (
          <ColorLineRow line={mainLine} classNumber={day.classNumber} />
        )}
        {otherLines.map((line) => (
          <ColorLineRow key={line.text} line={line} />
        ))}
        <MemoryLines titles={day.commemorationTitles} untitledCount={day.untitledCommemorationCount} />
        <YearNotice isVerified={day.isVerifiedYear} />
      </View>
    </View>
  );
}

function DayActions({ content }: { readonly content: TodayContent }) {
  const { shape, margins } = useAppTheme();
  const { settings } = useSettings();
  const router = useRouter();
  const massShape = useBlockShape('blockLit');
  const rosaryShape = useBlockShape('block');
  const heights = resolveActionHeights(shape);
  const isLeftHand = settings.hand === 'left';
  const padding = { paddingHorizontal: margins.margin };
  const isSideBySide = shape.isTablet && !shape.hasSmallMargins;
  // Un seul grand coin rond par groupe : celui de la messe.
  const smallCorner: ViewStyle = isLeftHand
    ? { borderTopRightRadius: RADIUS.small }
    : { borderTopLeftRadius: RADIUS.small };
  const beside: ViewStyle = {
    flex: TABLET_SHARES.rosary,
    marginLeft: 0,
    marginRight: 0,
    borderRadius: RADIUS.small,
  };
  return (
    <View style={[styles.blocks, isSideBySide && (isLeftHand ? styles.rowReverse : styles.row)]}>
      <Touchable
        onPress={() => router.navigate({ pathname: '/messe', params: { date: content.day.date } })}
        style={[
          massShape,
          styles.block,
          padding,
          { minHeight: heights.mass },
          isSideBySide && { flex: TABLET_SHARES.mass },
        ]}
      >
        <AppText type="part">{formatCelebrationLink(content.celebration)}</AppText>
        <MassDetailLine content={content} />
      </Touchable>
      <Touchable
        onPress={() => router.navigate('/chapelet')}
        style={[
          rosaryShape,
          smallCorner,
          styles.block,
          padding,
          { minHeight: heights.other },
          isSideBySide && beside,
        ]}
      >
        <AppText type="block">Chapelet</AppText>
      </Touchable>
    </View>
  );
}

/** « Sans Gloria ni Credo · préface commune », et le nombre de messes s'il y en a plusieurs. */
function MassDetailLine({ content: { day, shownMass } }: { readonly content: TodayContent }) {
  const massCount = describeMassCount(day);
  const detail = shownMass.status === 'ready' ? shownMass.detail : null;
  if (shownMass.status === 'ready' && detail === null && massCount === null) return null;
  return (
    <AppText type="small" tone="inkSoft">
      {shownMass.status === 'failed' && MASS_FAILED_TEXT}
      {detail?.chants}
      {detail?.preface?.language === 'fr' && `${FACT_SEPARATOR}${detail.preface.text}`}
      {detail?.preface?.language === 'la' && `${FACT_SEPARATOR}préface : `}
      {detail?.preface?.language === 'la' && (
        <TextSpan family={FONT.textItalic}>{detail.preface.text}</TextSpan>
      )}
      {massCount !== null && `${FACT_SEPARATOR}${massCount}`}
    </AppText>
  );
}

function TomorrowRow({ day }: { readonly day: DayView }) {
  const { shape, margins } = useAppTheme();
  const { settings } = useSettings();
  const [isOpen, setOpen] = useState(false);
  const [line] = describeColorLines(day);
  const spokenColor = line === undefined ? '' : ` ${formatColorLine(line, day.classNumber).spoken}.`;
  const railSide = settings.hand === 'left' ? { marginRight: margins.rail } : { marginLeft: margins.rail };
  return (
    <>
      <Touchable
        accessibilityLabel={`Demain : ${day.title}.${spokenColor}`}
        onPress={() => setOpen(true)}
        style={[
          railSide,
          styles.tomorrow,
          { paddingHorizontal: margins.margin },
          shape.isVeryNarrow && styles.stacked,
        ]}
      >
        <AppText type="ui">Demain</AppText>
        <View style={!shape.isVeryNarrow && styles.fill}>
          <AppText type="ui" language="la">
            {day.title}
          </AppText>
          {line !== undefined && (
            <ColorLineRow
              line={line}
              classNumber={day.classNumber}
              type="small"
              tone="inkSoft"
              isPartOfButton
            />
          )}
        </View>
      </Touchable>
      <TomorrowSheet day={day} visible={isOpen} onClose={() => setOpen(false)} />
    </>
  );
}

const styles = StyleSheet.create({
  title: { marginTop: SPACE[1], marginBottom: SPACE[3] },
  lines: { gap: SPACE[1] },
  // Poussées en bas de l'écran, sous le pouce ; le texte peut les faire descendre plus loin.
  actions: { marginTop: 'auto' },
  blocks: { gap: SPACE[1] },
  row: { flexDirection: 'row' },
  rowReverse: { flexDirection: 'row-reverse' },
  block: { justifyContent: 'flex-end', paddingVertical: SPACE[3] },
  tomorrow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'flex-start',
    columnGap: SPACE[3],
    minHeight: TARGET.large,
    paddingVertical: SPACE[3],
  },
  stacked: { flexDirection: 'column' },
  fill: { flex: 1 },
  noTomorrow: { height: SPACE[3] },
});
