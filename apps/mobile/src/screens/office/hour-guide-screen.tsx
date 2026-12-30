import type { HourGuide, HourGuides, VerseReference } from '@vigilia/content-schema';
import { OFFICE_HOURS, type OfficeHour } from '@vigilia/liturgy-engine';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useHourGuides } from '../../companion/use-texts';
import { useLibrary } from '../../library/library-context';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE } from '../../theme/tokens';
import { FONT, resolveTypeSize } from '../../theme/typography';
import { useSectionGround } from '../../theme/use-ground';
import { AppText } from '../../ui/app-text';
import { CoverHeader, PAGE_MARGIN, PageHeader, PageText, ScrollPage, SectionTitle } from '../../ui/page';
import { PillButton } from '../../ui/pills';
import { Row, RowGroup } from '../../ui/rows';
import { linkToPassage } from '../bible/bible-address';
import { formatReference } from '../bible/reference';
import { VerseEntry } from '../bible/verse-entry';
import { HOUR_FOCUS, HOUR_GRAVURES } from './hour-engravings';
import { linkToGuide, readGuideRequest, type GuideParams, type GuideRequest } from './hour-guide-address';
import { formatHourAddress, nameHour } from './hours';

const GENERAL_TITLE = 'Les huit heures';
/** Gravure de la page générale : celle des « heures » dans Découvrir. */
const GENERAL_GRAVURE = 'choeur';
/** Bible des versets : les textes ont été écrits avec ses numéros. */
const VERSES_BIBLE = 'fillion';

/** « Comprendre Tierce », ou « Les huit heures » : ce qu'est une heure de l'office, avant de la prier. */
export function HourGuideScreen() {
  const request = readGuideRequest(useLocalSearchParams<GuideParams>());
  const guides = useHourGuides();
  if (guides === null) {
    return (
      <ScrollPage bottom="alone" header={<PageHeader title={GENERAL_TITLE} />}>
        <PageText>Cette explication n’est pas dans cette version de l’app.</PageText>
      </ScrollPage>
    );
  }
  const { hour } = request;
  // Une page neuve à chaque heure : elle s'ouvre en haut.
  return (
    <ScrollPage key={hour ?? 'general'} bottom="alone" isFullBleed>
      {hour === null ? (
        <GeneralGuide guides={guides} request={request} />
      ) : (
        <GuideOfHour guides={guides} request={{ ...request, hour }} />
      )}
    </ScrollPage>
  );
}

type GuideProps = { readonly guides: HourGuides; readonly request: GuideRequest };

function GeneralGuide({ guides, request }: GuideProps) {
  const { paragraphs, verses } = guides.general;
  return (
    <>
      <CoverHeader title={GENERAL_TITLE} gravure={GENERAL_GRAVURE} ground={useSectionGround('gold')} />
      <Paragraphs isFirst texts={paragraphs} />
      <SectionTitle>Une heure après l’autre</SectionTitle>
      <OtherGuides guides={guides} request={request} />
      <Verses verses={verses} />
      <Sources lines={[guides.sources.text]} />
    </>
  );
}

function GuideOfHour({ guides, request }: GuideProps & { readonly request: { readonly hour: OfficeHour } }) {
  const router = useRouter();
  const { hour, date } = request;
  const guide: HourGuide = guides.hours[hour];
  const gravure = HOUR_GRAVURES[hour];
  const name = nameHour(hour);
  const pray = () =>
    router.dismissTo({
      pathname: '/office',
      params: { heure: formatHourAddress(hour), ...(date === null ? {} : { date }) },
    });
  return (
    <>
      <CoverHeader
        title={name}
        text={guide.hook}
        gravure={gravure}
        focus={HOUR_FOCUS[gravure]}
        ground={useSectionGround('gold')}
      />
      <SectionTitle>Quand ?</SectionTitle>
      <Paragraphs texts={guide.when} />
      <SectionTitle>Pourquoi cette heure ?</SectionTitle>
      <Paragraphs texts={guide.why} />
      <SectionTitle>Ce qu’on y prie</SectionTitle>
      <BulletList items={guide.prayed} />
      <SectionTitle>Un Père de l’Église en parle</SectionTitle>
      <Quotation {...guide.father} />
      <Verses verses={guide.verses} />
      <PillButton isMain label={`Prier ${name}`} onPress={pray} style={styles.pray} />
      <SectionTitle>Lire aussi</SectionTitle>
      <OtherGuides guides={guides} request={request} />
      <Sources lines={[guides.sources.text, guides.sources.father]} />
    </>
  );
}

type ParagraphsProps = {
  readonly texts: readonly string[];
  /** Vrai : sans titre de section au-dessus. */
  readonly isFirst?: boolean;
};

