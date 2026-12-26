import { useRouter } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { Share, StyleSheet, View } from 'react-native';
import { useContentState } from '../../content/content-context';
import type { GravureName } from '../../gravures/gravure-names';
import { PrayerMetricsProvider } from '../../prayer-text/prayer-metrics';
import { resolvePrayerSize } from '../../prayer-text/prayer-size';
import { useSettings } from '../../preferences/settings-context';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { useSectionGround } from '../../theme/use-ground';
import { AppText } from '../../ui/app-text';
import { PageText, ScrollPage } from '../../ui/page';
import { PictureFigure } from '../../ui/picture-cards';
import { Row, RowGroup } from '../../ui/rows';
import { findNote, listHighlights, listNotes, toggleHighlight, type HighlightColor } from './bible-notes';
import {
  formatReference,
  namePsalm,
  pickVerses,
  PSALM_COUNT,
  quoteVerses,
  readPsalm,
  type PsalmVerse,
} from './psalter';
import { changeBibleNotes, useBibleNotes } from './use-bible-notes';
import { useVerseLanding } from './use-verse-landing';
import { VerseActions } from './verse-actions';
import { VerseView } from './verse-view';

const PSALTER_GRAVURE: GravureName = 'david';
/** Blanc de chaque côté du texte ; le signe d'une note y tient. */
const SIDE = SPACE[6];
/** Ligne la plus longue, en lettres (`em`) : au-delà, l'œil perd la ligne suivante. */
const LONGEST_LINE = 30;
const NO_VERSES: readonly PsalmVerse[] = [];

type PsalmPageProps = {
  readonly psalm: number;
  /** Numéro du verset où ouvrir le psaume. */
  readonly verse: number | null;
  readonly header: ReactNode;
  readonly onOpen: (psalm: number) => void;
};

/** Un psaume entier. À monter de neuf pour chaque psaume : la page repart d'en haut, sans verset choisi. */
export function PsalmPage({ psalm, verse, header, onOpen }: PsalmPageProps) {
  const { state } = useContentState();
  const { scrollRef, placeList, placeVerse } = useVerseLanding();
  const [chosen, setChosen] = useState<readonly number[]>([]);
  const verses = state.status === 'ready' ? readPsalm(state.content.texts, psalm) : NO_VERSES;
  const picked = pickVerses(verses, chosen);
  const target = verse === null ? undefined : verses.find(({ number }) => number === verse)?.line;
  const isChoosing = picked.length > 0;
  return (
    <ScrollPage
      // Le panneau tient déjà la place des onglets.
      bottom={isChoosing ? 'alone' : 'tabs'}
      scrollRef={scrollRef}
      header={header}
      footer={
        isChoosing ? <ChosenVerses psalm={psalm} verses={picked} onClose={() => setChosen([])} /> : undefined
      }
    >
      <PsalmHead psalm={psalm} />
      {verses.length === 0 ? (
        <PageText>Ce psaume n’a pas pu s’ouvrir.</PageText>
      ) : (
        <PsalmText
          psalm={psalm}
          verses={verses}
          chosen={chosen}
          target={target}
          onChoose={setChosen}
          onPlaceList={placeList}
          onPlaceVerse={placeVerse}
        />
      )}
      <PsalmNeighbours psalm={psalm} onOpen={onOpen} />
    </ScrollPage>
  );
}

function PsalmHead({ psalm }: { readonly psalm: number }) {
  const { ink } = useSectionGround('gold');
  return (
    <>
      <View style={styles.figure}>
        <PictureFigure gravure={PSALTER_GRAVURE} ink={ink} />
      </View>
      <View style={styles.head}>
        <AppText type="small" family={FONT.text} tone="inkSoft" style={styles.centered}>
          Psautier
        </AppText>
        <AppText type="day" heading style={styles.centered}>
          {namePsalm(psalm)}
        </AppText>
      </View>
    </>
  );
}

type PsalmTextProps = {
  readonly psalm: number;
  readonly verses: readonly PsalmVerse[];
  readonly chosen: readonly number[];
  readonly target: number | undefined;
  readonly onChoose: (edit: (chosen: readonly number[]) => readonly number[]) => void;
  readonly onPlaceList: (top: number) => void;
  readonly onPlaceVerse: (top: number) => void;
};

