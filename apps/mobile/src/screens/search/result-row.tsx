import { useRouter } from 'expo-router';
import { Fragment, memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useEngine } from '../../liturgy/engine-context';
import type { LiturgicalColor } from '@vigilia/liturgy-engine';
import type { ExcerptPiece, SearchResult } from '../../search/types';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE, STROKE, TARGET } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText, TextSpan } from '../../ui/app-text';
import { ColorDot } from '../../ui/color-dot';
import { formatColorName } from '../../ui/liturgical-words';
import { PAGE_MARGIN } from '../../ui/page';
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

/** Colonne du quantième, en dp à 100 %. */
const DAY_COLUMN_WIDTH = 44;

type ResultRowProps = {
  readonly result: SearchResult;
  readonly today: string;
  /** Première et dernière ligne : elles ferment la carte. */
  readonly isFirst: boolean;
  readonly isLast: boolean;
};

/** Un résultat, ligne d'une carte. Il ouvre la messe où ce texte se dit. */
export const ResultRow = memo(function ResultRow({ result, today, isFirst, isLast }: ResultRowProps) {
  const router = useRouter();
  const { colors, shape } = useAppTheme();
  const { occurrence } = result;
  const color = findOccurrenceColor(useEngine(), occurrence);
  const view = describeResult(result);
  const link = describeMassLink(result);
  const colorName = color === null ? null : formatColorName(color);
  const spokenDetails = [view.part?.text, colorName, view.roleWord].filter((word) => word != null);
  const label = describeSpokenResult(result, spokenDetails);
  const row = [styles.row, shape.isVeryNarrow && styles.stacked];
  const content = (
    <>
      {occurrence !== null && <Day day={describeResultDay(occurrence.date, today)} color={color} />}
      <View style={!shape.isVeryNarrow && styles.text}>
        <ResultText view={view} colorName={colorName} />
      </View>
    </>
  );
  return (
    <View
      style={[styles.card, { backgroundColor: colors.block }, isFirst && styles.first, isLast && styles.last]}
    >
      {!isFirst && <View style={[styles.line, { backgroundColor: colors.hairline }]} />}
      {link === null ? (
        <View accessible accessibilityLabel={label} style={row}>
          {content}
        </View>
      ) : (
        <Touchable
          accessibilityLabel={label}
          accessibilityHint={
            result.kind === 'ordinary'
              ? 'Ouvre la messe de ce jour, à cette prière'
              : 'Ouvre la messe de ce jour'
          }
          // Revient aux onglets : les empiler une seconde fois garderait deux pages de lecture, et des retours en trop.
          onPress={() => router.dismissTo({ pathname: '/messe', params: link })}
          style={row}
        >
          {content}
        </Touchable>
      )}
    </View>
  );
});

type DayProps = { readonly day: ResultDay; readonly color: LiturgicalColor | null };

/** Quantième, mois et pastille ; au-dessus du texte si la place manque. */
function Day({ day, color }: DayProps) {
  const { shape } = useAppTheme();
  const column = { width: DAY_COLUMN_WIDTH * shape.fontScale };
  return (
    <View style={shape.isVeryNarrow ? styles.dayInLine : [styles.day, column]}>
      <AppText type="lead" family={FONT.touchStrong}>
        {day.dayNumber}
      </AppText>
      <AppText type="small" family={FONT.text} tone="inkSoft">
        {day.month}
      </AppText>
      {day.year !== null && (
        <AppText type="small" family={FONT.text} tone="inkSoft" numerals="oldstyle">
          {day.year}
        </AppText>
      )}
      {color !== null && <ColorDot color={color} />}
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
        <AppText type="small" family={FONT.text} tone="inkSoft" language={part.language}>
          {[part.text, ...details].join(' · ')}
        </AppText>
      )}
      {part === null && details.length > 0 && (
        <AppText type="small" family={FONT.text} tone="inkSoft">
          {details.join(' · ')}
        </AppText>
      )}
      {excerpt !== null && <Pieces pieces={excerpt} />}
      {closedReason !== null && (
        <AppText type="small" family={FONT.text} tone="inkSoft">
          {closedReason}
        </AppText>
      )}
    </>
  );
}

/** Latin de la base. Un mot trouvé est plus gras : jamais la seule couleur. */
function Pieces({ pieces }: { readonly pieces: readonly ExcerptPiece[] }) {
  return (
    <AppText type="ui" family={FONT.text} language="la">
      {pieces.map(({ text, isMatch }, index) => (
        <Fragment key={index}>
          {isMatch ? <TextSpan family={FONT.textSemiBold}>{text}</TextSpan> : text}
        </Fragment>
      ))}
    </AppText>
  );
}

const styles = StyleSheet.create({
  card: { marginHorizontal: PAGE_MARGIN, paddingHorizontal: SPACE[4] },
  first: { borderTopLeftRadius: RADIUS.card, borderTopRightRadius: RADIUS.card },
  last: { borderBottomLeftRadius: RADIUS.card, borderBottomRightRadius: RADIUS.card },
  line: { height: STROKE.hair },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'flex-start',
    gap: SPACE[3],
    minHeight: TARGET.large,
    paddingVertical: SPACE[3],
  },
  stacked: { flexDirection: 'column' },
  day: { alignItems: 'center', gap: SPACE[1] },
  dayInLine: { flexDirection: 'row', alignItems: 'center', gap: SPACE[2] },
  text: { flex: 1, gap: 2 },
});
