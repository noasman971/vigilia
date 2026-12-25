import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { chooseAngelus, findAngelusPrayer, type AngelusChoice } from '../../devotions/angelus';
import { useToday } from '../../liturgy/use-today';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE, STROKE } from '../../theme/tokens';
import { AppText } from '../../ui/app-text';
import { Segments } from '../../ui/segments';
import { PrayerBody } from './prayer-body';
import { PrayerFrame } from './prayer-frame';

/** Phrases de l'écran, à valider par le propriétaire. */
const MISSING_ANGELUS_TEXT = 'Le texte de l’Angélus n’est pas encore dans l’app. Prenez votre livre.';
const CHOICE_NOTE =
  'Au temps pascal, cette page s’ouvre sur le Regina cæli ; le reste de l’année, sur l’Angélus.';

const TITLES: Readonly<Record<AngelusChoice, string>> = {
  angelus: 'Angélus',
  'regina-caeli': 'Regina cæli',
};
const CHOICES = [
  { value: 'angelus', label: TITLES.angelus },
  { value: 'regina-caeli', label: TITLES['regina-caeli'] },
] as const;

/** Angélus ou *Regina cæli* : celui du jour, l'autre à une touche. Un texte absent est dit absent. */
export function AngelusPage() {
  const date = useToday();
  const [asked, setAsked] = useState<AngelusChoice | null>(null);
  const choice = asked ?? chooseAngelus(date);
  const prayer = findAngelusPrayer(choice);
  const prayers = prayer === null ? [] : [prayer];
  return (
    <PrayerFrame title={TITLES[choice]} prayers={prayers}>
      <View style={styles.choice}>
        <Segments<AngelusChoice> label="Prière" value={choice} choices={CHOICES} onChange={setAsked} />
        <AppText type="small" tone="inkSoft">
          {CHOICE_NOTE}
        </AppText>
      </View>
      {prayer === null ? <MissingAngelus /> : <PrayerBody prayers={prayers} hasTitles={false} />}
    </PrayerFrame>
  );
}

function MissingAngelus() {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.missing, { borderColor: colors.hairline }]}>
      <AppText type="ui">{MISSING_ANGELUS_TEXT}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  choice: { gap: SPACE[2], marginBottom: SPACE[5] },
  missing: { borderTopWidth: STROKE.hair, borderBottomWidth: STROKE.hair, paddingVertical: SPACE[4] },
});
