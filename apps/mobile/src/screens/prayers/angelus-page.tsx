import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { LanguageChips } from '../../companion/language-chips';
import { TwoTongues } from '../../companion/prayer-words';
import { findPrayer, hasTwoTongues, type CompanionPrayer } from '../../companion/texts';
import { useDevotions } from '../../companion/use-texts';
import { ANGELUS_ID, chooseAngelus, REGINA_CAELI_ID, type AngelusChoice } from '../../devotions/angelus';
import { getPrayer } from '../../devotions/prayer-catalogue';
import { useToday } from '../../liturgy/use-today';
import { ANGELUS_FAVOURITE } from '../../personal/personal';
import { SPACE } from '../../theme/tokens';
import { PAGE_MARGIN, PageText } from '../../ui/page';
import { RoundButton } from '../../ui/pills';
import { Segments } from '../../ui/segments';
import { REMINDER_TEXTS } from '../reminders/reminder-list';
import { PrayerBody } from './prayer-body';
import { PrayerFrame } from './prayer-frame';

const REGINA_CAELI = getPrayer(REGINA_CAELI_ID);
const CHOICES = [
  { value: ANGELUS_ID, label: 'Angélus' },
  { value: REGINA_CAELI_ID, label: REGINA_CAELI.title },
] as const;

/**
 * Angélus et *Regina cæli* : celui du jour, l'autre à une touche, toute l'année. Seule la bibliothèque a le texte de
 * l'Angélus : sans lui, la page est celle du *Regina cæli*, et le choix se masque, comme la cloche de ses rappels.
 * @param first Prière demandée ; sans elle, celle du jour.
 */
export function AngelusPage({ first }: { readonly first?: AngelusChoice }) {
  const router = useRouter();
  const angelus = findPrayer(useDevotions(), ANGELUS_ID);
  const today = useToday();
  const [asked, setAsked] = useState(first);
  const choice = asked ?? chooseAngelus(today);
  const shown = choice === ANGELUS_ID ? angelus : null;
  return (
    <PrayerFrame
      title={shown?.title ?? REGINA_CAELI.title}
      picture={{ gravure: 'cloche', section: 'gold' }}
      prayers={shown === null ? [REGINA_CAELI] : []}
      favourite={ANGELUS_FAVOURITE}
      action={
        angelus !== null && (
          <RoundButton icon="bell" label={REMINDER_TEXTS.title} onPress={() => router.navigate('/rappels')} />
        )
      }
      choice={
        angelus !== null && (
          <>
            <View style={styles.choice}>
              <Segments<AngelusChoice> label="Prière" value={choice} choices={CHOICES} onChange={setAsked} />
            </View>
            {shown !== null && <AngelusHead prayer={shown} />}
          </>
        )
      }
    >
      {shown === null ? (
        <PrayerBody prayers={[REGINA_CAELI]} hasTitles={false} />
      ) : (
        <TwoTongues latin={shown.latin} french={shown.french} />
      )}
    </PrayerFrame>
  );
}

/** Au-dessus du texte de la bibliothèque : sa langue, s'il y en a deux, et sa note. */
function AngelusHead({ prayer }: { readonly prayer: CompanionPrayer }) {
  return (
    <>
      {hasTwoTongues(prayer) && <LanguageChips />}
      {prayer.note !== '' && <PageText isSoft>{prayer.note}</PageText>}
    </>
  );
}

const styles = StyleSheet.create({
  choice: { paddingHorizontal: PAGE_MARGIN, paddingBottom: SPACE[3] },
});
