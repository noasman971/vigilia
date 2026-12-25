import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import {
  computeNovenaStart,
  findLastDay,
  findNovenaDay,
  listFirstDays,
  MAX_NOVENAS,
  NOVENA_END,
  type Novena,
  type NovenaFeast,
} from '../../devotions/novena';
import { getPrayer, type PrayerId } from '../../devotions/prayer-catalogue';
import { StillThread } from '../../light/still-thread';
import { useEngine } from '../../liturgy/engine-context';
import { useTodayView } from '../../liturgy/use-today-view';
import { BackRim } from '../../navigation/back-rim';
import { SPACE } from '../../theme/tokens';
import { AppText } from '../../ui/app-text';
import { BottomSheet } from '../../ui/bottom-sheet';
import { Button, LinkButton } from '../../ui/button';
import { capitalize, formatLongDate } from '../../ui/liturgical-words';
import { BelowStatusBar, Screen, ScreenTitle, useThreadMargins } from '../../ui/screen';
import { Stepper } from '../../ui/stepper';
import { findNovenaFeast } from './novena-feasts';
import { FeastList } from './feast-list';
import { describeNearFeast, NOVENA_TEXTS, writeNovenaDate, writeNovenaDates } from './novena-words';
import { PrayerChecklist } from './prayer-checklist';
import { useFeastTitles, useNovenas } from './use-novenas';

type NovenaFormProps = {
  /** Jour choisi dans le calendrier, ou `null` : la fête se choisit ici. */
  readonly feastDate: string | null;
};

/** Nouvelle neuvaine : la fête, puis le premier jour et les prières. */
export function NovenaForm({ feastDate }: NovenaFormProps) {
  const { date: today, day } = useTodayView();
  const { novenas, save } = useNovenas();
  const engine = useEngine();
  const router = useRouter();
  const sides = useThreadMargins();
  // `undefined` : rien n'est choisi ; `null` : une neuvaine sans fête.
  const [feast, setFeast] = useState<NovenaFeast | null | undefined>(() =>
    feastDate === null ? undefined : (findNovenaFeast(engine, feastDate, today) ?? undefined),
  );
  const begin = (draft: Omit<Novena, 'id'>) => {
    const id = `n${Date.now()}`;
    save([...novenas, { id, ...draft }]);
    // À la place de ce formulaire : « Retour » mène à la liste des prières.
    router.replace({ pathname: '/neuvaine/[id]', params: { id } });
  };
  const isFull = novenas.length >= MAX_NOVENAS;
  return (
    <Screen>
      <StillThread color={day?.color?.color ?? null} />
      <BelowStatusBar>
        <ScrollView contentContainerStyle={styles.content}>
          <ScreenTitle>{NOVENA_TEXTS.newTitle}</ScreenTitle>
          <View style={[sides, styles.rows]}>
            {isFull && <AppText type="ui">{NOVENA_TEXTS.full}</AppText>}
            {!isFull && feast === undefined && (
              <FeastList
                today={today}
                onChoose={(date) =>
                  setFeast(date === null ? null : (findNovenaFeast(engine, date, today) ?? undefined))
                }
              />
            )}
            {!isFull && feast !== undefined && (
              <NovenaDraft
                key={feast?.date}
                feast={feast}
                today={today}
                onBegin={begin}
                onChangeFeast={() => setFeast(undefined)}
              />
            )}
          </View>
        </ScrollView>
      </BelowStatusBar>
      <BackRim />
    </Screen>
  );
}

type NovenaDraftProps = {
  readonly feast: NovenaFeast | null;
  readonly today: string;
  readonly onBegin: (draft: Omit<Novena, 'id'>) => void;
  readonly onChangeFeast: () => void;
};

/** Neuvaine à commencer : ses dates, ses prières. Une fête proche s'ouvre à son jour du moment, et l'écran le dit. */
function NovenaDraft({ feast, today, onBegin, onChangeFeast }: NovenaDraftProps) {
  const [firstDay, setFirstDay] = useState(() =>
    feast === null ? today : computeNovenaStart(feast.date, NOVENA_END),
  );
  const [prayers, setPrayers] = useState<readonly PrayerId[]>([]);
  const [isChoosing, setChoosing] = useState(false);
  const title = useFeastTitles()(feast);
  const progress = findNovenaDay({ firstDay }, today);
  const isNear = progress.kind === 'day' && progress.day > 1;
  return (
    <>
      <View>
        <AppText type="block" heading language={title === null ? 'fr' : 'la'}>
          {title ?? NOVENA_TEXTS.withoutFeast}
        </AppText>
        {feast !== null && <AppText type="ui">{formatLongDate(feast.date)}</AppText>}
        <LinkButton label={NOVENA_TEXTS.changeFeast} onPress={onChangeFeast} />
      </View>
      <AppText type="ui">{writeNovenaDates(firstDay, findLastDay(firstDay), today)}</AppText>
      {isNear && <AppText type="ui">{describeNearFeast(progress.day)}</AppText>}
      <Stepper
        label={NOVENA_TEXTS.firstDay}
        value={firstDay}
        choices={listFirstDays(feast?.date ?? null, today)}
        onChange={setFirstDay}
        formatValue={(date) => capitalize(writeNovenaDate(date, today))}
        lessLabel="Un jour plus tôt"
        moreLabel="Un jour plus tard"
      />
      {feast !== null && (
        <AppText type="small" tone="inkSoft">
          {NOVENA_TEXTS.end}
        </AppText>
      )}
      <View style={styles.prayers}>
        <AppText type="block" heading>
          {NOVENA_TEXTS.prayers}
        </AppText>
        <AppText type="ui">
          {prayers.length === 0 ? NOVENA_TEXTS.noPrayer : prayers.map((id) => getPrayer(id).title).join(', ')}
        </AppText>
        <Button label={NOVENA_TEXTS.choosePrayers} onPress={() => setChoosing(true)} style={styles.start} />
        <AppText type="small" tone="inkSoft">
          {NOVENA_TEXTS.noText}
        </AppText>
      </View>
      <Button label={NOVENA_TEXTS.begin} onPress={() => onBegin({ feast, firstDay, prayers })} />
      <BottomSheet
        visible={isChoosing}
        title={NOVENA_TEXTS.prayers}
        variant="tall"
        onClose={() => setChoosing(false)}
      >
        <PrayerChecklist chosen={prayers} onChange={setPrayers} />
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: SPACE[8] },
  rows: { gap: SPACE[4] },
  prayers: { gap: SPACE[2] },
  start: { alignSelf: 'flex-start' },
});