const Paragraphs = ({ texts, isFirst = false }: ParagraphsProps) => (
  <View style={[styles.paragraphs, isFirst && styles.first]}>
    {texts.map((text) => (
      <PageText key={text}>{text}</PageText>
    ))}
  </View>
);

const DOT_SIZE = 6;

/** Liste à puces. Le point ne se lit pas : chaque ligne se dit seule. */
function BulletList({ items }: { readonly items: readonly string[] }) {
  const { colors, shape } = useAppTheme();
  const { lineHeight } = resolveTypeSize('ui', shape.fontScale, shape.width);
  const dot = { backgroundColor: colors.rubric, marginTop: (lineHeight - DOT_SIZE) / 2 };
  return (
    <View style={styles.list}>
      {items.map((item) => (
        <View key={item} style={styles.item}>
          <View style={[styles.dot, dot]} />
          <AppText type="ui" family={FONT.text} style={styles.words}>
            {item}
          </AppText>
        </View>
      ))}
    </View>
  );
}

function Quotation({ name, text }: HourGuide['father']) {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.quotation, { backgroundColor: colors.block }]}>
      <AppText type="lead" family={FONT.text}>
        {`« ${text} »`}
      </AppText>
      <AppText type="ui" family={FONT.text} tone="inkSoft">
        {name}
      </AppText>
    </View>
  );
}

/** Versets lus dans la Bible de l'app : ils n'ont pas d'autre copie. Un verset qu'elle n'a pas ne se montre pas. */
function Verses({ verses }: { readonly verses: readonly VerseReference[] }) {
  const router = useRouter();
  const library = useLibrary();
  const found = verses.flatMap(({ book: id, chapter, verse }) => {
    const book = library?.books.find((known) => known.id === id);
    const text = library?.readChapter(VERSES_BIBLE, id, chapter).find(({ number }) => number === verse)?.text;
    return book === undefined || text === undefined ? [] : [{ book, chapter, verse, text }];
  });
  if (found.length === 0) return null;
  return (
    <>
      <SectionTitle>Dans la Bible</SectionTitle>
      {found.map(({ book, chapter, verse, text }) => (
        <VerseEntry
          key={`${book.id} ${chapter} ${verse}`}
          reference={formatReference(book, chapter, [verse])}
          words={[{ text, isMatch: false }]}
          onPress={() =>
            router.dismissTo(linkToPassage({ bible: VERSES_BIBLE, book: book.id, chapter }, verse))
          }
        />
      ))}
    </>
  );
}

/** La page générale et les autres heures. Une page remplace l'autre : « Retour » ramène à l'heure. */
function OtherGuides({ guides, request }: GuideProps) {
  const router = useRouter();
  const open = (hour: OfficeHour | null) => router.replace(linkToGuide({ ...request, hour }));
  return (
    <RowGroup>
      {request.hour !== null && <Row title={GENERAL_TITLE} onPress={() => open(null)} />}
      {OFFICE_HOURS.filter((hour) => hour !== request.hour).map((hour) => (
        <Row key={hour} title={nameHour(hour)} text={guides.hours[hour].hook} onPress={() => open(hour)} />
      ))}
    </RowGroup>
  );
}

/** D'où viennent ces mots, et l'édition des versets, que sa source demande de citer. */
function Sources({ lines }: { readonly lines: readonly string[] }) {
  const bible = useLibrary()?.bibles.find(({ id }) => id === VERSES_BIBLE);
  const verses = bible === undefined ? [] : [`Versets : ${bible.name}, ${bible.credit}.`];
  return (
    <>
      <SectionTitle>D’où viennent ces textes</SectionTitle>
      <View style={styles.paragraphs}>
        {[...lines, ...verses].map((line) => (
          <PageText key={line} isSoft>
            {line}
          </PageText>
        ))}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  paragraphs: { gap: SPACE[3] },
  first: { paddingTop: SPACE[5] },
  list: { gap: SPACE[2], paddingHorizontal: SPACE[5] },
  item: { flexDirection: 'row', gap: SPACE[3] },
  dot: { width: DOT_SIZE, height: DOT_SIZE, borderRadius: RADIUS.round },
  words: { flexGrow: 1, flexShrink: 1, flexBasis: 0 },
  quotation: {
    gap: SPACE[2],
    marginHorizontal: PAGE_MARGIN,
    paddingHorizontal: SPACE[4],
    paddingVertical: SPACE[4],
    borderRadius: RADIUS.card,
  },
  pray: { marginHorizontal: PAGE_MARGIN, marginTop: SPACE[6] },
});
