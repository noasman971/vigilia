import type { CalendarData } from '@vigilia/content-schema';
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useContentState } from '../../content/content-context';
import { useBookLibrary } from '../../library/library-context';
import { useToday } from '../../liturgy/use-today';
import { listMassesOnChapter, type MassOnChapter } from '../../links/chapter-links';
import { PART_WORDS, sortMasses, type DatedMass } from '../../links/mass-days';
import { useMassDays } from '../../links/use-mass-days';
import { readFileTitle } from '../../search/file-title';
import { SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { formatLongDate } from '../../ui/liturgical-words';
import { PageHeader, PageText, ScrollPage, SectionTitle } from '../../ui/page';
import { Row, RowDate, RowGroup } from '../../ui/rows';
import type { Opening } from '../bible/opening';
import { formatReference, nameChapter } from '../bible/reference';
import { describeResultDay } from '../search/search-view';
import { useAskedChapter } from './use-asked-chapter';

/** « Lu à la messe » : les messes du missel de 1962 qui lisent ou chantent ce chapitre, la plus proche d'abord. */
export function ChapterMassesScreen() {
  const asked = useAskedChapter();
  const library = useBookLibrary();
  const { state } = useContentState();
  const masses = asked === null ? [] : listMassesOnChapter(library, asked.shelf, asked.opening);
  return (
    <ScrollPage bottom="alone" header={<PageHeader title="Lu à la messe" />}>
      {asked === null || state.status !== 'ready' || masses.length === 0 ? (
        <PageText>Aucune messe n’est notée pour ce chapitre.</PageText>
      ) : (
        <DatedMasses opening={asked.opening} masses={masses} data={state.content.data} />
      )}
    </ScrollPage>
  );
}

type DatedMassesProps = {
  readonly opening: Opening;
  readonly masses: readonly MassOnChapter[];
  readonly data: CalendarData;
};

function DatedMasses({ opening, masses, data }: DatedMassesProps) {
  const days = useMassDays();
  const reference = nameChapter(opening.book, opening.chapter);
  if (days === null) return <PageText isSoft>Recherche des prochaines dates…</PageText>;
  const { readings, others } = sortMasses(masses, days);
  const draw = (title: string, list: readonly DatedMass[]) =>
    list.length === 0 ? null : (
      <>
        <SectionTitle>{title}</SectionTitle>
        <RowGroup>
          {list.map((mass) => (
            <MassRow key={mass.file} mass={mass} opening={opening} data={data} />
          ))}
        </RowGroup>
      </>
    );
  return (
    <>
      <PageText isSoft>{`${reference}, dans le missel de 1962.`}</PageText>
      {draw('Épître et évangile', readings)}
      {draw('Chants et autres textes', others)}
    </>
  );
}

type MassRowProps = Pick<DatedMassesProps, 'opening' | 'data'> & { readonly mass: DatedMass };

/** « Évangile, versets 1-12 ». */
function describeParts({ parts }: DatedMass, { book, chapter }: Opening): string {
  const start = `${nameChapter(book, chapter)}, `;
  return parts
    .map(({ part, verses }) => {
      if (verses.length === 0) return PART_WORDS[part];
      const numbers = formatReference(book, chapter, verses).slice(start.length);
      return `${PART_WORDS[part]}, ${new Set(verses).size === 1 ? 'verset' : 'versets'} ${numbers}`;
    })
    .join(' · ');
}

/** Une messe, et son prochain jour. Sans jour dans l'année, rien à ouvrir. */
function MassRow({ mass, opening, data }: MassRowProps) {
  const router = useRouter();
  const today = useToday();
  const title = readFileTitle(data, { domain: 'missa', file: mass.file }) ?? 'Messe';
  const text = describeParts(mass, opening);
  if (mass.day === null) {
    return (
      <View style={styles.closed}>
        <AppText type="label" language="la">
          {title}
        </AppText>
        <AppText type="small" family={FONT.text} tone="inkSoft">
          {`${text} · Pas dans l’année qui vient`}
        </AppText>
      </View>
    );
  }
  const { date, massNumber } = mass.day;
  const { dayNumber, month, year } = describeResultDay(date, today);
  return (
    <Row
      title={title}
      titleLanguage="la"
      text={text}
      accessibilityLabel={`${formatLongDate(date)}, ${title}, ${text}`}
      before={
        <RowDate day={Number(dayNumber)}>
          <AppText type="small" family={FONT.text} tone="inkSoft">
            {year === null ? month : `${month} ${year}`}
          </AppText>
        </RowDate>
      }
      onPress={() => router.dismissTo({ pathname: '/messe', params: { date, messe: String(massNumber) } })}
    />
  );
}

const styles = StyleSheet.create({ closed: { paddingVertical: SPACE[3] } });
