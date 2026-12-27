import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { LanguageChips } from '../../companion/language-chips';
import { TwoTongues } from '../../companion/prayer-words';
import type { MassWords } from '../../companion/mass-words';
import { useDayWords } from '../../companion/use-texts';
import { useLibrary } from '../../library/library-context';
import { describeGospelPlace } from '../../liturgy/gospel-name';
import { useSettings } from '../../preferences/settings-context';
import { SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { useSectionGround } from '../../theme/use-ground';
import { AppText } from '../../ui/app-text';
import { ButtonLine, WIDE_BUTTON } from '../../ui/button-line';
import { PictureFigure } from '../../ui/picture-cards';
import { PillButton } from '../../ui/pills';
import { linkToPassage } from '../bible/bible-address';
import { readCompanionGospel } from './companion-gospel-text';
import type { GospelContent } from './gospel-content';

type CompanionGospelProps = {
  readonly gospel: GospelContent;
  readonly words: MassWords;
  readonly onMass: () => void;
};

/** L'évangile du jour en latin et en français, comme dans la maquette. */
export function CompanionGospel({ gospel, words, onMass }: CompanionGospelProps) {
  const router = useRouter();
  const { settings } = useSettings();
  const { ink } = useSectionGround('red');
  const { gravure, blocks, day } = gospel;
  const { latin, french, latinReference } = readCompanionGospel(blocks, words);
  const known = useDayWords()?.gospels[day.date];
  const place = known ?? describeGospelPlace(latinReference);
  const bible = useLibrary()?.bibles.find(({ language }) => language === 'fr')?.id;
  return (
    <>
      {gravure !== null && settings.showEngravings && <PictureFigure gravure={gravure} ink={ink} />}
      <LanguageChips />
      <View style={styles.words}>
        <AppText type="small" family={FONT.text} tone="inkSoft">
          {place?.reference ?? latinReference ?? ''}
        </AppText>
        <TwoTongues latin={latin} french={french === '' ? (known?.french ?? '') : french} />
      </View>
      <ButtonLine>
        {place !== null && bible !== undefined && (
          <PillButton
            label="Voir dans la Bible"
            onPress={() =>
              router.dismissTo(
                linkToPassage({ bible, book: place.book, chapter: place.chapter }, place.verse),
              )
            }
            style={WIDE_BUTTON}
          />
        )}
        <PillButton label="Suivre la messe" isMain onPress={onMass} style={WIDE_BUTTON} />
      </ButtonLine>
    </>
  );
}

const styles = StyleSheet.create({
  words: { gap: SPACE[2], paddingHorizontal: SPACE[5] + 2, paddingTop: SPACE[2] },
});
