import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import {
  hasOwnWeekday,
  listReminderDays,
  restartReminder,
  RHYTHMS,
  writeReminderDay,
  type ConfessionReminder,
} from '../../companion/confession-reminder';
import { changeDiary, useDiary } from '../../companion/use-diary';
import { useToday } from '../../liturgy/use-today';
import { writeWallTime } from '../../reminders/reminder-words';
import { readWallMoment, toInstant } from '../../reminders/wall-time';
import { SPACE } from '../../theme/tokens';
import { PAGE_MARGIN, PageHeader, PageText, ScrollPage, SectionTitle } from '../../ui/page';
import { Chips, PillButton } from '../../ui/pills';
import { Segments } from '../../ui/segments';
import { useChurchDirectory, useChurchPlace, useMinute } from '../churches/use-churches';
import { ReminderPreview, WordingChoice } from '../reminders/lock-screen';
import { Refusal, sayNotKept } from '../reminders/refusal';
import { TimeField } from '../reminders/time-field';
import { usePermission } from '../reminders/use-permission';
import { writeReminder } from './reminder-words';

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

const keep = (edit: (reminder: ConfessionReminder) => ConfessionReminder): boolean =>
  changeDiary((diary) => ({ ...diary, reminder: edit(diary.reminder) }));
const change = (edit: (reminder: ConfessionReminder) => ConfessionReminder): void => sayNotKept(keep(edit));

/** « Rappel de confession » : un rythme, un jour, une heure, et ce que le prochain dira. */
export function ReminderScreen() {
  const today = useToday();
  const { reminder } = useDiary();
  const { isAllowed, ask } = usePermission(reminder.isOn);
  const turnOn = async () => {
    await ask();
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
      <TimeField value={reminder.time} onChange={(time) => keep((current) => ({ ...current, time }))} />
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
      <WordingChoice
        value={wording}
        onChange={(next) => change((current) => ({ ...current, wording: next }))}
      />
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
      <ReminderPreview
        moment={`${writeReminderDay(date)}, ${writeWallTime(reminder.time)}`}
        title={title}
        body={body}
      />
    </>
  );
}

const styles = StyleSheet.create({
  states: { marginHorizontal: PAGE_MARGIN, marginTop: SPACE[2] },
  words: { paddingTop: SPACE[5] },
  button: { alignSelf: 'flex-start', marginHorizontal: SPACE[5], marginTop: SPACE[3] },
});
