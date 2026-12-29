import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SpokenStatus } from '../../accessibility/spoken-status';
import { findPrayer } from '../../companion/texts';
import { useDevotions } from '../../companion/use-texts';
import { ANGELUS_ID } from '../../devotions/angelus';
import type { Novena } from '../../devotions/novena';
import { useToday } from '../../liturgy/use-today';
import { writeWallTime } from '../../reminders/reminder-words';
import {
  addReminder,
  editReminder,
  isTwin,
  MAX_DAILY_REMINDERS,
  removeReminder,
  type Reminder,
  type ReminderSettings,
  type WallTime,
} from '../../reminders/reminders';
import { changeReminders, useReminders } from '../../reminders/use-reminders';
import { SPACE } from '../../theme/tokens';
import { AppText } from '../../ui/app-text';
import { PAGE_MARGIN, PageHeader, PageText, ScrollPage, SectionTitle } from '../../ui/page';
import { PillButton } from '../../ui/pills';
import { Row, RowGroup } from '../../ui/rows';
import { NOVENA_TEXTS } from '../prayers/novena-words';
import { useFeastTitles, useNovenas } from '../prayers/use-novenas';
import { ReminderPreview, WordingChoice } from './lock-screen';
import { Refusal, sayNotKept } from './refusal';
import {
  describeNext,
  nameReminder,
  REMINDER_TEXTS,
  sortByTime,
  suggestAngelusTime,
  writeMoment,
} from './reminder-list';
import { TimeSheet } from './time-field';
import { TimeRow } from './time-row';
import { useNextReminder } from './use-next-reminder';
import { usePermission } from './use-permission';

const change = (edit: (settings: ReminderSettings) => ReminderSettings): void =>
  sayNotKept(changeReminders(edit));

/** « Rappels de prière » : ceux de chaque jour, l'heure de chaque neuvaine, et ce que l'écran verrouillé montre. */
export function RemindersScreen() {
  const today = useToday();
  const settings = useReminders();
  const { novenas } = useNovenas();
  const next = useNextReminder(novenas);
  const { isAllowed, ask } = usePermission(next !== null);
  const isRefused = next !== null && !isAllowed;
  const { reminders, wording } = settings;
  // Un rappel de l'Angélus ne se propose pas sans son texte (ADR 0012, 4.5) ; ceux qu'on a déjà restent dans la liste.
  const hasAngelus = findPrayer(useDevotions(), ANGELUS_ID) !== null;
  const hasSome = reminders.length > 0 || novenas.some(({ reminder }) => reminder !== null);
  const none = hasAngelus ? REMINDER_TEXTS.none : REMINDER_TEXTS.onlyNovenas;
  return (
    <ScrollPage bottom="alone" header={<PageHeader title={REMINDER_TEXTS.title} />}>
      <Refusal isRefused={isRefused} />
      {next === null && <PageText isSoft>{hasSome ? REMINDER_TEXTS.noneComing : none}</PageText>}
      {next !== null && isAllowed && <PageText isSoft>{describeNext(next, today)}</PageText>}
      {(hasAngelus || reminders.length > 0) && <SectionTitle>{REMINDER_TEXTS.daily}</SectionTitle>}
      {reminders.length > 0 && <DailyReminders reminders={reminders} ask={ask} />}
      {hasAngelus && <NewReminder reminders={reminders} ask={ask} />}
      <NovenaRows novenas={novenas} />
      <WordingChoice
        value={wording}
        onChange={(chosen) => change((kept) => ({ ...kept, wording: chosen }))}
      />
      {next !== null && isAllowed && (
        <View style={styles.preview}>
          <ReminderPreview
            moment={writeMoment(next.date, next.reminder.time, today)}
            title={next.reminder.title}
          />
        </View>
      )}
      <View style={styles.note}>
        <PageText isSoft>{REMINDER_TEXTS.late}</PageText>
      </View>
    </ScrollPage>
  );
}

type DailyProps = { readonly reminders: readonly Reminder[]; readonly ask: () => Promise<void> };

/**
 * Rappels de chaque jour, et la feuille de celui qu'on touche. Une seule feuille, hors de la liste : une heure changée
 * déplace sa ligne, et la fenêtre posée dans la ligne se fermerait puis se rouvrirait.
 */
