import { useRouter } from 'expo-router';
import { useId, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  addNote,
  finishLectioDay,
  MAX_NOTE,
  setLectioStep,
  setSilence,
  writeLectioNote,
} from '../../companion/diary';
import type { ReadingPlan } from '../../companion/lectio-plan';
import { PrayerWords, TwoTongues } from '../../companion/prayer-words';
import { findPrayer } from '../../companion/texts';
import { changeDiary, useDiary } from '../../companion/use-diary';
import { useDevotions, useLectioPlan } from '../../companion/use-texts';
import { Engraving } from '../../gravures/engraving';
import { useLibrary } from '../../library/library-context';
import type { Book } from '../../library/library-types';
import { ListenButton } from '../../listening/listen-button';
import { ListenedPage } from '../../listening/listened-page';
import { ReadBlock } from '../../listening/read-aloud-context';
import { useToday } from '../../liturgy/use-today';
import { useLightCandle } from '../../personal/use-personal';
import { useScreenAwake } from '../../reading/use-screen-awake';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { WIDE_BUTTON } from '../../ui/button-line';
import { Fold } from '../../ui/fold';
import { EmptyCard } from '../../ui/notice-card';
import { NumberedSteps } from '../../ui/numbered-steps';
import { PAGE_MARGIN, PageHeader, PageText, ScrollPage, SectionTitle } from '../../ui/page';
import { PillButton } from '../../ui/pills';
import { RowGroup } from '../../ui/rows';
import { Segments } from '../../ui/segments';
import { toggleHighlight } from '../bible/bible-notes';
import { CommentarySheet } from '../bible/commentary-sheet';
import { formatReference } from '../bible/reference';
import { changeBibleNotes } from '../bible/use-bible-notes';
import { writeNoteDate } from '../confession/note-date';
import { PageFooter } from '../confession/page-footer';
import { InputField } from '../me/input-field';
import { LectioChapter } from './lectio-chapter';
import {
  MEDITATION_QUESTIONS,
  nameOldPassages,
  namePassage,
  readKeptVerse,
  readLectioDay,
  writeMinutes,
  type LectioDay,
} from './lectio-words';
import { nameQuestion, quoteVerse } from './lectio-listening';
import { useMeditationListening, usePassageListening } from './use-lectio-listening';
import { StepHeader } from './step-header';
import { useFindBook } from './use-lectio';
import { useSilence } from './use-silence';

/** Lire se fait en deux pages : l'Ancien Testament, puis le Nouveau. */
const STAGE = { old: 0, new: 1, meditate: 2, pray: 3, contemplate: 4 } as const;
const SILENCES = [3, 5, 10].map((value) => ({ value, label: `${value} minutes` }));
/** Une seule flamme dans le noir, quel que soit le thème. */
const VIGIL = { ground: '#14100b', ink: '#f4e6c8', soft: '#d3bf97' } as const;

/** Une lectio : lire, méditer, prier, contempler. */
export function LectioReadingScreen({ day }: { readonly day: number }) {
  const plan = useLectioPlan();
  const passage = readLectioDay(plan, day);
  if (plan === null || passage === null) {
    return (
      <ScrollPage bottom="alone" header={<PageHeader title="Lectio divina" />}>
        <PageText>Ce jour n’est pas dans le plan.</PageText>
      </ScrollPage>
    );
  }
  return <Reading plan={plan} day={day} passage={passage} />;
}

type ReadingProps = {
  readonly plan: ReadingPlan;
  readonly day: number;
  readonly passage: LectioDay;
};
type Comment = { readonly book: Book; readonly chapter: number; readonly verse: number };

function Reading({ plan, day, passage }: ReadingProps) {
  const { lectio } = useDiary();
  const library = useLibrary();
  const [comment, setComment] = useState<Comment | null>(null);
  const [isCommenting, setCommenting] = useState(false);
  const stage = lectio.steps[day] ?? STAGE.old;
  useScreenAwake(true, useId());
  useLightCandle();
  const go = (next: number) => changeDiary((diary) => setLectioStep(diary, day, next));
  const openComment = (book: Book, chapter: number, verse: number) => {
    setComment({ book, chapter, verse });
    setCommenting(true);
  };
  const shared = { plan, day, passage, onStage: go, onComment: openComment };
  return (
    <>
      <StagePage key={stage} stage={stage} {...shared} />
      {comment !== null && (
        <CommentarySheet
          visible={isCommenting}
          bible={plan.bible}
          {...comment}
          verses={library?.readChapter(plan.bible, comment.book.id, comment.chapter) ?? []}
          onVerse={(verse) => setComment({ ...comment, verse })}
          onClose={() => setCommenting(false)}
        />
      )}
    </>
  );
}

