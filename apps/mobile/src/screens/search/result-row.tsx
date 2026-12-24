import { useRouter } from 'expo-router';
import { Fragment, memo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useEngine } from '../../liturgy/engine-context';
import { useSettings } from '../../preferences/settings-context';
import type { ExcerptPiece, SearchResult } from '../../search/types';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE, TARGET } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText, TextSpan } from '../../ui/app-text';
import { ColorDot } from '../../ui/color-dot';
import { formatColorName } from '../../ui/liturgical-words';
import { Touchable } from '../../ui/touchable';
import {
  describeMassLink,
  describeResult,
  describeResultDay,
  describeSpokenResult,
  findOccurrenceColor,
  type ResultDay,
  type ResultView,
} from './search-view';

/** Mesures d'une ligne de jour, comme au calendrier (maquette C), en dp à 100 %. */
const DAY_NUMBER = { size: 30, largestScale: 1.5 } as const;
const DAY_COLUMN_WIDTH = 42;
const DOT_TOP = 7.5;
/** Pastille sur le fil : toujours la même, le fil n'a pas plus de place quand le texte grandit. */
const DOT_SIZE = 15;

type ResultRowProps = { readonly result: SearchResult; readonly today: string };

/** Un résultat, pendu au fil comme un jour du calendrier. Il ouvre la messe où ce texte se dit. */
export const ResultRow = memo(function ResultRow({ result, today }: ResultRowProps) {
  const router = useRouter();
  const { occurrence } = result;
  const color = findOccurrenceColor(useEngine(), occurrence);
  const view = describeResult(result);
  const link = describeMassLink(result);
  const colorName = color === null ? null : formatColorName(color);
  const spokenDetails = [view.part?.text, colorName, view.roleWord].filter((word) => word != null);
  const label = describeSpokenResult(result, spokenDetails);
  const content = (
    <RowLayout
      dot={color === null ? null : <ColorDot color={color} size={DOT_SIZE} />}
      day={occurrence === null ? null : <Day day={describeResultDay(occurrence.date, today)} />}
    >
      <ResultText view={view} colorName={colorName} />
    </RowLayout>
  );
  if (link === null) {
    return (
      <View accessible accessibilityLabel={label}>
        {content}
      </View>
    );
  }
  return (
    <Touchable
      accessibilityLabel={label}
      accessibilityHint={
        result.kind === 'ordinary' ? 'Ouvre la messe de ce jour, à cette prière' : 'Ouvre la messe de ce jour'
      }
      // Revient aux onglets : les empiler une seconde fois garderait deux pages de lecture, et des retours en trop.
      onPress={() => router.dismissTo({ pathname: '/messe', params: link })}
    >
      {content}
    </Touchable>
  );
});

type RowLayoutProps = {
  readonly dot: ReactNode;
  readonly day: ReactNode;
  readonly children: ReactNode;
};

/** Pastille sur le fil, jour, texte ; le jour passe au-dessus du texte si la place manque. */
function RowLayout({ dot, day, children }: RowLayoutProps) {
  const { shape, margins } = useAppTheme();
  const { settings } = useSettings();
  const isLeftHand = settings.hand === 'left';
  const nearThread = margins.rail + SPACE[3];
  const sides = isLeftHand
    ? { paddingLeft: margins.margin, paddingRight: nearThread }
    : { paddingLeft: nearThread, paddingRight: margins.margin };
  const dotReach = margins.threadX - DOT_SIZE / 2;
  const dotTop = SPACE[3] + DOT_TOP * shape.fontScale;
  return (
    <View style={[styles.row, sides, shape.isVeryNarrow && styles.stacked]}>
      <View style={[styles.dot, { top: dotTop }, isLeftHand ? { right: dotReach } : { left: dotReach }]}>
        {dot}
      </View>
      <View style={!shape.isVeryNarrow && { width: DAY_COLUMN_WIDTH * shape.fontScale }}>{day}</View>
      <View style={!shape.isVeryNarrow && styles.text}>{children}</View>
    </View>
  );
}

function Day({ day }: { readonly day: ResultDay }) {
  const { shape } = useAppTheme();
  const size = DAY_NUMBER.size * Math.min(shape.fontScale, DAY_NUMBER.largestScale);
  return (
    <View style={shape.isVeryNarrow && styles.dayInLine}>
      <AppText
        type="block"
        family={FONT.titleMedium}
        numerals="lining"
        style={{ fontSize: size, lineHeight: size }}
      >
        {day.dayNumber}
      </AppText>
      <AppText type="small" tone="inkSoft">
        {day.month}
      </AppText>
      {day.year !== null && (
        <AppText type="small" tone="inkSoft" numerals="oldstyle">
          {day.year}
        </AppText>
      )}
    </View>
  );
}

type ResultTextProps = { readonly view: ResultView; readonly colorName: string | null };

function ResultText({ view, colorName }: ResultTextProps) {
  const { title, part, roleWord, excerpt, closedReason } = view;
  const details = [colorName, roleWord].filter((word) => word !== null);
  return (
    <>
      {title.length > 0 && <Pieces pieces={title} />}
      {part !== null && (
        <AppText type="small" tone="inkSoft" language={part.language}>
          {[part.text, ...details].join(' · ')}
        </AppText>
      )}
      {part === null && details.length > 0 && (
        <AppText type="small" tone="inkSoft">
          {details.join(' · ')}
        </AppText>
      )}
      {excerpt !== null && <Pieces pieces={excerpt} />}
      {closedReason !== null && (
        <AppText type="small" tone="inkSoft">
          {closedReason}
        </AppText>
      )}
    </>
  );
}

/** Latin de la base. Un mot trouvé est plus gras : jamais la seule couleur. */
function Pieces({ pieces }: { readonly pieces: readonly ExcerptPiece[] }) {
  return (
    <AppText type="ui" language="la">
      {pieces.map(({ text, isMatch }, index) => (
        <Fragment key={index}>
          {isMatch ? <TextSpan family={FONT.textSemiBold}>{text}</TextSpan> : text}
        </Fragment>
      ))}
    </AppText>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', columnGap: SPACE[2], paddingVertical: SPACE[3], minHeight: TARGET.large },
  stacked: { flexDirection: 'column' },
  dot: { position: 'absolute' },
  dayInLine: { flexDirection: 'row', alignItems: 'baseline', gap: SPACE[2] },
  text: { flex: 1 },
});
