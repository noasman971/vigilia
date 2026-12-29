import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { writeWallTime } from '../../companion/confession-reminder';
import type { WallTime } from '../../reminders/reminders';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE, STROKE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { BottomSheet } from '../../ui/bottom-sheet';
import { PillButton } from '../../ui/pills';
import { Stepper } from '../../ui/stepper';
import { Touchable } from '../../ui/touchable';

const MINUTE_STEP = 5;
const HOURS = Array.from({ length: 24 }, (_, hour) => hour);
const MINUTES = Array.from({ length: 60 / MINUTE_STEP }, (_, rank) => rank * MINUTE_STEP);

type TimeFieldProps = { readonly value: WallTime; readonly onChange: (time: WallTime) => void };

/** Heure, qui se change dans une feuille : les heures, et les minutes de cinq en cinq. */
export function TimeField({ value, onChange }: TimeFieldProps) {
  const { colors } = useAppTheme();
  const [isOpen, setOpen] = useState(false);
  return (
    <>
      <Touchable
        accessibilityLabel={`À quelle heure : ${writeWallTime(value)}`}
        onPress={() => setOpen(true)}
        style={[styles.field, { backgroundColor: colors.block, borderColor: colors.hairline }]}
      >
        <AppText type="ui" family={FONT.text}>
          {writeWallTime(value)}
        </AppText>
      </Touchable>
      <BottomSheet visible={isOpen} title="À quelle heure" variant="half" onClose={() => setOpen(false)}>
        <View style={styles.steps}>
          <Stepper
            label="Heure"
            value={value.hour}
            choices={HOURS}
            onChange={(hour) => onChange({ ...value, hour })}
            formatValue={(hour) => `${hour} h`}
            lessLabel="Une heure plus tôt"
            moreLabel="Une heure plus tard"
          />
          <Stepper
            label="Minutes"
            value={value.minute}
            choices={MINUTES}
            onChange={(minute) => onChange({ ...value, minute })}
            formatValue={(minute) => `${String(minute).padStart(2, '0')} min`}
            lessLabel="Cinq minutes plus tôt"
            moreLabel="Cinq minutes plus tard"
          />
          <PillButton isMain label="Terminé" onPress={() => setOpen(false)} />
        </View>
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  field: {
    alignItems: 'flex-start',
    justifyContent: 'center',
    marginHorizontal: SPACE[4],
    paddingHorizontal: SPACE[4],
    minHeight: 54,
    borderWidth: STROKE.hair,
    borderRadius: RADIUS.large,
  },
  steps: { gap: SPACE[3], paddingBottom: SPACE[4] },
});
