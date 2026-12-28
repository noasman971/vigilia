import { useRouter } from 'expo-router';
import { Fragment, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { finishConfession, removeFault } from '../../companion/diary';
import { isDiaryClosed } from '../../companion/diary-store';
import { PrayerWords } from '../../companion/prayer-words';
import { findPrayer } from '../../companion/texts';
import { changeDiary, useDiary, useDiaryTrouble } from '../../companion/use-diary';
import { useDevotions, useExamination } from '../../companion/use-texts';
import { useToday } from '../../liturgy/use-today';
import { SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { BottomSheet } from '../../ui/bottom-sheet';
import { ButtonLine, WIDE_BUTTON } from '../../ui/button-line';
import { EmptyCard, NoticeCard } from '../../ui/notice-card';
import { PageHeader, PageText, ScrollPage, SectionTitle } from '../../ui/page';
import { PillButton, RoundButton } from '../../ui/pills';
import { Row, RowGroup } from '../../ui/rows';
import { useChurchDirectory } from '../churches/use-churches';
import { DiaryNotice } from './diary-notice';
import { FaultCount } from './fault-count';
import { listFaults, shortenWords, type CheckedFault } from './fault-words';
import { PageFooter } from './page-footer';
import { removeBackupCopies } from './remove-backup-copies';

/** « Ma liste » : ce que le lecteur a coché, les fautes graves d'abord. */
export function FaultsScreen() {
  const router = useRouter();
  const hasChurches = useChurchDirectory() !== null;
  const [isAsking, setAsking] = useState(false);
  const faults = listFaults(useExamination(), useDiary().faults);
  const contrition = findPrayer(useDevotions(), 'contr');
  // La liste gardée ne se voit pas : ni « vide », ni à effacer sans l'avoir relue.
  const isClosed = isDiaryClosed(useDiaryTrouble());
  if (faults.length === 0) {
    return (
      <ScrollPage bottom="alone" header={<PageHeader title="Ma liste" />}>
        <DiaryNotice />
        {!isClosed && (
          <EmptyCard>Votre liste est vide. Ce que vous cochez pendant l’examen s’inscrit ici.</EmptyCard>
        )}
        <ButtonLine>
          <PillButton
            isMain
            label="Examiner ma conscience"
            onPress={() => router.navigate('/examen')}
            style={WIDE_BUTTON}
          />
        </ButtonLine>
      </ScrollPage>
    );
  }
  const footer = (
    <PageFooter>
      <PillButton
        isMain
        label="Je me suis confessé"
        isDisabled={isClosed}
        onPress={() => setAsking(true)}
        style={WIDE_BUTTON}
      />
    </PageFooter>
  );
  return (
    <>
      <ScrollPage bottom="alone" header={<PageHeader title="Ma liste" />} footer={footer}>
        <DiaryNotice />
        <FaultGroup
          title="À dire en premier"
          text="Matière grave. Dites le nombre de fois, même approximatif."
          faults={faults.filter(({ isGrave }) => isGrave)}
        />
        <FaultGroup
          title="Ensuite"
          text="Les autres fautes."
          faults={faults.filter(({ isGrave }) => !isGrave)}
        />
        <NoticeCard title="Avant d’entrer">
          <AppText type="ui" family={FONT.text}>
            Arrêtez-vous un instant. Regrettez vos péchés et décidez de les éviter.
          </AppText>
          {contrition !== null && <PrayerWords text={contrition.french} />}
        </NoticeCard>
        <View style={styles.links}>
          <RowGroup>
            <Row title="Se confesser pas à pas" onPress={() => router.navigate('/examen/guide')} />
            {hasChurches && <Row title="Trouver un prêtre" onPress={() => router.navigate('/eglises')} />}
          </RowGroup>
        </View>
      </ScrollPage>
      <EraseSheet visible={isAsking} onClose={() => setAsking(false)} />
    </>
  );
}

type FaultGroupProps = {
  readonly title: string;
  readonly text: string;
  readonly faults: readonly CheckedFault[];
};

function FaultGroup({ title, text, faults }: FaultGroupProps) {
  if (faults.length === 0) return null;
  return (
    <Fragment>
      <SectionTitle>{title}</SectionTitle>
      <View style={styles.text}>
        <PageText isSoft>{text}</PageText>
      </View>
      <RowGroup>
        {faults.map((fault) => (
          <View key={fault.id}>
            <View style={styles.fault}>
              <AppText type="ui" family={FONT.text} style={styles.grow}>
                {fault.text}
              </AppText>
              <RoundButton
                icon="close"
                label={`Retirer : ${shortenWords(fault.text)}`}
                onPress={() => changeDiary((diary) => removeFault(diary, fault))}
              />
            </View>
            <View style={styles.count}>
              <FaultCount fault={fault} />
            </View>
          </View>
        ))}
      </RowGroup>
    </Fragment>
  );
}

/** La liste ne s'efface qu'après un second accord : elle ne revient pas. */
function EraseSheet({ visible, onClose }: { readonly visible: boolean; readonly onClose: () => void }) {
  const router = useRouter();
  const hasThanks = findPrayer(useDevotions(), 'apresconf') !== null;
  const today = useToday();
  const erase = () => {
    if (!changeDiary((diary) => finishConfession(diary, today))) return;
    removeBackupCopies();
    onClose();
    router.dismissTo('/confession');
    if (hasThanks) router.push({ pathname: '/oraison/[id]', params: { id: 'apresconf' } });
  };
  return (
    <BottomSheet visible={visible} title="Effacer ma liste ?" variant="tall" onClose={onClose}>
      <AppText type="ui" family={FONT.text}>
        Vos fautes seront effacées pour de bon, et la date du jour retenue. Votre cahier reste.
      </AppText>
      <View style={styles.buttons}>
        <PillButton label="Annuler" onPress={onClose} style={WIDE_BUTTON} />
        <PillButton isMain label="Effacer" onPress={erase} style={WIDE_BUTTON} />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  text: { marginTop: -SPACE[2], paddingBottom: SPACE[3] },
  fault: { flexDirection: 'row', alignItems: 'center', gap: SPACE[2], paddingTop: SPACE[1] },
  grow: { flexGrow: 1, flexShrink: 1, flexBasis: 0 },
  count: { marginLeft: -36 },
  links: { paddingTop: SPACE[4] },
  buttons: { flexDirection: 'row', gap: SPACE[3], paddingTop: SPACE[4] },
});