function PsalmText(props: PsalmTextProps) {
  const { psalm, verses, chosen, target, onChoose, onPlaceList, onPlaceVerse } = props;
  const { settings } = useSettings();
  const { shape } = useAppTheme();
  const notes = useBibleNotes();
  const colors = listHighlights(notes, psalm);
  const noted = new Set(listNotes(notes, psalm).flatMap(({ lines }) => lines));
  const longest = resolvePrayerSize(shape, settings.prayerSize) * LONGEST_LINE;
  const width = Math.min(shape.width - 2 * SIDE, longest);
  const toggle = useCallback(
    (line: number) =>
      onChoose((current) =>
        current.includes(line) ? current.filter((other) => other !== line) : [...current, line],
      ),
    [onChoose],
  );
  return (
    <PrayerMetricsProvider columnWidth={width} marginIn={SIDE}>
      <View
        style={[styles.text, { width }]}
        onLayout={({ nativeEvent }) => onPlaceList(nativeEvent.layout.y)}
      >
        {verses.map((verse) => (
          <VerseView
            key={verse.line}
            verse={verse}
            isChosen={chosen.includes(verse.line)}
            color={colors.get(verse.line) ?? null}
            hasNote={noted.has(verse.line)}
            onToggle={toggle}
            onPlace={verse.line === target ? onPlaceVerse : undefined}
          />
        ))}
      </View>
    </PrayerMetricsProvider>
  );
}

type ChosenVersesProps = {
  readonly psalm: number;
  readonly verses: readonly PsalmVerse[];
  readonly onClose: () => void;
};

/** Couleur que tous ces versets ont, ou `null`. */
function findSharedColor(colors: ReadonlyMap<number, HighlightColor>, lines: readonly number[]) {
  const [first, ...others] = lines.map((line) => colors.get(line) ?? null);
  return first !== undefined && others.every((color) => color === first) ? first : null;
}

function ChosenVerses({ psalm, verses, onClose }: ChosenVersesProps) {
  const router = useRouter();
  const notes = useBibleNotes();
  const lines = verses.map(({ line }) => line);
  const openNote = () => {
    // Un seul verset d'une note déjà écrite suffit pour la rouvrir.
    const covering = listNotes(notes, psalm).find((note) => lines.every((line) => note.lines.includes(line)));
    const { lines: noted } = findNote(notes, psalm, lines) ?? covering ?? { lines };
    router.navigate({
      pathname: '/bible/note',
      params: { psaume: String(psalm), lignes: noted.join(',') },
    });
  };
  // Le partage du téléphone propose aussi de copier.
  const share = () => void Share.share({ message: quoteVerses(psalm, verses) }).catch(() => undefined);
  return (
    <VerseActions
      reference={formatReference(
        psalm,
        verses.map(({ number }) => number),
      )}
      color={findSharedColor(listHighlights(notes, psalm), lines)}
      onPaint={(color) =>
        changeBibleNotes((current) => toggleHighlight(current, psalm, lines, color, Date.now()))
      }
      onNote={openNote}
      onShare={share}
      onClose={onClose}
    />
  );
}

type PsalmNeighboursProps = { readonly psalm: number; readonly onOpen: (psalm: number) => void };

function PsalmNeighbours({ psalm, onOpen }: PsalmNeighboursProps) {
  return (
    <RowGroup>
      {psalm < PSALM_COUNT && (
        <Row title={namePsalm(psalm + 1)} text="Psaume suivant" onPress={() => onOpen(psalm + 1)} />
      )}
      {psalm > 1 && (
        <Row title={namePsalm(psalm - 1)} text="Psaume précédent" onPress={() => onOpen(psalm - 1)} />
      )}
    </RowGroup>
  );
}

const styles = StyleSheet.create({
  figure: { marginTop: SPACE[4] },
  head: { alignItems: 'center', gap: SPACE[1], paddingHorizontal: SPACE[5], paddingBottom: SPACE[4] },
  centered: { textAlign: 'center' },
  text: { alignSelf: 'center', paddingBottom: SPACE[5] },
});