type StageProps = ReadingProps & {
  readonly onStage: (stage: number) => void;
  readonly onComment: (book: Book, chapter: number, verse: number) => void;
};

function StagePage({ stage, ...props }: StageProps & { readonly stage: number }) {
  if (stage <= STAGE.new) return <ReadStage isNew={stage === STAGE.new} {...props} />;
  if (stage === STAGE.meditate) return <MeditateStage {...props} />;
  if (stage === STAGE.pray) return <PrayStage {...props} />;
  return <ContemplateStage {...props} />;
}

const toStage = (step: number): number => (step === 0 ? STAGE.old : step + 1);

function ReadStage({
  isNew,
  plan,
  day,
  passage,
  onStage,
  onComment,
}: StageProps & { readonly isNew: boolean }) {
  const findBook = useFindBook();
  const veni = findPrayer(useDevotions(), 'veni');
  const passages = isNew ? [passage.new] : passage.old;
  const listening = usePassageListening(plan, day, passages);
  const footer = (
    <PageFooter>
      <PillButton
        isMain
        label={isNew ? 'Méditer' : `Continuer : ${namePassage(passage.new, findBook)}`}
        onPress={() => onStage(isNew ? STAGE.meditate : STAGE.new)}
        style={WIDE_BUTTON}
      />
    </PageFooter>
  );
  const header = (
    <StepHeader step={0} onStep={(step) => onStage(toStage(step))}>
      <ListenButton listening={listening} />
    </StepHeader>
  );
  return (
    <ListenedPage {...{ listening, header, footer }}>
      <AppText type="small" family={FONT.text} tone="inkSoft" style={styles.advice}>
        {`${isNew ? 'Nouveau Testament' : `Jour ${day}, Ancien Testament`}. Touchez le verset qui vous arrête, il vous attendra pour la méditation.`}
      </AppText>
      {!isNew && veni !== null && (
        <View style={styles.before}>
          <RowGroup>
            <PrayerFold id="veni" />
          </RowGroup>
        </View>
      )}
      {passages.flatMap(({ book: id, first, last }) => {
        const book = findBook(id);
        if (book === undefined) return [];
        return Array.from({ length: last - first + 1 }, (_, index) => (
          <LectioChapter
            key={`${id} ${first + index}`}
            plan={plan}
            day={day}
            book={book}
            chapter={first + index}
            onComment={onComment}
          />
        ));
      })}
    </ListenedPage>
  );
}

/** Versets gardés pendant la lecture, avec leur commentaire à une touche. */
function KeptVerses({ plan, day, onComment }: Pick<StageProps, 'plan' | 'day' | 'onComment'>) {
  const { lectio } = useDiary();
  const library = useLibrary();
  const findBook = useFindBook();
  const { colors } = useAppTheme();
  return (
    <>
      {(lectio.kept[day] ?? []).map((kept) => {
        const { book: id, chapter, verse } = readKeptVerse(kept);
        const book = findBook(id);
        const found = library?.readChapter(plan.bible, id, chapter).find(({ number }) => number === verse);
        if (book === undefined || found === undefined) return null;
        return (
          <View key={kept} style={[styles.kept, { backgroundColor: colors.block }]}>
            <PrayerWords text={quoteVerse(found.text)} place={kept} />
            <View style={styles.keptLine}>
              <AppText type="small" family={FONT.text} tone="inkSoft" style={styles.grow}>
                {formatReference(book, chapter, [verse])}
              </AppText>
              <PillButton label="Le commentaire" onPress={() => onComment(book, chapter, verse)} />
            </View>
          </View>
        );
      })}
    </>
  );
}

