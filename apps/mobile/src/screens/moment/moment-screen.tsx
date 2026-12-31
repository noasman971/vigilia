import { useRouter } from 'expo-router';
import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import { LanguageChips } from '../../companion/language-chips';
import { TwoTongues } from '../../companion/prayer-words';
import { findPrayer, hasTwoTongues } from '../../companion/texts';
import { usePrayerListening } from '../../companion/use-prayer-listening';
import { useDevotions, useExamination } from '../../companion/use-texts';
import { useFavourite, useLightCandle } from '../../personal/use-personal';
import { ListenButton } from '../../listening/listen-button';
import { ListenedPage } from '../../listening/listened-page';
import { useSettings } from '../../preferences/settings-context';
import { useScreenAwake } from '../../reading/use-screen-awake';
import { SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { useSectionGround } from '../../theme/use-ground';
import { AppText } from '../../ui/app-text';
import { ButtonLine, WIDE_BUTTON } from '../../ui/button-line';
import { Fold } from '../../ui/fold';
import { PageHeader, SectionTitle } from '../../ui/page';
import { PictureFigure } from '../../ui/picture-cards';
import { Chips, PillButton, RoundButton } from '../../ui/pills';
import { RowGroup } from '../../ui/rows';

const MOMENTS = [
  { value: 'matin', label: 'Matin' },
  { value: 'soir', label: 'Soir' },
];

/** Prière du matin ou du soir. */
export function MomentScreen({ moment }: { readonly moment: string }) {
  const router = useRouter();
  const devotions = useDevotions();
  const hasExamination = useExamination() !== null;
  const { settings } = useSettings();
  const isEvening = moment === 'soir';
  const { ink } = useSectionGround(isEvening ? 'azure' : 'gold');
  useScreenAwake(settings.keepAwake, useId());
  useLightCandle();
  const { isKept, toggle } = useFavourite({
    kind: 'companion',
    id: `moment/${isEvening ? 'soir' : 'matin'}`,
  });
  const [main, more] = isEvening ? devotions.evening : devotions.morning;
  const find = (id: string) => findPrayer(devotions, id) ?? [];
  const listening = usePrayerListening(`moment/${moment}`, main.flatMap(find));
  return (
    <ListenedPage
      listening={listening}
      header={
        <PageHeader title={isEvening ? 'Prière du soir' : 'Prière du matin'}>
          <ListenButton listening={listening} />
          <RoundButton icon="heart" label="Favori" isActive={isKept} onPress={toggle} />
        </PageHeader>
      }
    >
      {settings.showEngravings && <PictureFigure gravure={isEvening ? 'soir' : 'matinee'} ink={ink} />}
      <Chips label="Moment" choices={MOMENTS} value={moment} onChange={(id) => router.setParams({ id })} />
      {[...main, ...more].flatMap(find).some(hasTwoTongues) && <LanguageChips />}
      <View style={styles.main}>
        {main.flatMap(find).map(({ id, title, latin, french }) => (
          <View key={id} style={styles.prayer}>
            <AppText type="ui" family={FONT.titleSemiBold} heading>
              {title}
            </AppText>
            <TwoTongues latin={latin} french={french} place={id} />
          </View>
        ))}
      </View>
      <SectionTitle>Pour continuer</SectionTitle>
      <RowGroup>
        {more.flatMap(find).map(({ id, title, latin, french }) => (
          <Fold key={id} title={title}>
            <View style={styles.folded}>
              <TwoTongues latin={latin} french={french} />
            </View>
          </Fold>
        ))}
      </RowGroup>
      {isEvening && hasExamination && (
        <ButtonLine>
          <PillButton
            label="Faire l’examen complet"
            onPress={() => router.navigate('/examen')}
            style={WIDE_BUTTON}
          />
        </ButtonLine>
      )}
    </ListenedPage>
  );
}

const styles = StyleSheet.create({
  main: { gap: SPACE[5], paddingHorizontal: SPACE[5] + 2, paddingTop: SPACE[1] },
  prayer: { gap: SPACE[2] },
  folded: { paddingBottom: SPACE[4] },
});
