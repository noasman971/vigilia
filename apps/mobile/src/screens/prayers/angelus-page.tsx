import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { chooseAngelus, findAngelusPrayer, type AngelusChoice } from '../../devotions/angelus';
import { useToday } from '../../liturgy/use-today';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE } from '../../theme/tokens';
import { AppText } from '../../ui/app-text';
import { PAGE_MARGIN } from '../../ui/page';
import { Segments } from '../../ui/segments';
import { PrayerBody } from './prayer-body';
import { PrayerFrame } from './prayer-frame';

/** Un texte absent est dit absent. À valider par le propriétaire. */
const MISSING_ANGELUS_TEXT = 'Le texte de l’Angélus n’est pas dans l’app. Prenez votre livre.';

const TITLES: Readonly<Record<AngelusChoice, string>> = {
  angelus: 'Angélus',
  'regina-caeli': 'Regina cæli',
};
const CHOICES = [
  { value: 'angelus', label: TITLES.angelus },
  { value: 'regina-caeli', label: TITLES['regina-caeli'] },
] as const;

/** Angélus ou *Regina cæli* : celui du jour, l'autre à une touche. */
export function AngelusPage() {
  const date = useToday();
  const [asked, setAsked] = useState<AngelusChoice | null>(null);
  const choice = asked ?? chooseAngelus(date);
  const prayer = findAngelusPrayer(choice);
  const prayers = prayer === null ? [] : [prayer];
  const segments = (
    <View style={styles.choice}>
      <Segments<AngelusChoice> label="Prière" value={choice} choices={CHOICES} onChange={setAsked} />
      {prayer === null && <MissingAngelus />}
    </View>
  );
  return (
    <PrayerFrame
      title={TITLES[choice]}
      picture={{ gravure: 'cloche', section: 'gold' }}
      prayers={prayers}
      favourite={{ kind: 'angelus', id: 'angelus' }}
      choice={segments}
    >
      {prayer !== null && <PrayerBody prayers={prayers} hasTitles={false} />}
    </PrayerFrame>
  );
}

function MissingAngelus() {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.missing, { backgroundColor: colors.block }]}>
      <AppText type="ui">{MISSING_ANGELUS_TEXT}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  choice: { gap: SPACE[4], paddingHorizontal: PAGE_MARGIN, paddingBottom: SPACE[3] },
  missing: { padding: SPACE[4], borderRadius: RADIUS.card },
});