function DailyReminders({ reminders, ask }: DailyProps) {
  // Gardé après « Supprimer » : la feuille montre encore son heure pendant qu'elle descend.
  const [opened, setOpened] = useState<Pick<Reminder, 'id' | 'time'> | null>(null);
  const [isOpen, setOpen] = useState(false);
  const toggle = async (id: string, isLit: boolean) => {
    if (isLit) await ask();
    change((settings) => editReminder(settings, id, { isOn: isLit }));
  };
  const setTime = (id: string, time: WallTime): boolean => {
    const isKept = changeReminders((settings) => editReminder(settings, id, { time }));
    if (isKept) setOpened({ id, time });
    return isKept;
  };
  const remove = (id: string) => {
    setOpen(false);
    change((settings) => removeReminder(settings, id));
  };
  return (
    <>
      <RowGroup>
        {sortByTime(reminders).map(({ id, target, time, isOn }) => (
          <TimeRow
            key={id}
            title={writeWallTime(time)}
            text={nameReminder(target)}
            isOn={isOn}
            switchLabel={`Rappel de ${writeWallTime(time)}, ${nameReminder(target)}`}
            onOpen={() => {
              setOpened({ id, time });
              setOpen(true);
            }}
            onToggle={(isLit) => void toggle(id, isLit)}
          />
        ))}
      </RowGroup>
      {opened !== null && (
        <TimeSheet
          visible={isOpen}
          title={REMINDER_TEXTS.time}
          value={opened.time}
          onChange={(time) => setTime(opened.id, time)}
          onClose={() => setOpen(false)}
        >
          <PillButton label={REMINDER_TEXTS.remove} onPress={() => remove(opened.id)} style={styles.remove} />
        </TimeSheet>
      )}
    </>
  );
}

/** Un rappel de l'Angélus de plus : rien n'est gardé, ni demandé au téléphone, avant « Ajouter ». */
function NewReminder({ reminders, ask }: DailyProps) {
  const [isOpen, setOpen] = useState(false);
  const [time, setTime] = useState<WallTime>(() => suggestAngelusTime(reminders));
  if (reminders.length >= MAX_DAILY_REMINDERS) {
    return (
      <View style={styles.full}>
        <PageText>{REMINDER_TEXTS.full}</PageText>
      </View>
    );
  }
  const open = () => {
    setTime(suggestAngelusTime(reminders));
    setOpen(true);
  };
  const isTaken = reminders.some(
    (reminder) => reminder.isOn && isTwin(reminder, { target: { kind: 'angelus' }, time }),
  );
  const add = async () => {
    setOpen(false);
    await ask();
    change((settings) => addReminder(settings, { kind: 'angelus' }, time) ?? settings);
  };
  return (
    <>
      <PillButton icon="plus" label={REMINDER_TEXTS.add} onPress={open} style={styles.add} />
      <TimeSheet
        visible={isOpen}
        title={REMINDER_TEXTS.time}
        value={time}
        onChange={(chosen) => {
          setTime(chosen);
          return true;
        }}
        onClose={() => setOpen(false)}
        done={{ label: REMINDER_TEXTS.addAnswer, onPress: () => void add() }}
      >
        <SpokenStatus sentence={isOpen && isTaken ? REMINDER_TEXTS.taken : null} isNews>
          {isTaken && <AppText type="ui">{REMINDER_TEXTS.taken}</AppText>}
        </SpokenStatus>
      </TimeSheet>
    </>
  );
}

/** Neuvaines gardées, avec leur heure : elle se règle sur la page de chacune. */
function NovenaRows({ novenas }: { readonly novenas: readonly Novena[] }) {
  const router = useRouter();
  const readTitle = useFeastTitles();
  if (novenas.length === 0) return null;
  return (
    <>
      <SectionTitle>{REMINDER_TEXTS.novenas}</SectionTitle>
      <RowGroup>
        {novenas.map(({ id, feast, reminder }) => {
          const title = readTitle(feast);
          return (
            <Row
              key={id}
              title={title ?? NOVENA_TEXTS.withoutFeast}
              titleLanguage={title === null ? 'fr' : 'la'}
              text={
                reminder === null
                  ? REMINDER_TEXTS.novenaOff
                  : `${REMINDER_TEXTS.daily} à ${writeWallTime(reminder)}`
              }
              onPress={() => router.navigate({ pathname: '/neuvaine/[id]', params: { id } })}
            />
          );
        })}
      </RowGroup>
    </>
  );
}

const styles = StyleSheet.create({
  add: { alignSelf: 'flex-start', marginHorizontal: PAGE_MARGIN, marginTop: SPACE[3] },
  full: { paddingTop: SPACE[3] },
  remove: { alignSelf: 'flex-start' },
  preview: { paddingTop: SPACE[3] },
  note: { paddingTop: SPACE[5] },
});
