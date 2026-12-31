import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { LanguageChips } from '../../companion/language-chips';
import { useBookLibrary } from '../../library/library-context';
import { listBooksOnGospel } from '../../links/gospel-books';
import type { GospelPlace } from '../../liturgy/gospel-name';
import { useSettings } from '../../preferences/settings-context';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { useSectionGround } from '../../theme/use-ground';
import { AppText } from '../../ui/app-text';
import { ButtonLine, WIDE_BUTTON } from '../../ui/button-line';
import { formatLongDate } from '../../ui/liturgical-words';
import { PictureFigure } from '../../ui/picture-cards';
import { PageText, SectionTitle } from '../../ui/page';
import { Chips, PillButton } from '../../ui/pills';
import { linkToPassage } from '../bible/bible-address';
import { CommentingBooks } from '../links/commenting-books';
import type { GospelContent } from './gospel-content';
import { GospelWords } from './gospel-words';
import type { GospelInFrench } from './use-gospel-french';

type CompanionGospelProps = {
  readonly gospel: GospelContent;
  /** Son français, et où le lire dans une Bible. */
  readonly translation: GospelInFrench;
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

/** L'évangile d'un jour : sa gravure, sa fête, son texte en latin et en français, puis la messe et la Bible. */
export function CompanionGospel({ gospel, translation, date, onChooseMass }: CompanionGospelProps) {
  const router = useRouter();
  const { settings } = useSettings();
  const { name: themeName } = useAppTheme();
  const { ink } = useSectionGround('red');
  const { gravure, blocks, day, choices, massNumber, celebration } = gospel;
  const { place, french, bibleId } = translation;
  const messe = choices.length === 0 || massNumber === null ? {} : { messe: String(massNumber) };
  // « Église » n'a aucune image : le cadre y laisserait un blanc.
  const hasPicture = settings.showEngravings && themeName !== 'church';
  return (
    <>
      {gravure !== null && hasPicture && <PictureFigure gravure={gravure} ink={ink} />}
      {choices.length > 0 && massNumber !== null && (
        <Chips label="Messe du jour" choices={choices} value={massNumber} onChange={onChooseMass} />
      )}
      <GospelDay date={day.date} title={day.title} />
      {french !== null && <LanguageChips />}
      {blocks.length === 0 ? (
        <PageText>{`L’évangile de ce jour se lit dans ${READ_IN[celebration]}.`}</PageText>
      ) : (
        <GospelWords
          blocks={blocks}
          french={french}
          reference={place?.reference ?? null}
          language={settings.language}
        />
      )}
      <ButtonLine>
        {place !== null && bibleId !== null && (
          <PillButton
            label="Voir dans la Bible"
            onPress={() =>
              router.dismissTo(
                linkToPassage({ bible: bibleId, book: place.book, chapter: place.chapter }, place.verse),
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
      {place !== null && <GospelBooks place={place} />}
    </>
  );
}

/** Livres qui commentent cet évangile, quand l'app en a. */
function GospelBooks({ place }: { readonly place: GospelPlace }) {
  const library = useBookLibrary();
  const places = useMemo(() => listBooksOnGospel(library, place), [library, place]);
  if (places.length === 0) return null;
  return (
    <>
      <SectionTitle>Lire un Père sur cet évangile</SectionTitle>
      <CommentingBooks places={places} />
    </>
  );
}

/** Le jour, et le nom latin de sa fête. */
function GospelDay({ date, title }: { readonly date: string; readonly title: string }) {
  return (
    <View style={styles.day}>
      <AppText type="small" family={FONT.text} tone="inkSoft">
        {formatLongDate(date)}
      </AppText>
      {title !== '' && (
        <AppText type="block" heading language="la">
          {title}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  day: { gap: SPACE[1], paddingHorizontal: SPACE[5], paddingBottom: SPACE[4] },
});
