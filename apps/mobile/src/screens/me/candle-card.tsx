import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Engraving } from '../../gravures/engraving';
import { useToday } from '../../liturgy/use-today';
import { usePersonal } from '../../personal/use-personal';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE } from '../../theme/tokens';
import { useSectionGround } from '../../theme/use-ground';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { BottomSheet } from '../../ui/bottom-sheet';
import { Touchable } from '../../ui/touchable';
import { Candle } from './candle';
import { countDaysInARow, DAY_LETTERS, listWeekOf, nameMonthOf } from './candle-days';
import { CandleMonth } from './candle-month';

/** « Votre cierge » : les jours de suite, et les sept cierges de la semaine. La carte ouvre le mois. */
export function CandleCard() {
  const { colors, shape } = useAppTheme();
  const { ground, onGround } = useSectionGround('black');
  const { prayedDays } = usePersonal();
  const today = useToday();
  const [isMonthOpen, setMonthOpen] = useState(false);
  const litDays = new Set(prayedDays);
  const count = countDaysInARow(litDays, today);
  const title = count === 0 ? 'Cette semaine' : `${count} ${count === 1 ? 'jour' : 'jours'} de suite`;
  const state = litDays.has(today) ? 'Votre cierge est allumé' : 'Une prière allume le cierge du jour';
  return (
    <>
      <Touchable
        accessibilityLabel={`${title}. ${state}.`}
        accessibilityHint="Ouvre les jours du mois."
        onPress={() => setMonthOpen(true)}
        style={[styles.card, { backgroundColor: ground }]}
      >
        {!shape.isNarrow && (
          <Engraving
            name="cierge"
            ink={ground}
            style={[styles.picture, { backgroundColor: colors.whiteGlow }]}
          />
        )}
        <View style={styles.words}>
          <AppText type="block" style={{ color: onGround }}>
            {title}
          </AppText>
          <AppText type="small" family={FONT.text} style={{ color: colors.onRimSoft }}>
            {state}
          </AppText>
          <View style={styles.week}>
            {listWeekOf(today).map((day, rank) => (
              <View key={day} style={styles.day}>
                <Candle isLit={litDays.has(day)} />
                <AppText
                  type="tab"
                  family={day === today ? FONT.touchStrong : FONT.touch}
                  style={{ color: day === today ? onGround : colors.onRimSoft }}
                >
                  {DAY_LETTERS[rank]}
                </AppText>
              </View>
            ))}
          </View>
        </View>
      </Touchable>
      <BottomSheet
        visible={isMonthOpen}
        title={nameMonthOf(today)}
        variant="tall"
        onClose={() => setMonthOpen(false)}
      >
        <CandleMonth today={today} litDays={litDays} />
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'stretch',
    justifyContent: 'flex-start',
    marginTop: SPACE[1],
    marginHorizontal: SPACE[4],
    borderRadius: 22,
    overflow: 'hidden',
  },
  picture: { width: '36%', minHeight: 178 },
  words: {
    flex: 1,
    justifyContent: 'center',
    paddingVertical: SPACE[4],
    paddingLeft: SPACE[4],
    paddingRight: SPACE[4],
  },
  week: { flexDirection: 'row', justifyContent: 'space-between', marginTop: SPACE[4] },
  day: { alignItems: 'center', gap: SPACE[1] },
});
