import { StyleSheet, View } from 'react-native';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE } from '../../theme/tokens';
import { FONT, type TypeName } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import type { RosaryLayout } from './rosary-layout';
import type { RosaryStepWords } from './rosary-words';

type StepTitleProps = {
  readonly lines: RosaryStepWords['title'];
  readonly arrangement: RosaryLayout['arrangement'];
};

/** « Mystères joyeux », « Troisième dizaine » : l'un sous l'autre, ou sur une ligne quand l'écran est couché. */
export function StepTitle({ lines, arrangement }: StepTitleProps) {
  const { shape } = useAppTheme();
  const type: TypeName = arrangement === 'largeText' ? 'ui' : shape.isTablet ? 'block' : 'lead';
  const isOneLine = arrangement === 'landscape';
  const shown = isOneLine ? [lines.join(' · ')] : lines;
  return (
    <View style={isOneLine && styles.fill}>
      {shown.map((line) => (
        <AppText
          key={line}
          type={type}
          family={FONT.titleSemiBold}
          style={isOneLine ? undefined : styles.centered}
        >
          {line}
        </AppText>
      ))}
    </View>
  );
}

type StepCountProps = {
  readonly words: Pick<RosaryStepWords, 'prayer' | 'count'>;
  /** Taille du rang. */
  readonly size: number;
  /**
   * À côté de la prière ; ou à sa place quand son texte est masqué : en colonne, et sur une ligne quand l'écran est
   * couché, où une colonne ne tiendrait pas.
   */
  readonly place: 'besidePrayer' | 'aloneInColumn' | 'aloneInRow';
};

/** « Ave 4 sur 10 », ou le nom de la prière. Le rang est grand : il se lit de loin, téléphone posé. */
export function StepCount({ words: { prayer, count }, size, place }: StepCountProps) {
  if (prayer === null) return null;
  const nameType: TypeName = place === 'besidePrayer' ? 'lead' : 'part';
  return (
    <View style={[styles.count, place !== 'besidePrayer' && styles[place]]}>
      <AppText type={nameType} family={FONT.titleMedium} language="la">
        {prayer}
      </AppText>
      {count !== null && (
        <>
          <AppText type="count" numerals="lining" style={{ fontSize: size, lineHeight: size }}>
            {String(count.rank)}
          </AppText>
          <AppText type={nameType} family={FONT.titleMedium} numerals="oldstyle">
            {`sur ${count.of}`}
          </AppText>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  centered: { textAlign: 'center' },
  count: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'baseline',
    columnGap: SPACE[2],
  },
  aloneInColumn: { flexDirection: 'column', flexWrap: 'nowrap', alignItems: 'center', rowGap: SPACE[4] },
  aloneInRow: { columnGap: SPACE[4] },
});
