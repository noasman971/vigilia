import { useRouter } from 'expo-router';
import { Linking, StyleSheet, View } from 'react-native';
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
import { say } from '../../ui/brief-notice';
import { PAGE_MARGIN, PageHeader, PageText, ScrollPage, SectionTitle } from '../../ui/page';
import { Chips, PillButton } from '../../ui/pills';
import { Segments } from '../../ui/segments';
import { useChurchDirectory, useChurchPlace, useMinute } from '../churches/use-churches';
import { writeReminder } from './reminder-words';
import { TimeField } from './time-field';
import { useIsAllowed } from './use-is-allowed';

const NOTICE_MS = 6000;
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

const WORDINGS = [
  { value: 'discreet', label: 'Discret' },
  { value: 'named', label: 'Précis' },
] as const;
const NOT_KEPT = 'Votre téléphone n’a pas pu garder ce choix. Refaites-le plus tard.';

/** Un refus se dit : le rappel reviendrait à l'ancien choix au lancement suivant. */
function change(edit: (reminder: ConfessionReminder) => ConfessionReminder): void {
  if (!changeDiary((diary) => ({ ...diary, reminder: edit(diary.reminder) }))) say(NOT_KEPT, NOTICE_MS);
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
          <Wording reminder={reminder} />
          <NextReminder reminder={reminder} />
        </>
      ) : (
        <View style={styles.words}>
          <PageText>Un rappel discret, au rythme que vous choisissez.</PageText>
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

/** Ce que les autres peuvent lire. Un rappel précis nomme une église : il lui faut un lieu, que la personne choisit. */
function Wording({ reminder: { wording } }: { readonly reminder: ConfessionReminder }) {
  const router = useRouter();
  const hasChurches = useChurchDirectory() !== null;
  const hasPlace = useChurchPlace() !== null;
  return (
    <>
      <SectionTitle>Sur l’écran verrouillé</SectionTitle>
      <View style={styles.states}>
        <Segments
          label="Sur l’écran verrouillé"
          value={wording}
          choices={WORDINGS}
          onChange={(next) => change((current) => ({ ...current, wording: next }))}
        />
      </View>
      {wording === 'named' && hasChurches && !hasPlace && (
        <PillButton
          label="Choisir un lieu pour nommer l’église"
          onPress={() => router.navigate('/eglises')}
          style={styles.button}
        />
      )}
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
  const moment = toInstant(date, reminder.time);
  const { title, body } = writeReminder(reminder, { directory, place, onlyTraditional }, moment);
  return (
    <>
      <SectionTitle>Le prochain rappel</SectionTitle>
      <View style={[styles.card, { backgroundColor: colors.block }]}>
        <AppText type="small" family={FONT.text} tone="inkSoft">
          {`Vigilia, ${writeReminderDay(date)}, ${writeWallTime(reminder.time)}`}
        </AppText>
        <AppText type="label">{title}</AppText>
        {body !== '' && (
          <AppText type="ui" family={FONT.text}>
            {body}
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
