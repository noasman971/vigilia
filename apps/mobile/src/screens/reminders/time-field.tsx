/** Heure d'un rappel : les heures, et les minutes de cinq en cinq. */
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { writeWallTime } from '../../reminders/reminder-words';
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

/** Une sauvegarde peut porter 7 h 32 : cette minute reste au choix tant que la personne ne la change pas. */
const listMinutes = (minute: number): readonly number[] =>
  MINUTES.includes(minute) ? MINUTES : [...MINUTES, minute].sort((first, second) => first - second);

type TimeProps = { readonly value: WallTime; readonly onChange: (time: WallTime) => void };

/** Les deux réglages, l'un sous l'autre, à poser dans une page ou dans une feuille. */
export function TimeSteps({ value, onChange }: TimeProps) {
  return (
    <>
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
        choices={listMinutes(value.minute)}
        onChange={(minute) => onChange({ ...value, minute })}
        formatValue={(minute) => `${String(minute).padStart(2, '0')} min`}
        lessLabel="Cinq minutes plus tôt"
        moreLabel="Cinq minutes plus tard"
      />
    </>
  );
}

type TimeSheetProps = TimeProps & {
  readonly visible: boolean;
  readonly title: string;
  readonly onClose: () => void;
  /** Sous l'heure, avant « Terminé ». */
  readonly children?: ReactNode;
};

/** Feuille d'une heure, qui change à chaque touche. */
export function TimeSheet({ visible, title, value, onChange, onClose, children }: TimeSheetProps) {
  return (
    <BottomSheet visible={visible} title={title} variant="half" onClose={onClose}>
      <View style={styles.steps}>
        <TimeSteps value={value} onChange={onChange} />
        {children}
        <PillButton isMain label="Terminé" onPress={onClose} />
      </View>
    </BottomSheet>
  );
}

type TimeFieldProps = TimeProps & {
  /** Dit avant l'heure, et en tête de la feuille. */
  readonly label?: string;
};

/** Heure, qui se change dans sa feuille. */
export function TimeField({ label = 'À quelle heure', value, onChange }: TimeFieldProps) {
  const { colors } = useAppTheme();
  const [isOpen, setOpen] = useState(false);
  return (
    <>
      <Touchable
        accessibilityLabel={`${label} : ${writeWallTime(value)}`}
        onPress={() => setOpen(true)}
        style={[styles.field, { backgroundColor: colors.block, borderColor: colors.hairline }]}
      >
        <AppText type="ui" family={FONT.text}>
          {writeWallTime(value)}
        </AppText>
      </Touchable>
      <TimeSheet
        visible={isOpen}
        title={label}
        value={value}
        onChange={onChange}
        onClose={() => setOpen(false)}
      />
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
