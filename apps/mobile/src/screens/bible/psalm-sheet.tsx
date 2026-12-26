import { useRef } from 'react';
import { StyleSheet, View, type ScrollViewInstance } from 'react-native';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE, TARGET } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { BottomSheet } from '../../ui/bottom-sheet';
import { Touchable } from '../../ui/touchable';
import { namePsalm, PSALM_COUNT } from './psalter';

const PSALMS = Array.from({ length: PSALM_COUNT }, (_, index) => index + 1);
/** Six numéros par rangée ; moins si le texte est grand. */
const COLUMNS = { normal: 6, narrow: 4 } as const;
/** Rangées montrées au-dessus du psaume ouvert. */
const ROWS_ABOVE = 2;

type PsalmSheetProps = {
  readonly visible: boolean;
  readonly psalm: number;
  readonly onChoose: (psalm: number) => void;
  readonly onClose: () => void;
};

/** Feuille des livres : le psautier et ses 150 numéros, ouverte au psaume en cours. */
export function PsalmSheet({ visible, psalm, onChoose, onClose }: PsalmSheetProps) {
  const { colors, shape } = useAppTheme();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const columns = shape.isNarrow ? COLUMNS.narrow : COLUMNS.normal;
  const showPsalm = (gridHeight: number) => {
    const rowHeight = gridHeight / Math.ceil(PSALM_COUNT / columns);
    const row = Math.floor((psalm - 1) / columns) - ROWS_ABOVE;
    if (row > 0) scrollRef.current?.scrollTo({ y: row * rowHeight, animated: false });
  };
  return (
    <BottomSheet visible={visible} title="Psautier" variant="tall" onClose={onClose} scrollRef={scrollRef}>
      <View
        style={[styles.grid, { backgroundColor: colors.block }]}
        onLayout={({ nativeEvent }) => showPsalm(nativeEvent.layout.height)}
      >
        {PSALMS.map((number) => {
          const isOpen = number === psalm;
          return (
            <View key={number} style={[styles.cell, { width: `${100 / columns}%` }]}>
              <Touchable
                accessibilityLabel={namePsalm(number)}
                accessibilityState={{ selected: isOpen }}
                onPress={() => onChoose(number)}
                style={[styles.number, { backgroundColor: isOpen ? colors.ink : colors.background }]}
              >
                <AppText
                  type="label"
                  family={FONT.touch}
                  style={[styles.digits, isOpen && { color: colors.background }]}
                >
                  {String(number)}
                </AppText>
              </Touchable>
            </View>
          );
        })}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', padding: SPACE[2], borderRadius: RADIUS.card },
  cell: { padding: SPACE[1] },
  number: { minWidth: TARGET.minimum, borderRadius: RADIUS.medium },
  digits: { textAlign: 'center' },
});
