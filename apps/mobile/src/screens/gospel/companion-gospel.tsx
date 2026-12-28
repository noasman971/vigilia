import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { LanguageChips } from '../../companion/language-chips';
import { TwoTongues } from '../../companion/prayer-words';
import { hasTwoTongues } from '../../companion/texts';
import { useDayWords, useMassWords } from '../../companion/use-texts';
import { useLibrary } from '../../library/library-context';
import { describeGospelPlace } from '../../liturgy/gospel-name';
import { useSettings } from '../../preferences/settings-context';
import { SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { useSectionGround } from '../../theme/use-ground';
import { AppText } from '../../ui/app-text';
import { ButtonLine, WIDE_BUTTON } from '../../ui/button-line';
import { PictureFigure } from '../../ui/picture-cards';
import { PageText } from '../../ui/page';
import { Chips, PillButton } from '../../ui/pills';
import { linkToPassage } from '../bible/bible-address';
import { readCompanionGospel } from './companion-gospel-text';
import type { GospelContent } from './gospel-content';

type CompanionGospelProps = {
  readonly gospel: GospelContent;
  readonly date: string;
  readonly onChooseMass: (massNumber: number) => void;
};

const MASS_LABELS: Readonly<Record<GospelContent['celebration'], string>> = {
  Messe: 'Suivre la messe',
  'Action liturgique': 'Suivre l’action liturgique',
  'Vigile pascale': 'Suivre la vigile pascale',
};

/** Où se lit l'évangile d'un jour qui n'en a pas à part. */
const READ_IN: Readonly<Record<GospelContent['celebration'], string>> = {
  Messe: 'la messe',
  'Action liturgique': 'l’action liturgique',
  'Vigile pascale': 'la vigile pascale',
};

/** L'évangile du jour en latin et en français, comme dans la maquette ; sans son français, en latin. */
export function CompanionGospel({ gospel, date, onChooseMass }: CompanionGospelProps) {
  const router = useRouter();
  const { settings } = useSettings();
  const { ink } = useSectionGround('red');
  const { gravure, blocks, day, choices, massNumber, celebration } = gospel;
  const words = useMassWords();
  const { latin, french: ownFrench, latinReference } = readCompanionGospel(blocks, words);
  const known = useDayWords()?.gospels[day.date];
  const french = ownFrench === '' && latin !== '' ? (known?.french ?? '') : ownFrench;
  const messe = choices.length === 0 || massNumber === null ? {} : { messe: String(massNumber) };
  const place = known ?? describeGospelPlace(latinReference);
  const bible = useLibrary()?.bibles.find(({ language }) => language === 'fr')?.id;
  return (
    <>
      {gravure !== null && settings.showEngravings && <PictureFigure gravure={gravure} ink={ink} />}
      {choices.length > 0 && massNumber !== null && (
        <Chips label="Messe du jour" choices={choices} value={massNumber} onChange={onChooseMass} />
      )}
      {hasTwoTongues({ latin, french }) && <LanguageChips />}
      {latin === '' ? (
        <PageText>{`L’évangile de ce jour se lit dans ${READ_IN[celebration]}.`}</PageText>
      ) : (
        <View style={styles.words}>
          <AppText type="small" family={FONT.text} tone="inkSoft">
            {place?.reference ?? latinReference ?? ''}
          </AppText>
          <TwoTongues latin={latin} french={french} />
        </View>
      )}
      <ButtonLine>
        {latin !== '' && place !== null && bible !== undefined && (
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
        <PillButton
          label={MASS_LABELS[celebration]}
          isMain
          onPress={() => router.navigate({ pathname: '/messe', params: { date, ...messe } })}
          style={WIDE_BUTTON}
        />
      </ButtonLine>
    </>
  );
}

const styles = StyleSheet.create({
  words: { gap: SPACE[2], paddingHorizontal: SPACE[5] + 2, paddingTop: SPACE[2] },
});
