import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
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
import { useEngine } from '../../liturgy/engine-context';
import { useToday } from '../../liturgy/use-today';
import { SPACE } from '../../theme/tokens';
import { AppText } from '../../ui/app-text';
import { BottomSheet } from '../../ui/bottom-sheet';
import { LinkButton } from '../../ui/button';
import { capitalize, formatLongDate } from '../../ui/liturgical-words';
import { PageHeader, PageText, ScrollPage } from '../../ui/page';
import { PillButton } from '../../ui/pills';
import { Stepper } from '../../ui/stepper';
import { findNovenaFeast } from './novena-feasts';
import { FeastList } from './feast-list';
import { describeNearFeast, NOVENA_TEXTS, writeNovenaDate, writeNovenaDates } from './novena-words';
import { PrayerChecklist } from './prayer-checklist';
import { SaveFailure, useSaveFailures } from './save-failure';
import { useFeastTitles, useNovenas } from './use-novenas';

type NovenaFormProps = {
  /** Jour choisi dans le calendrier, ou `null` : la fête se choisit ici. */
  readonly feastDate: string | null;
};

/** Nouvelle neuvaine : la fête, puis le premier jour et les prières. */
export function NovenaForm({ feastDate }: NovenaFormProps) {
  const today = useToday();
  const { novenas, save } = useNovenas();
  const engine = useEngine();
  const router = useRouter();
  // `undefined` : rien n'est choisi ; `null` : une neuvaine sans fête.
  const [feast, setFeast] = useState<NovenaFeast | null | undefined>(() =>
    feastDate === null ? undefined : (findNovenaFeast(engine, feastDate, today) ?? undefined),
  );
  const begin = (draft: Omit<Novena, 'id'>) => {
    const id = `n${Date.now()}`;
    // Pas gardée, sa page ne la trouverait pas : on reste ici, avec le brouillon, qui le dit.
    if (!save([...novenas, { id, ...draft }])) return false;
    // À la place de ce formulaire : « Retour » mène à la liste des prières.
    router.replace({ pathname: '/neuvaine/[id]', params: { id } });
    return true;
  };
  const isFull = novenas.length >= MAX_NOVENAS;
  return (
    <ScrollPage bottom="alone" header={<PageHeader title={NOVENA_TEXTS.newTitle} />}>
      {isFull && <PageText>{NOVENA_TEXTS.full}</PageText>}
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
    </ScrollPage>
  );
}

type NovenaDraftProps = {
  readonly feast: NovenaFeast | null;
  readonly today: string;
  /** Rend faux si le téléphone n'a pas gardé la neuvaine. */
  readonly onBegin: (draft: Omit<Novena, 'id'>) => boolean;
  readonly onChangeFeast: () => void;
};

/** Neuvaine à commencer : ses dates, ses prières. Une fête proche s'ouvre à son jour du moment, et l'écran le dit. */
function NovenaDraft({ feast, today, onBegin, onChangeFeast }: NovenaDraftProps) {
  const usualFirstDay = feast === null ? today : computeNovenaStart(feast.date, NOVENA_END);
  const [chosenFirstDay, setFirstDay] = useState(usualFirstDay);
  const firstDays = listFirstDays(feast?.date ?? null, today);
  // Minuit passé, le jour choisi peut ne plus être au choix : la neuvaine partirait de la veille.
  const firstDay = firstDays.includes(chosenFirstDay) ? chosenFirstDay : firstDays[0];
  const [prayers, setPrayers] = useState<readonly PrayerId[]>([]);
  const [isChoosing, setChoosing] = useState(false);
  const failures = useSaveFailures();
  const title = useFeastTitles()(feast);
  const progress = findNovenaDay({ firstDay }, today);
  const isNear = progress.kind === 'day' && progress.day > 1;
  return (
    <View style={styles.draft}>
      <View>
        <AppText type="block" heading language={title === null ? 'fr' : 'la'}>
          {title ?? NOVENA_TEXTS.withoutFeast}
        </AppText>
        {feast !== null && <AppText type="ui">{formatLongDate(feast.date)}</AppText>}
        <LinkButton label={NOVENA_TEXTS.changeFeast} onPress={onChangeFeast} />
      </View>
      <AppText type="ui">{writeNovenaDates(firstDay, findLastDay(firstDay), today)}</AppText>
      {isNear && <AppText type="ui">{describeNearFeast(progress.day)}</AppText>}
      <View style={styles.setting}>
        <AppText type="label">{NOVENA_TEXTS.firstDay}</AppText>
        <Stepper
          label={NOVENA_TEXTS.firstDay}
          value={firstDay}
          choices={firstDays}
          onChange={setFirstDay}
          formatValue={(date) => capitalize(writeNovenaDate(date, today))}
          lessLabel="Un jour plus tôt"
          moreLabel="Un jour plus tard"
        />
      </View>
      {feast !== null && firstDay === usualFirstDay && (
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
        <PillButton
          label={NOVENA_TEXTS.choosePrayers}
          onPress={() => setChoosing(true)}
          style={styles.start}
        />
      </View>
      <PillButton
        isMain
        label={NOVENA_TEXTS.begin}
        onPress={() => failures.report(onBegin({ feast, firstDay, prayers, reminder: null }))}
      />
      <SaveFailure count={failures.count} />
      <BottomSheet
        visible={isChoosing}
        title={NOVENA_TEXTS.prayers}
        variant="tall"
        onClose={() => setChoosing(false)}
      >
        <PrayerChecklist chosen={prayers} onChange={setPrayers} />
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  draft: { gap: SPACE[4], paddingHorizontal: SPACE[5] },
  setting: { gap: SPACE[2] },
  prayers: { gap: SPACE[2] },
  start: { alignSelf: 'flex-start' },
});