function PrayerFold({ id }: { readonly id: string }) {
  const prayer = findPrayer(useDevotions(), id);
  if (prayer === null) return null;
  return (
    <Fold title={prayer.title}>
      <View style={styles.folded}>
        <TwoTongues latin={prayer.latin} french={prayer.french} />
      </View>
    </Fold>
  );
}

function MeditateStage({ plan, day, passage, onStage, onComment }: StageProps) {
  const { lectio } = useDiary();
  const findBook = useFindBook();
  const count = (lectio.kept[day] ?? []).length;
  const listening = useMeditationListening(plan, day);
  const footer = (
    <PageFooter>
      <PillButton isMain label="Prier" onPress={() => onStage(STAGE.pray)} style={WIDE_BUTTON} />
    </PageFooter>
  );
  const header = (
    <StepHeader step={1} onStep={(step) => onStage(toStage(step))}>
      <ListenButton listening={listening} />
    </StepHeader>
  );
  return (
    <ListenedPage {...{ listening, header, footer }}>
      <SectionTitle>{count > 1 ? 'Vos versets' : 'Votre verset'}</SectionTitle>
      <KeptVerses plan={plan} day={day} onComment={onComment} />
      {count === 0 && (
        <>
          <EmptyCard>
            Aucun verset choisi. Vous pouvez méditer tout le passage, ou retourner en toucher un.
          </EmptyCard>
          <View style={styles.again}>
            <PillButton
              label={`Relire ${namePassage(passage.new, findBook)}`}
              onPress={() => onStage(STAGE.new)}
            />
          </View>
        </>
      )}
      <NumberedSteps
        steps={MEDITATION_QUESTIONS}
        renderWords={(words, index) => <ReadBlock place={nameQuestion(index)}>{words}</ReadBlock>}
      />
      <View style={styles.note}>
        <InputField
          label="Ce que je veux garder"
          value={lectio.notes[day] ?? ''}
          onChange={(text) => changeDiary((diary) => writeLectioNote(diary, day, text))}
          maxLength={MAX_NOTE}
          isMultiline
        />
      </View>
      <PageText isSoft>Votre note ira dans Mon cahier.</PageText>
    </ListenedPage>
  );
}

function PrayStage({ plan, day, onStage, onComment }: StageProps) {
  const footer = (
    <PageFooter>
      <PillButton isMain label="Contempler" onPress={() => onStage(STAGE.contemplate)} style={WIDE_BUTTON} />
    </PageFooter>
  );
  return (
    <ScrollPage
      bottom="alone"
      header={<StepHeader step={2} onStep={(step) => onStage(toStage(step))} />}
      footer={footer}
    >
      <SectionTitle>Répondez à Dieu</SectionTitle>
      <PageText>
        Avec vos mots, comme on parle à quelqu’un : un merci, une demande, un pardon, une louange.
      </PageText>
      <View style={styles.before}>
        <KeptVerses plan={plan} day={day} onComment={onComment} />
      </View>
      <SectionTitle>Si les mots manquent</SectionTitle>
      <RowGroup>
        {['suscipe', 'foi', 'contr', 'pater'].map((id) => (
          <PrayerFold key={id} id={id} />
        ))}
      </RowGroup>
    </ScrollPage>
  );
}

