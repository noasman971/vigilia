import { useRouter } from 'expo-router';
import { useId, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { addNote, finishLectioDay, MAX_NOTE, setLectioStep, writeLectioNote } from '../../companion/diary';
import type { ReadingPlan } from '../../companion/lectio-plan';
import { PrayerWords } from '../../companion/prayer-words';
import { findPrayer } from '../../companion/texts';
import { changeDiary, useDiary } from '../../companion/use-diary';
import { useDevotions, useLectioPlan } from '../../companion/use-texts';
import { useLibrary } from '../../library/library-context';
import type { Book } from '../../library/library-types';
import { useToday } from '../../liturgy/use-today';
import { useLightCandle } from '../../personal/use-personal';
import { useScreenAwake } from '../../reading/use-screen-awake';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { useSharedButton, WIDE_BUTTON } from '../../ui/button-line';
import { EmptyCard } from '../../ui/notice-card';
import { NumberedSteps } from '../../ui/numbered-steps';
import { PAGE_MARGIN, PageHeader, PageText, ScrollPage, SectionTitle } from '../../ui/page';
import { PillButton } from '../../ui/pills';
import { RowGroup } from '../../ui/rows';
import { CommentarySheet } from '../bible/commentary-sheet';
import { formatReference } from '../bible/reference';
import { writeNoteDate } from '../confession/note-date';
import { PageFooter } from '../confession/page-footer';
import { InputField } from '../me/input-field';
import { highlightVerses } from './highlight-verses';
import { LectioChapter } from './lectio-chapter';
import {
  LECTIO_STEPS,
  MEDITATION_QUESTIONS,
  nameOldPassages,
  namePassage,
  readKeptVerse,
  readLectioDay,
  type LectioDay,
} from './lectio-words';
import { PrayerFold } from './prayer-fold';
import { StepHeader } from './step-header';
import { useFindBook, usePlanAddress } from './use-lectio';
import { useSilence } from './use-silence';
import { Vigil } from './vigil';

/** Lire se fait en deux pages : l'Ancien Testament, puis le Nouveau. */
const STAGE = { old: 0, new: 1, meditate: 2, pray: 3, contemplate: 4 } as const;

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
  return (
    <ScrollPage
      bottom="alone"
      header={<StepHeader names={LECTIO_STEPS} step={0} onStep={(step) => onStage(toStage(step))} />}
      footer={footer}
    >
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
    </ScrollPage>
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
            <PrayerWords text={`« ${found.text} »`} />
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

function MeditateStage({ plan, day, passage, onStage, onComment }: StageProps) {
  const { lectio } = useDiary();
  const findBook = useFindBook();
  const count = (lectio.kept[day] ?? []).length;
  const footer = (
    <PageFooter>
      <PillButton isMain label="Prier" onPress={() => onStage(STAGE.pray)} style={WIDE_BUTTON} />
    </PageFooter>
  );
  return (
    <ScrollPage
      bottom="alone"
      header={<StepHeader names={LECTIO_STEPS} step={1} onStep={(step) => onStage(toStage(step))} />}
      footer={footer}
    >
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
      <NumberedSteps steps={MEDITATION_QUESTIONS} />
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
    </ScrollPage>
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
      header={<StepHeader names={LECTIO_STEPS} step={2} onStep={(step) => onStage(toStage(step))} />}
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
  const planAddress = usePlanAddress();
  const today = useToday();
  const { lectio } = useDiary();
  const library = useLibrary();
  const findBook = useFindBook();
  const silence = useSilence(lectio.silence);
  const button = useSharedButton();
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
    highlightVerses(plan.bible, kept);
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
    router.dismissTo(planAddress);
  };
  const footer = (
    <PageFooter>
      <PillButton
        label={silence.isRunning ? 'Arrêter' : 'Commencer'}
        onPress={silence.isRunning ? silence.stop : silence.start}
        style={button}
      />
      <PillButton isMain label="Terminer" onPress={finish} style={button} />
    </PageFooter>
  );
  return (
    <ScrollPage
      bottom="alone"
      header={<StepHeader names={LECTIO_STEPS} step={3} onStep={(step) => onStage(toStage(step))} />}
      footer={footer}
    >
      <Vigil silence={silence} minutes={lectio.silence} />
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
  again: { alignItems: 'flex-start', paddingHorizontal: PAGE_MARGIN, paddingTop: SPACE[3] },
  note: { paddingHorizontal: PAGE_MARGIN + SPACE[1], paddingTop: SPACE[3], paddingBottom: SPACE[2] },
  lastVerse: { textAlign: 'center', paddingHorizontal: SPACE[5], paddingTop: SPACE[4] },
});
