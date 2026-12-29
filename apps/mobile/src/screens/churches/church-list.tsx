import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { measureDistance, writeDistance } from '../../churches/church-geometry';
import { writeSurveyDate } from '../../churches/church-times';
import type { Church, Place } from '../../churches/church-types';
import { describeRite } from '../../churches/communities';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE, STROKE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { PageText, SectionTitle } from '../../ui/page';
import { PillButton } from '../../ui/pills';
import { Touchable } from '../../ui/touchable';
import { CHURCH_MARK_SIDE, ChurchMark, type ChurchMarkKind } from './church-mark';
import { writeShownCount } from './filter-words';
import type { Visit } from './map-visits';

/** Églises montrées d'abord, puis à chaque « Afficher de plus ». */
export const PAGE = 20;
const FEW_INDICATIONS = 6;
const LONGEST_INDICATION = 88;
/** Une église sans horaire connu, dans la liste, la fiche et la proposition. */
export const ASK_THERE = 'Heures de confession à demander sur place';

type VisitListProps = {
  readonly visits: readonly Visit[];
  readonly shownCount: number;
  /** Jour des horaires de Confessio. */
  readonly timesDate: string;
  readonly onMore: () => void;
};

/** D'où viennent les heures de la liste, quand un relevé les donne toutes le même jour. */
const listSurveyDates = (visits: readonly Visit[], timesDate: string): readonly string[] =>
  ['c', 'm'].flatMap((source) => {
    const timed = visits.find(({ church }) => church.source === source);
    return timed === undefined ? [] : [`${writeSurveyDate(timed.church, timesDate)}.`];
  });

/** Les églises qui ont une heure, de la plus proche à la plus loin. */
export function VisitList({ visits, shownCount, timesDate, onMore }: VisitListProps) {
  const dates = listSurveyDates(visits, timesDate);
  return (
    <>
      {dates.length > 0 && <PageText isSoft>{dates.join(' ')}</PageText>}
      {visits.slice(0, shownCount).map((visit) => (
        <ChurchRow
          key={visit.shownId}
          church={visit.church}
          kind={visit.isNow ? 'now' : 'timed'}
          when={visit.when}
          details={describeVisit(visit)}
          distance={visit.distance}
        />
      ))}
      <MoreButton count={visits.length - shownCount} onMore={onMore} />
    </>
  );
}

type MoreButtonProps = { readonly count: number; readonly onMore: () => void };

function MoreButton({ count, onMore }: MoreButtonProps) {
  if (count <= 0) return null;
  return (
    <View style={styles.more}>
      <PillButton label={`Afficher ${Math.min(PAGE, count)} de plus`} onPress={onMore} />
    </View>
  );
}

const shorten = (words: string): string =>
  words.length > LONGEST_INDICATION + 2
    ? `${words.slice(0, LONGEST_INDICATION).replace(/\s\S*$/u, '')}…`
    : words;

/** Mots de l'annuaire, avec ce dont ils parlent : seuls, ils passeraient pour l'heure d'une messe. */
export const writeIndication = ({ indication }: Church): string =>
  indication === undefined ? `${ASK_THERE}.` : `Confession : ${shorten(indication)}`;

/** Ce qu'il faut savoir d'une heure. */
function describeVisit({ church, slot, isOld }: Visit): readonly string[] {
  const age = church.verified
    ? `Pas vérifié depuis ${church.verified.slice(0, 4)}`
    : 'Date de vérification inconnue';
  return [slot[3] ?? '', isOld ? age : ''];
}

type ChurchRowProps = {
  readonly church: Church;
  /** Son signe, le même que sur la carte. */
  readonly kind: ChurchMarkKind;
  readonly when?: string;
  /** Sous l'heure ; une ligne vide ne se montre pas. */
  readonly details: readonly string[];
  readonly distance: number;
};

/** Une église de la liste : son signe sur la carte, qui y célèbre, sa prochaine heure, sa distance. */
function ChurchRow({ church, kind, when, details, distance }: ChurchRowProps) {
  const router = useRouter();
  const { colors } = useAppTheme();
  const rite = describeRite(church);
  return (
    <Touchable
      onPress={() => router.navigate({ pathname: '/eglise/[id]', params: { id: church.id } })}
      style={[styles.row, { borderColor: colors.hairline }]}
    >
      <View style={styles.mark}>
        <ChurchMark kind={kind} />
      </View>
      <View style={styles.words}>
        <AppText type="label">{church.name}</AppText>
        {[church.town, rite]
          .filter((words) => words !== '')
          .map((words) => (
            <AppText key={words} type="ui" family={FONT.text}>
              {words}
            </AppText>
          ))}
        {when !== undefined && (
          <AppText type="ui" family={FONT.textMedium} tone="rubric">
            {when}
          </AppText>
        )}
        {details
          .filter((words) => words !== '')
          .map((words) => (
            <AppText key={words} type="small" family={FONT.text} tone="inkSoft">
              {words}
            </AppText>
          ))}
      </View>
      <AppText type="small" family={FONT.text} tone="inkSoft">
        {writeDistance(distance)}
      </AppText>
    </Touchable>
  );
}

type SilentListProps = {
  /** Églises montrées sans heure connue, de la plus proche à la plus loin. */
  readonly churches: readonly Church[];
  readonly place: Place;
  readonly shownCount: number;
  readonly onMore: () => void;
};

/** Vrai : l'annuaire de cette église donne des mots, sans heure fixe. */
const hasOnlyWords = ({ indication, rules }: Church): boolean =>
  indication !== undefined && rules?.length === 0;

/** Églises sans heure connue : d'abord celles dont l'annuaire dit quelque chose. */
export function SilentList({ churches, place, shownCount, onMore }: SilentListProps) {
  const spoken = churches.filter(hasOnlyWords);
  const mute = churches.filter((church) => !hasOnlyWords(church));
  const words = spoken.length > 1 ? `${spoken.length} églises donnent` : 'Une église donne';
  const row = (church: Church, details: readonly string[]) => (
    <ChurchRow
      key={church.id}
      {...{ church, details }}
      kind="silent"
      distance={measureDistance(church, place)}
    />
  );
  return (
    <>
      {spoken.length > 0 && (
        <>
          <SectionTitle>Confessions sans heure fixe</SectionTitle>
          <PageText isSoft>{`${words} seulement une indication. Appelez avant de partir.`}</PageText>
          {spoken
            .slice(0, shownCount > PAGE ? undefined : FEW_INDICATIONS)
            .map((church) => row(church, [writeIndication(church)]))}
        </>
      )}
      {mute.length > 0 && (
        <>
          <SectionTitle>{`${writeShownCount(mute.length)} sans heure connue`}</SectionTitle>
          <PageText isSoft>{`${ASK_THERE}.`}</PageText>
          {mute.slice(0, shownCount).map((church) => row(church, []))}
          <MoreButton count={mute.length - shownCount} onMore={onMore} />
        </>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  more: { flexDirection: 'row', paddingHorizontal: SPACE[5], paddingTop: SPACE[4] },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'flex-start',
    gap: SPACE[3],
    marginHorizontal: SPACE[5],
    paddingVertical: SPACE[3],
    borderBottomWidth: STROKE.hair,
  },
  mark: { width: CHURCH_MARK_SIDE },
  words: { flex: 1, gap: 2 },
});