function ContemplateStage({ plan, day, passage, onStage }: StageProps) {
  const router = useRouter();
  const today = useToday();
  const { lectio } = useDiary();
  const library = useLibrary();
  const findBook = useFindBook();
  const { shape } = useAppTheme();
  const silence = useSilence(lectio.silence);
  const kept = (lectio.kept[day] ?? []).map(readKeptVerse);
  const [first] = kept;
  const verse =
    first === undefined
      ? undefined
      : library
          ?.readChapter(plan.bible, first.book, first.chapter)
          .find(({ number }) => number === first.verse);

  /** La note va au cahier, les versets gardés se surlignent dans la Bible, et le jour est lu. */
  const finish = () => {
    const references = kept.flatMap(({ book: id, chapter, verse: number }) => {
      const book = findBook(id);
      return book === undefined ? [] : [formatReference(book, chapter, [number])];
    });
    const about =
      references.length > 0
        ? references.join(' ; ')
        : `${nameOldPassages(passage, findBook)}, ${namePassage(passage.new, findBook)}`;
    const note = (lectio.notes[day] ?? '').trim();
    // Tiré une fois : le changement peut se rejouer sur le coffre, et la note ne doit pas s'y écrire deux fois.
    const id = `n${Date.now()}`;
    for (const { book, chapter, verse: number } of kept) {
      const place = { bible: plan.bible, book, chapter };
      changeBibleNotes((notes) => {
        const isPainted = notes.marks.some(
          (mark) =>
            mark.kind === 'highlight' &&
            mark.book === book &&
            mark.chapter === chapter &&
            mark.verse === number,
        );
        return isPainted ? notes : toggleHighlight(notes, [place], [number], 'gold', Date.now());
      });
    }
    changeDiary((diary) => {
      const written =
        note === ''
          ? diary
          : addNote(diary, {
              id,
              kind: 'Note',
              date: writeNoteDate(today),
              text: `${about} : ${note}`,
            });
      return finishLectioDay(written, day, today);
    });
    router.dismissTo('/lectio');
  };
  const footer = (
    <PageFooter>
      <PillButton
        label={silence.isRunning ? 'Arrêter' : 'Commencer'}
        onPress={silence.isRunning ? silence.stop : silence.start}
        style={WIDE_BUTTON}
      />
      <PillButton isMain label="Terminer" onPress={finish} style={WIDE_BUTTON} />
    </PageFooter>
  );
  const words = silence.isOver
    ? 'Deo gratias.'
    : silence.isRunning
      ? 'Restez en silence'
      : 'Ne cherchez plus rien. Dieu est là.';
  return (
    <ScrollPage
      bottom="alone"
      header={<StepHeader step={3} onStep={(step) => onStage(toStage(step))} />}
      footer={footer}
    >
      <View style={styles.vigil}>
        <Engraving name="cierge" ink={VIGIL.soft} ratio={1.28} focus={[50, 30]} />
        <AppText
          type="count"
          family={FONT.display}
          numerals="lining"
          style={[styles.centered, { color: VIGIL.ink, fontSize: 46 * shape.fontScale }]}
        >
          {writeMinutes(silence.seconds)}
        </AppText>
        <AppText type="small" family={FONT.text} style={[styles.centered, { color: VIGIL.soft }]}>
          {words}
        </AppText>
      </View>
      <View style={styles.silences}>
        <Segments
          label="Silence"
          choices={SILENCES}
          value={lectio.silence}
          onChange={(minutes) => {
            silence.stop();
            changeDiary((diary) => setSilence(diary, minutes));
          }}
        />
      </View>
      {verse !== undefined && (
        <AppText type="ui" family={FONT.textItalic} style={styles.lastVerse}>
          {`« ${verse.text} »`}
        </AppText>
      )}
    </ScrollPage>
  );
}

const styles = StyleSheet.create({
  advice: { textAlign: 'center', paddingHorizontal: SPACE[5], paddingTop: SPACE[2] },
  before: { paddingTop: SPACE[4] },
  kept: {
    gap: SPACE[2],
    marginHorizontal: PAGE_MARGIN,
    marginBottom: SPACE[3],
    padding: SPACE[4],
    borderRadius: RADIUS.card,
  },
  keptLine: { flexDirection: 'row', alignItems: 'center', gap: SPACE[3] },
  grow: { flexGrow: 1, flexShrink: 1, flexBasis: 0 },
  folded: { paddingBottom: SPACE[4] },
  again: { alignItems: 'flex-start', paddingHorizontal: PAGE_MARGIN, paddingTop: SPACE[3] },
  note: { paddingHorizontal: PAGE_MARGIN + SPACE[1], paddingTop: SPACE[3], paddingBottom: SPACE[2] },
  vigil: {
    gap: SPACE[1],
    marginHorizontal: PAGE_MARGIN,
    marginTop: SPACE[2],
    paddingBottom: SPACE[5],
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: VIGIL.ground,
  },
  centered: { textAlign: 'center' },
  silences: { paddingHorizontal: PAGE_MARGIN, paddingTop: SPACE[4] },
  lastVerse: { textAlign: 'center', paddingHorizontal: SPACE[5], paddingTop: SPACE[4] },
});
