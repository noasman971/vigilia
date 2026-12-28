import { useEffect, useState } from 'react';
import { AppState, Linking, StyleSheet, View } from 'react-native';
import { SpokenStatus } from '../../accessibility/spoken-status';
import {
  hasOwnWeekday,
  listReminderDays,
  restartReminder,
  RHYTHMS,
  writeReminderDay,
  writeWallTime,
  type ConfessionReminder,
} from '../../companion/confession-reminder';
import { changeDiary, useDiary } from '../../companion/use-diary';
import { useToday } from '../../liturgy/use-today';
import { notificationPort } from '../../reminders/notification-port';
import { readWallMoment, toInstant } from '../../reminders/wall-time';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { PAGE_MARGIN, PageHeader, PageText, ScrollPage, SectionTitle } from '../../ui/page';
import { Chips, PillButton } from '../../ui/pills';
import { Segments } from '../../ui/segments';
import { useChurchDirectory, useChurchPlace, useMinute } from '../churches/use-churches';
import { nameNearestChurch, REMINDER_TITLE } from './reminder-words';
import { TimeField } from './time-field';

const STATES = [
  { value: 'on', label: 'Activé' },
  { value: 'off', label: 'Arrêté' },
] as const;
const WEEKDAYS = [
  { value: 1, label: 'Lundi' },
  { value: 2, label: 'Mardi' },
  { value: 3, label: 'Mercredi' },
  { value: 4, label: 'Jeudi' },
  { value: 5, label: 'Vendredi' },
  { value: 6, label: 'Samedi' },
  { value: 0, label: 'Dimanche' },
] as const;

const change = (edit: (reminder: ConfessionReminder) => ConfessionReminder) =>
  changeDiary((diary) => ({ ...diary, reminder: edit(diary.reminder) }));

/** Vrai tant que le téléphone laisse l'app rappeler ; relu au retour des réglages du téléphone. */
function useIsAllowed(isOn: boolean) {
  const [isAllowed, setAllowed] = useState(true);
  useEffect(() => {
    if (!isOn) return;
    const read = () => {
      notificationPort
        .isAllowed()
        .then(setAllowed)
        .catch((error: unknown) => console.warn('Autorisation illisible.', error));
    };
    read();
    const subscription = AppState.addEventListener('change', (state) => state === 'active' && read());
    return () => subscription.remove();
  }, [isOn]);
  return { isAllowed, setAllowed };
}

/** « Rappel de confession » : un rythme, un jour, une heure, et ce que le prochain dira. */
export function ReminderScreen() {
  const today = useToday();
  const { reminder } = useDiary();
  const { isAllowed, setAllowed } = useIsAllowed(reminder.isOn);
  const turnOn = async () => {
    // L'autorisation se demande ici, et jamais au lancement.
    try {
      setAllowed(await notificationPort.askPermission());
    } catch (error) {
      console.warn('Autorisation non demandée.', error);
      setAllowed(false);
    }
    change((current) => restartReminder(current, { isOn: true }, today));
  };
  const turnOff = () => change((current) => ({ ...current, isOn: false }));
  return (
    <ScrollPage bottom="alone" header={<PageHeader title="Rappel de confession" />}>
      <View style={styles.states}>
        <Segments
          label="Rappel de confession"
          value={reminder.isOn ? 'on' : 'off'}
          choices={STATES}
          onChange={(state) => {
            if (state === 'off') turnOff();
            else if (!reminder.isOn) void turnOn();
          }}
        />
      </View>
      {reminder.isOn ? (
        <>
          <Refusal isRefused={!isAllowed} />
          <Choices reminder={reminder} today={today} />
          <NextReminder reminder={reminder} />
        </>
      ) : (
        <View style={styles.words}>
          <PageText>
            Un rappel discret, au rythme que vous choisissez, avec l’église qui confesse le plus près de vous.
          </PageText>
        </View>
      )}
    </ScrollPage>
  );
}

const REFUSAL = 'Votre téléphone n’autorise pas les rappels de l’app.';

function Refusal({ isRefused }: { readonly isRefused: boolean }) {
  return (
    <>
      <SpokenStatus sentence={isRefused ? REFUSAL : null} isNews style={isRefused && styles.words}>
        {isRefused && <PageText>{REFUSAL}</PageText>}
      </SpokenStatus>
      {isRefused && (
        <PillButton
          label="Ouvrir les réglages du téléphone"
          onPress={() => void Linking.openSettings()}
          style={styles.button}
        />
      )}
    </>
  );
}

type ChoicesProps = { readonly reminder: ConfessionReminder; readonly today: string };

function Choices({ reminder, today }: ChoicesProps) {
  return (
    <>
      <SectionTitle>À quel rythme</SectionTitle>
      <Chips
        label="Rythme"
        choices={RHYTHMS}
        value={reminder.rhythm}
        onChange={(rhythm) => change((current) => restartReminder(current, { rhythm }, today))}
      />
      {!hasOwnWeekday(reminder) && (
        <>
          <SectionTitle>Quel jour</SectionTitle>
          <Chips
            label="Jour"
            choices={WEEKDAYS}
            value={reminder.weekday}
            onChange={(weekday) => change((current) => restartReminder(current, { weekday }, today))}
          />
        </>
      )}
      <SectionTitle>À quelle heure</SectionTitle>
      <TimeField value={reminder.time} onChange={(time) => change((current) => ({ ...current, time }))} />
    </>
  );
}

/** Le rappel tel que le téléphone le montrera. */
function NextReminder({ reminder }: { readonly reminder: ConfessionReminder }) {
  const { colors } = useAppTheme();
  const { onlyTraditional } = useDiary();
  const directory = useChurchDirectory();
  const place = useChurchPlace();
  const [date] = listReminderDays(reminder, readWallMoment(useMinute()), 1);
  if (date === undefined) return null;
  const church = nameNearestChurch({ directory, place, onlyTraditional }, toInstant(date, reminder.time));
  return (
    <>
      <SectionTitle>Le prochain rappel</SectionTitle>
      <View style={[styles.card, { backgroundColor: colors.block }]}>
        <AppText type="small" family={FONT.text} tone="inkSoft">
          {`Vigilia, ${writeReminderDay(date)}, ${writeWallTime(reminder.time)}`}
        </AppText>
        <AppText type="label">{REMINDER_TITLE}</AppText>
        {church !== '' && (
          <AppText type="ui" family={FONT.text}>
            {church}
          </AppText>
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  states: { marginHorizontal: PAGE_MARGIN, marginTop: SPACE[2] },
  words: { paddingTop: SPACE[5] },
  button: { alignSelf: 'flex-start', marginHorizontal: SPACE[5], marginTop: SPACE[3] },
  card: {
    gap: 2,
    marginHorizontal: PAGE_MARGIN,
    paddingHorizontal: SPACE[5],
    paddingVertical: SPACE[4],
    borderRadius: RADIUS.card,
  },
});
