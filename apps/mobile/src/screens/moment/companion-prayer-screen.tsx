import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import { LanguageChips } from '../../companion/language-chips';
import { TwoTongues } from '../../companion/prayer-words';
import { findPrayer, hasTwoTongues } from '../../companion/texts';
import { useDevotions } from '../../companion/use-texts';
import type { GravureName } from '../../gravures/gravure-names';
import { useFavourite, useLightCandle } from '../../personal/use-personal';
import { useSettings } from '../../preferences/settings-context';
import { useScreenAwake } from '../../reading/use-screen-awake';
import type { SectionInk } from '../../theme/day-palette';
import { SPACE } from '../../theme/tokens';
import { useSectionGround } from '../../theme/use-ground';
import { PageHeader, PageText, ScrollPage } from '../../ui/page';
import { PictureFigure } from '../../ui/picture-cards';
import { RoundButton } from '../../ui/pills';

/** Prières qui ont une gravure dans la maquette ; les autres n'en ont pas. */
const PICTURES: Readonly<Record<string, readonly [GravureName, SectionInk]>> = {
  angelus: ['cloche', 'gold'],
  avantconf: ['beichte', 'purple'],
  contr: ['beichte', 'purple'],
};

/** Une prière de la bibliothèque : latin, français, ou les deux. */
export function CompanionPrayerScreen({ prayerId }: { readonly prayerId: string }) {
  const prayer = findPrayer(useDevotions(), prayerId);
  const { settings } = useSettings();
  const { isKept, toggle } = useFavourite({ kind: 'companion', id: prayerId });
  const [gravure, section] = PICTURES[prayerId] ?? [null, 'gold' as const];
  const { ink } = useSectionGround(section);
  useScreenAwake(settings.keepAwake, useId());
  useLightCandle();
  if (prayer === null) {
    return (
      <ScrollPage bottom="alone" header={<PageHeader title="Prière" />}>
        <PageText>Cette prière n’est pas dans cette version de l’app.</PageText>
      </ScrollPage>
    );
  }
  const header = (
    <PageHeader title={prayer.title}>
      <RoundButton icon="heart" label="Favori" isActive={isKept} onPress={toggle} />
    </PageHeader>
  );
  return (
    <ScrollPage bottom="alone" header={header}>
      {gravure !== null && settings.showEngravings && <PictureFigure gravure={gravure} ink={ink} />}
      {hasTwoTongues(prayer) && <LanguageChips />}
      {prayer.note !== '' && <PageText isSoft>{prayer.note}</PageText>}
      <View style={styles.words}>
        <TwoTongues latin={prayer.latin} french={prayer.french} />
      </View>
    </ScrollPage>
  );
}

const styles = StyleSheet.create({ words: { paddingHorizontal: SPACE[5] + 2, paddingTop: SPACE[2] } });
