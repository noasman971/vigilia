import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { findNovenaDay, moveNovenaToDay, NOVENA_LENGTH, type Novena } from '../../devotions/novena';
import { SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { BottomSheet } from '../../ui/bottom-sheet';
import { Button } from '../../ui/button';
import { Stepper } from '../../ui/stepper';
import { nameNovenaDay, NOVENA_TEXTS } from './novena-words';
import { PrayerChecklist } from './prayer-checklist';
import { SaveFailure, useSaveFailures } from './save-failure';

const DAYS = Array.from({ length: NOVENA_LENGTH }, (_, index) => index + 1);

type NovenaSheetProps = {
  readonly visible: boolean;
  readonly novena: Novena;
  readonly today: string;
  /** Rend faux si le téléphone n'a pas gardé le changement ; `onStop`, s'il n'a pas effacé la neuvaine. */
  readonly onChange: (novena: Novena) => boolean;
  readonly onStop: () => boolean;
  readonly onClose: () => void;
};

/** Changer une neuvaine : le jour d'aujourd'hui, les prières, ou l'arrêter, après confirmation. */
export function NovenaSheet({ visible, novena, today, onChange, onStop, onClose }: NovenaSheetProps) {
  const [isAsking, setAsking] = useState(false);
  const failures = useSaveFailures();
  const progress = findNovenaDay(novena, today);
  const change = (next: Novena) => failures.report(onChange(next));
  const moveTo = (day: number) => change(moveNovenaToDay(novena, day, today));
  const close = () => {
    setAsking(false);
    failures.forget();
    onClose();
  };
  return (
    <BottomSheet visible={visible} title={NOVENA_TEXTS.title} variant="tall" onClose={close}>
      <View style={styles.rows}>
        {progress.kind === 'day' ? (
          <>
            <AppText type="ui" family={FONT.textSemiBold}>
              {NOVENA_TEXTS.day}
            </AppText>
            <Stepper
              label={NOVENA_TEXTS.day}
              value={progress.day}
              choices={DAYS}
              onChange={moveTo}
              formatValue={nameNovenaDay}
              lessLabel="Un jour avant"
              moreLabel="Un jour après"
            />
          </>
        ) : (
          <Button label={NOVENA_TEXTS.beginToday} onPress={() => moveTo(1)} style={styles.start} />
        )}
        {isAsking ? (
          <>
            <AppText type="ui">{NOVENA_TEXTS.stopQuestion}</AppText>
            <Button
              label={NOVENA_TEXTS.stopAnswer}
              onPress={() => failures.report(onStop())}
              style={styles.start}
            />
          </>
        ) : (
          <Button label={NOVENA_TEXTS.stop} onPress={() => setAsking(true)} style={styles.start} />
        )}
        <SaveFailure count={failures.count} />
      </View>
      <AppText type="block" heading style={styles.prayers}>
        {NOVENA_TEXTS.prayers}
      </AppText>
      <PrayerChecklist chosen={novena.prayers} onChange={(prayers) => change({ ...novena, prayers })} />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  rows: { gap: SPACE[3] },
  start: { alignSelf: 'flex-start' },
  prayers: { marginTop: SPACE[6] },
});
