/** Heure d'un rappel : les heures, et les minutes de cinq en cinq. */
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { SpokenStatus } from '../../accessibility/spoken-status';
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
import { NOT_KEPT } from './refusal';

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

type SavedTimeProps = {
  readonly value: WallTime;
  /** @returns Faux si le téléphone n'a pas gardé cette heure. */
  readonly onChange: (time: WallTime) => boolean;
};

type TimeSheetProps = SavedTimeProps & {
  readonly visible: boolean;
  readonly title: string;
  readonly onClose: () => void;
  /** Bouton du bas, et ce qu'il fait ; sans eux, « Terminé » ferme la feuille. */
  readonly done?: { readonly label: string; readonly onPress: () => void };
  /** Sous l'heure, avant le bouton du bas. */
  readonly children?: ReactNode;
};

/** Feuille d'une heure, qui change à chaque touche. Une heure non gardée se dit ici : la page est sous la feuille. */
export function TimeSheet(props: TimeSheetProps) {
  const { visible, title, value, onChange, onClose, done, children } = props;
  const [isKept, setKept] = useState(true);
  const close = () => {
    setKept(true);
    onClose();
  };
  return (
    <BottomSheet visible={visible} title={title} variant="half" onClose={close}>
      <View style={styles.steps}>
        <TimeSteps value={value} onChange={(time) => setKept(onChange(time))} />
        <SpokenStatus sentence={isKept ? null : NOT_KEPT} isNews>
          {!isKept && <AppText type="ui">{NOT_KEPT}</AppText>}
        </SpokenStatus>
        {children}
        <PillButton isMain label={done?.label ?? 'Terminé'} onPress={done?.onPress ?? close} />
      </View>
    </BottomSheet>
  );
}

type TimeFieldProps = SavedTimeProps & {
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
