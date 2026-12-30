import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { SpokenStatus } from '../../accessibility/spoken-status';
import type { DiaryTrouble } from '../../companion/diary-store';
import { eraseDiary, openDiary, readDiaryTrouble, useDiaryTrouble } from '../../companion/use-diary';
import { FONT } from '../../theme/typography';
import { SPACE } from '../../theme/tokens';
import { AppText } from '../../ui/app-text';
import { say } from '../../ui/brief-notice';
import { NoticeCard } from '../../ui/notice-card';
import { PillButton } from '../../ui/pills';
import { DIARY_WORDS, START_AGAIN_ANSWERS, TROUBLE_NOTICES } from './diary-trouble-words';

const NOTICE_MS = 6000;

const sayRetried = () =>
  say(readDiaryTrouble() === null ? DIARY_WORDS.retried : DIARY_WORDS.notRetried, NOTICE_MS);

async function retry(): Promise<void> {
  await openDiary();
  sayRetried();
}

/**
 * Regarde encore une fois avant d'effacer : la panne qui faisait dire la clé « absente » a pu finir depuis. Tout ce qui n'est
 * plus « illisible » se garde, une panne franche comprise.
 */
async function startAgain(): Promise<void> {
  await openDiary();
  if (readDiaryTrouble() !== 'unreadable') return sayRetried();
  say(START_AGAIN_ANSWERS[await eraseDiary()], NOTICE_MS);
}

/** Ce qui s'efface ne revient pas : un second accord. */
const askStartAgain = () =>
  Alert.alert(DIARY_WORDS.askStartAgain, DIARY_WORDS.startAgainWarning, [
    { text: DIARY_WORDS.cancel, style: 'cancel' },
    { text: DIARY_WORDS.startAgain, style: 'destructive', onPress: () => void startAgain() },
  ]);

/**
 * En haut des écrans de l'examen et du cahier : ce qui n'est pas gardé, ou ne s'ouvre pas, et de quoi s'en sortir. Rien si
 * tout va. Un changement qui vient de manquer se dit déjà en bas de l'écran (`DiaryKeeper`) : la carte ne le redit pas.
 */
export function DiaryNotice() {
  const trouble = useDiaryTrouble();
  const notice = trouble === null ? null : TROUBLE_NOTICES[trouble];
  return (
    <>
      <SpokenStatus sentence={trouble === 'notKept' ? null : (notice?.text ?? null)} isNews>
        {notice !== null && (
          <NoticeCard title={notice.title}>
            <AppText type="ui" family={FONT.text}>
              {notice.text}
            </AppText>
          </NoticeCard>
        )}
      </SpokenStatus>
      {trouble !== null && <WayOut trouble={trouble} />}
    </>
  );
}

/**
 * Réessayer, toujours : un vieil Android dit parfois « absente » une clé qu'il a encore (ADR 0013, section 6). Repartir de
 * zéro ne vient qu'après. Une version plus récente l'a écrit : rien à faire ici.
 */
function WayOut({ trouble }: { readonly trouble: DiaryTrouble }) {
  const [isBusy, setBusy] = useState(false);
  if (trouble === 'newer') return null;
  const tryAgain = async () => {
    setBusy(true);
    await retry();
    setBusy(false);
  };
  return (
    <View style={styles.buttons}>
      <PillButton label={DIARY_WORDS.retry} isDisabled={isBusy} onPress={() => void tryAgain()} />
      {trouble === 'unreadable' && (
        <PillButton label={DIARY_WORDS.startAgain} isDisabled={isBusy} onPress={askStartAgain} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  buttons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACE[3],
    marginHorizontal: SPACE[5],
    marginTop: SPACE[3],
    marginBottom: SPACE[4],
  },
});
