import { useRouter } from 'expo-router';
import { useToday } from '../../liturgy/use-today';
import { BLOCKED_REMINDER } from '../../reminders/reminder-words';
import { Row } from '../../ui/rows';
import { useNovenas } from '../prayers/use-novenas';
import { describeLink, REMINDER_TEXTS } from './reminder-list';
import { useNextReminder } from './use-next-reminder';
import { usePermission } from './use-permission';

/** « Rappels de prière », et quand sonne le prochain : la ligne de « Moi » et des réglages. */
export function RemindersLink() {
  const router = useRouter();
  const today = useToday();
  const next = useNextReminder(useNovenas().novenas);
  const { isAllowed } = usePermission(next !== null);
  return (
    <Row
      title={REMINDER_TEXTS.title}
      text={next !== null && !isAllowed ? BLOCKED_REMINDER : describeLink(next, today)}
      onPress={() => router.navigate('/rappels')}
    />
  );
}
