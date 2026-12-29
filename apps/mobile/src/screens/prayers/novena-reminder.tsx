import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { findLastDay, type Novena } from '../../devotions/novena';
import { willRing } from '../../reminders/prayer-reminders';
import { writeWallTime } from '../../reminders/reminder-words';
import type { WallTime } from '../../reminders/reminders';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE } from '../../theme/tokens';
import { useMinute } from '../churches/use-churches';
import { Refusal, sayNotKept } from '../reminders/refusal';
import { REMINDER_TEXTS } from '../reminders/reminder-list';
import { TimeSheet } from '../reminders/time-field';
import { TimeRow } from '../reminders/time-row';
import { usePermission } from '../reminders/use-permission';
import { describeNovenaReminder, NOVENA_TEXTS } from './novena-words';

/** Point de départ de la feuille, que la personne change ensuite. */
const FIRST_TIME: WallTime = { hour: 20, minute: 0 };

type NovenaReminderProps = {
  readonly novena: Novena;
  readonly today: string;
  readonly onChange: (novena: Novena) => boolean;
};

/** L'heure de la neuvaine : un rappel par jour, jusqu'au neuvième, puis plus aucun. */
export function NovenaReminder({ novena, today, onChange }: NovenaReminderProps) {
  const { colors } = useAppTheme();
  const { reminder, firstDay } = novena;
  const isOn = reminder !== null;
  const now = useMinute();
  const isComing = willRing(novena, now);
  const { isAllowed, ask } = usePermission(isComing);
  const [isOpen, setOpen] = useState(false);
  const [draft, setDraft] = useState(FIRST_TIME);
  const keep = (time: WallTime | null): boolean => onChange({ ...novena, reminder: time });
  /** L'autorisation se demande quand un rappel va sonner, pas pour une heure déjà passée le neuvième jour. */
  const needsAsking = (time: WallTime): boolean => !isComing && willRing({ ...novena, reminder: time }, now);
  const turnOn = async (time: WallTime) => {
    if (needsAsking(time)) await ask();
    sayNotKept(keep(time));
  };
  const setTime = (time: WallTime): boolean => {
    if (!needsAsking(time)) return keep(time);
    void turnOn(time);
    return true;
  };
  const open = () => {
    setDraft(FIRST_TIME);
    setOpen(true);
  };
  const words = isComing ? describeNovenaReminder(findLastDay(firstDay), today) : NOVENA_TEXTS.reminderOver;
  return (
    <View style={styles.around}>
      <View style={[styles.card, { backgroundColor: colors.block }]}>
        <TimeRow
          title={isOn ? writeWallTime(reminder) : NOVENA_TEXTS.reminder}
          text={isOn ? words : REMINDER_TEXTS.chooseTime}
          isOn={isOn}
          switchLabel={NOVENA_TEXTS.reminder}
          onOpen={open}
          onToggle={(isLit) => (isLit ? void turnOn(FIRST_TIME).then(open) : sayNotKept(keep(null)))}
        />
      </View>
      <Refusal isRefused={isComing && !isAllowed} />
      {isOn ? (
        <TimeSheet
          visible={isOpen}
          title={REMINDER_TEXTS.time}
          value={reminder}
          onChange={setTime}
          onClose={() => setOpen(false)}
        />
      ) : (
        // Éteint : l'ouvrir pour voir ne garde rien, et ne demande rien au téléphone.
        <TimeSheet
          visible={isOpen}
          title={REMINDER_TEXTS.time}
          value={draft}
          onChange={(time) => {
            setDraft(time);
            return true;
          }}
          onClose={() => setOpen(false)}
          done={{
            label: REMINDER_TEXTS.addAnswer,
            onPress: () => {
              setOpen(false);
              void turnOn(draft);
            },
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  around: { marginBottom: SPACE[5] },
  card: { paddingHorizontal: SPACE[4], borderRadius: RADIUS.card },
});
