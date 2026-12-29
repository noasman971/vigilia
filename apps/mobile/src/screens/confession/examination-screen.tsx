import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { addOwnFault, checkFault, countFaults, MAX_NOTE, removeFault } from '../../companion/diary';
import { PrayerWords } from '../../companion/prayer-words';
import { findPrayer, type Examination, type ExaminationSection } from '../../companion/texts';
import { changeDiary, useDiary } from '../../companion/use-diary';
import { useDevotions, useExamination } from '../../companion/use-texts';
import { SPACE } from '../../theme/tokens';
import { useSectionGround } from '../../theme/use-ground';
import { AppText } from '../../ui/app-text';
import { FONT } from '../../theme/typography';
import { BottomSheet } from '../../ui/bottom-sheet';
import { ButtonLine, WIDE_BUTTON } from '../../ui/button-line';
import { CheckLine } from '../../ui/check-line';
import { Fold } from '../../ui/fold';
import { PageHeader, PageText, ScrollPage, SectionTitle } from '../../ui/page';
import { PictureFigure } from '../../ui/picture-cards';
import { PillButton, RoundButton } from '../../ui/pills';
import { RowGroup } from '../../ui/rows';
import { InputField } from '../me/input-field';
import { DiaryNotice } from './diary-notice';
import { FaultCount } from './fault-count';
import { countWords, listFaults, MATTER_NAMES, writeQuestionId, type CheckedFault } from './fault-words';
import { PageFooter } from './page-footer';

const INTRODUCTION =
  'Mettez-vous en présence de Dieu, puis ouvrez chaque partie et cochez ce que vous avez à confesser.';
const MATTER_NOTE =
  '« Grave », « légère » et « selon le cas » décrivent la matière habituelle de la faute. Un péché n’est mortel que si la matière est grave et si l’on agit en sachant et en voulant pleinement. En cas de doute, demandez au prêtre.';

/** Examen de conscience : les questions, par partie ; ce qui est coché va dans la liste. */
export function ExaminationScreen() {
  const examination = useExamination();
  if (examination === null) return <MissingExamination />;
  return <ExaminationPage examination={examination} />;
}

function MissingExamination() {
  return (
    <ScrollPage bottom="alone" header={<PageHeader title="Examen de conscience" />}>
      <PageText>L’examen de conscience n’est pas dans cette version de l’app.</PageText>
    </ScrollPage>
  );
}

function ExaminationPage({ examination }: { readonly examination: Examination }) {
  const router = useRouter();
  const diary = useDiary();
  const before = findPrayer(useDevotions(), 'avantconf');
  const { ink } = useSectionGround('purple');
  const [sheet, setSheet] = useState<'counsels' | 'own' | null>(null);
  const count = countFaults(diary);
  const checked = new Map(listFaults(examination, diary.faults).map((fault) => [fault.place, fault]));
  const header = (
    <PageHeader title="Examen de conscience">
      <RoundButton icon="banner" label="Pour bien se confesser" onPress={() => setSheet('counsels')} />
    </PageHeader>
  );
  const footer = (
    <PageFooter>
      <PillButton
        isMain
        label={count === 0 ? 'Voir ma liste' : `Voir ma liste (${count})`}
        onPress={() => router.navigate('/examen/liste')}
        style={WIDE_BUTTON}
      />
    </PageFooter>
  );
  return (
    <>
      <ScrollPage bottom="alone" header={header} footer={footer}>
        <DiaryNotice />
        <PictureFigure gravure="beichte" ink={ink} />
        <PageText>{INTRODUCTION}</PageText>
        {before !== null && (
          <View style={styles.prayer}>
            <RowGroup>
              <Fold title="Prière avant l’examen">
                <View style={styles.words}>
                  <PrayerWords text={before.french} />
                </View>
              </Fold>
            </RowGroup>
          </View>
        )}
        <PageText isSoft>{MATTER_NOTE}</PageText>
        {examination.parts.map(({ title, text, sections }) => (
          <View key={title}>
            <SectionTitle>{title}</SectionTitle>
            <View style={styles.partText}>
              <PageText isSoft>{text}</PageText>
            </View>
            <RowGroup>
              {sections.map((section) => (
                <Questions key={section.id} section={section} checked={checked} />
              ))}
            </RowGroup>
          </View>
        ))}
        <ButtonLine>
          <PillButton label="Ajouter une autre faute" onPress={() => setSheet('own')} style={WIDE_BUTTON} />
        </ButtonLine>
      </ScrollPage>
      <CounselsSheet
        visible={sheet === 'counsels'}
        counsels={examination.counsels}
        onClose={() => setSheet(null)}
      />
      <OwnFaultSheet visible={sheet === 'own'} onClose={() => setSheet(null)} />
    </>
  );
}

