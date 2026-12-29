/** Ce qu'un rappel montre sur l'écran verrouillé : discret ou précis, et la notification telle qu'elle sera. */
import { StyleSheet, View } from 'react-native';
import type { ReminderSettings } from '../../reminders/reminders';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { PAGE_MARGIN, SectionTitle } from '../../ui/page';
import { Segments } from '../../ui/segments';

const TITLE = 'Sur l’écran verrouillé';
const WORDINGS = [
  { value: 'discreet', label: 'Discret' },
  { value: 'named', label: 'Précis' },
] as const;

type WordingChoiceProps = {
  readonly value: ReminderSettings['wording'];
  readonly onChange: (wording: ReminderSettings['wording']) => void;
};

export function WordingChoice({ value, onChange }: WordingChoiceProps) {
  return (
    <>
      <SectionTitle>{TITLE}</SectionTitle>
      <View style={styles.choice}>
        <Segments label={TITLE} value={value} choices={WORDINGS} onChange={onChange} />
      </View>
    </>
  );
}

type ReminderPreviewProps = {
  /** « samedi 2 janvier, 10 h ». */
  readonly moment: string;
  readonly title: string;
  readonly body?: string;
};

/** Le rappel tel que le téléphone le montrera. */
export function ReminderPreview({ moment, title, body = '' }: ReminderPreviewProps) {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.block }]}>
      <AppText type="small" family={FONT.text} tone="inkSoft">
        {`Vigilia, ${moment}`}
      </AppText>
      <AppText type="label">{title}</AppText>
      {body !== '' && (
        <AppText type="ui" family={FONT.text}>
          {body}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  choice: { marginHorizontal: PAGE_MARGIN, marginTop: SPACE[2] },
  card: {
    gap: 2,
    marginHorizontal: PAGE_MARGIN,
    paddingHorizontal: SPACE[5],
    paddingVertical: SPACE[4],
    borderRadius: RADIUS.card,
  },
});
