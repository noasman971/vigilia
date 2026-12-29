import { StyleSheet, View } from 'react-native';
import type { Prayer, PrayerId } from '../../devotions/prayer-catalogue';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE, STROKE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { Touchable } from '../../ui/touchable';
import { listPrayerSections } from './prayer-list';

/** Case à cocher, en dp à 100 %. */
const BOX_SIZE = 20;

type PrayerChecklistProps = {
  readonly chosen: readonly PrayerId[];
  readonly onChange: (chosen: readonly PrayerId[]) => void;
};

/** Prières du catalogue à cocher, par groupe. L'ordre des choix est celui où elles se diront. */
export function PrayerChecklist({ chosen, onChange }: PrayerChecklistProps) {
  const toggle = (id: PrayerId) =>
    onChange(chosen.includes(id) ? chosen.filter((other) => other !== id) : [...chosen, id]);
  return listPrayerSections().map(({ group, title, prayers }) => (
    <View key={group} style={styles.group}>
      <AppText type="label" heading>
        {title}
      </AppText>
      {prayers.map((prayer) => (
        <CheckRow
          key={prayer.id}
          prayer={prayer}
          isChosen={chosen.includes(prayer.id)}
          onPress={() => toggle(prayer.id)}
        />
      ))}
    </View>
  ));
}

type CheckRowProps = {
  readonly prayer: Prayer;
  readonly isChosen: boolean;
  readonly onPress: () => void;
};

/** La ligne entière se touche. Le choix se voit à la case pleine et à la graisse, pas à la couleur. */
function CheckRow({ prayer, isChosen, onPress }: CheckRowProps) {
  const { colors, shape } = useAppTheme();
  const size = BOX_SIZE * shape.fontScale;
  const box = { width: size, height: size, borderColor: colors.ink };
  return (
    <Touchable
      accessibilityRole="checkbox"
      accessibilityLabel={prayer.title}
      accessibilityState={{ checked: isChosen }}
      onPress={onPress}
      style={styles.row}
    >
      <View style={[styles.box, box, isChosen && { backgroundColor: colors.ink }]} />
      <AppText type="ui" family={isChosen ? FONT.textSemiBold : FONT.textMedium} style={styles.label}>
        {prayer.title}
      </AppText>
    </Touchable>
  );
}

const styles = StyleSheet.create({
  group: { paddingTop: SPACE[4] },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: SPACE[3] },
  box: { borderWidth: STROKE.medium, borderRadius: RADIUS.small },
  // Toute la ligne, et non une case à la mesure du titre (`AppText`).
  label: { flexGrow: 1, flexShrink: 1 },
});