type QuestionsProps = {
  readonly section: ExaminationSection;
  /** Fautes cochées, par place de leur question dans cet examen ; `null` : il ne l'a plus. */
  readonly checked: ReadonlyMap<string | null, CheckedFault>;
};

function Questions({ section, checked }: QuestionsProps) {
  const { id: sectionId, mark, title, questions } = section;
  const count = questions.filter((_, index) => checked.has(writeQuestionId(sectionId, index))).length;
  return (
    <Fold
      title={title}
      mark={mark}
      isMarked={count > 0}
      text={count === 0 ? undefined : countWords(count, 'point')}
    >
      {questions.map(({ matter, text }, index) => {
        const id = writeQuestionId(sectionId, index);
        const fault = checked.get(id);
        const change = fault === undefined ? checkFault : removeFault;
        return (
          <View key={id}>
            <CheckLine
              label={text}
              text={MATTER_NAMES[matter]}
              isChecked={fault !== undefined}
              onPress={() => changeDiary((current) => change(current, fault ?? { id, question: text }))}
            />
            {fault !== undefined && <FaultCount fault={fault} />}
          </View>
        );
      })}
    </Fold>
  );
}

type SheetProps = { readonly visible: boolean; readonly onClose: () => void };

/** « Pour bien se confesser ». */
function CounselsSheet({
  visible,
  counsels,
  onClose,
}: SheetProps & { readonly counsels: Examination['counsels'] }) {
  return (
    <BottomSheet visible={visible} title="Pour bien se confesser" variant="tall" onClose={onClose}>
      <View style={styles.counsels}>
        {counsels.map(({ title, text }, index) => (
          <View key={title} style={styles.counsel}>
            <AppText type="label" tone="rubric">
              {`${index + 1}.`}
            </AppText>
            <View style={styles.grow}>
              <AppText type="ui" family={FONT.textSemiBold}>
                {title}
              </AppText>
              <AppText type="ui" family={FONT.text}>
                {text}
              </AppText>
            </View>
          </View>
        ))}
      </View>
    </BottomSheet>
  );
}

function OwnFaultSheet({ visible, onClose }: SheetProps) {
  const [text, setText] = useState('');
  const add = () => {
    const id = `x.${Date.now()}`;
    // Refusée, la faute reste dans son champ.
    if (!changeDiary((diary) => addOwnFault(diary, id, text))) return;
    setText('');
    onClose();
  };
  return (
    <BottomSheet visible={visible} title="Une autre faute" variant="full" onClose={onClose}>
      <View style={styles.counsels}>
        <InputField
          label="Avec vos mots"
          value={text}
          onChange={setText}
          maxLength={MAX_NOTE}
          isMultiline
          isSecret
        />
        <PillButton label="Ajouter à ma liste" isMain isDisabled={text.trim() === ''} onPress={add} />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  prayer: { paddingVertical: SPACE[4] },
  words: { paddingBottom: SPACE[4] },
  partText: { marginTop: -SPACE[2], paddingBottom: SPACE[3] },
  counsels: { gap: SPACE[4] },
  counsel: { flexDirection: 'row', gap: SPACE[3] },
  grow: { flexGrow: 1, flexShrink: 1, flexBasis: 0 },
});
