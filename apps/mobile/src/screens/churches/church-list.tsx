import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { measureDistance, writeDistance } from '../../churches/church-geometry';
import { writeSurveyDate } from '../../churches/church-times';
import type { Church, Place } from '../../churches/church-types';
import { describeRite } from '../../churches/communities';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE, STROKE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { PAGE_MARGIN, PageText, SectionTitle } from '../../ui/page';
import { PillButton } from '../../ui/pills';
import { Touchable } from '../../ui/touchable';
import { countWords } from '../confession/fault-words';
import type { Visit } from './map-visits';

/** Églises montrées d'abord, puis à chaque « Afficher de plus ». */
export const PAGE = 20;
const FEW_INDICATIONS = 6;
const LONGEST_INDICATION = 88;
/** Une église sans horaire connu, dans la liste, la fiche et la proposition. */
export const ASK_THERE = 'Heures de confession à demander sur place';
/** Une église dont le site annonce les confessions, sans que l'app ait su en lire les heures. */
export const ON_SITE = 'Les confessions sont annoncées sur le site de la paroisse';

type VisitListProps = {
  readonly visits: readonly Visit[];
  readonly chosenId: string | null;
  readonly day: number | null;
  readonly onlyTraditional: boolean;
  readonly shownCount: number;
  /** Vrai : la carte ne numérote pas ces églises, ou il n'y a pas de carte. */
  readonly isCounted: boolean;
  /** Vrai : la liste est sous une carte, qu'on élargit. */
  readonly hasMap: boolean;
  /** Jour des horaires de Confessio. */
  readonly timesDate: string;
  readonly onMore: () => void;
};

function describeEmptiness({ day, onlyTraditional, hasMap }: VisitListProps): string {
  const reason = onlyTraditional
    ? 'Seules les églises connues pour la messe traditionnelle sont montrées.'
    : day === null
      ? 'Aucune heure de confession connue ici.'
      : 'Aucune heure de confession connue ce jour-là.';
  const wider = hasMap ? 'Élargissez la carte' : 'Cherchez plus loin';
  return `${reason} ${wider}${day === null ? '' : ' ou choisissez un autre jour'}.`;
}

const writeTitle = (count: number, words: string): string =>
  `${count === 0 ? 'Aucune église' : countWords(count, 'église')}${words}`;

/** D'où viennent les heures de la liste, quand un relevé les donne toutes le même jour. */
const listSurveyDates = (visits: readonly Visit[], timesDate: string): readonly string[] =>
  ['c', 'm'].flatMap((source) => {
    const timed = visits.find(({ church, slot }) => church.source === source && slot !== null);
    return timed === undefined ? [] : [`${writeSurveyDate(timed.church, timesDate)}.`];
  });

/** Les églises qui ont une heure, de la plus proche à la plus loin. */
export function VisitList(props: VisitListProps) {
  const { visits, chosenId, onlyTraditional, shownCount, isCounted, timesDate, onMore } = props;
  const dates = listSurveyDates(visits, timesDate);
  return (
    <>
      <SectionTitle>
        {writeTitle(
          visits.length,
          onlyTraditional ? ' de la messe traditionnelle' : ' avec une heure connue',
        )}
      </SectionTitle>
      {visits.length === 0 && <PageText isSoft>{describeEmptiness(props)}</PageText>}
      {dates.length > 0 && <PageText isSoft>{dates.join(' ')}</PageText>}
      {visits.slice(0, shownCount).map((visit, rank) => (
        <VisitCard
          key={visit.shownId}
          visit={visit}
          rank={isCounted ? null : rank + 1}
          isChosen={visit.church.id === chosenId}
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
const writeIndication = ({ indication, source, isCorrected }: Church): string =>
  source === 'p' && !isCorrected
    ? `${ON_SITE}.`
    : indication === undefined
      ? `${ASK_THERE}.`
      : `Confession : ${shorten(indication)}`;

/** Ce qu'il faut savoir d'une heure, ou de son absence. */
function describeVisit({ church, slot, isOld }: Visit): readonly string[] {
  if (slot === null) return [writeIndication(church)];
  const age = church.verified
    ? `Pas vérifié depuis ${church.verified.slice(0, 4)}`
    : 'Date de vérification inconnue';
  return [slot[3] ?? '', isOld ? age : ''];
}

type VisitCardProps = { readonly visit: Visit; readonly rank: number | null; readonly isChosen: boolean };

function VisitCard({ visit, rank, isChosen }: VisitCardProps) {
  const { church, when, distance } = visit;
  return (
    <ChurchCard
      {...{ church, rank, isChosen, when, distance }}
      details={describeVisit(visit)}
      isPoint={rank === null}
    />
  );
}

type ChurchCardProps = {
  readonly church: Church;
  readonly rank: number | null;
  /** Vrai : un point plein, au lieu d'un numéro. */
  readonly isPoint?: boolean;
  readonly isChosen?: boolean;
  readonly when?: string | null;
  /** Sous l'heure ; une ligne vide ne se montre pas. */
  readonly details: readonly string[];
  readonly distance: number;
};

/** Une église de la liste : son numéro sur la carte, qui y célèbre, sa prochaine heure, sa distance. */
function ChurchCard(props: ChurchCardProps) {
  const { church, rank, isPoint = false, isChosen = false, when = null, details, distance } = props;
  const router = useRouter();
  const { colors } = useAppTheme();
  const rite = describeRite(church);
  return (
    <Touchable
      onPress={() => router.navigate({ pathname: '/eglise/[id]', params: { id: church.id } })}
      style={[
        styles.card,
        { backgroundColor: colors.block },
        isChosen && { boxShadow: `0 0 0 2px ${colors.rubric}` },
      ]}
    >
      <View style={styles.markPlace}>
        <View
          style={[
            styles.mark,
            isPoint && styles.point,
            rank === null && !isPoint
              ? { borderWidth: STROKE.contour, borderColor: colors.rubric }
              : { backgroundColor: colors.rubric },
          ]}
        >
          {rank !== null && (
            <AppText type="tab" family={FONT.touchStrong} style={{ color: colors.background }}>
              {String(rank)}
            </AppText>
          )}
        </View>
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
        {when !== null && (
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
  readonly chosenId: string | null;
  readonly shownCount: number;
  readonly onMore: () => void;
};

/** Vrai : l'annuaire de cette église donne des mots, sans heure fixe. */
const hasOnlyWords = ({ indication, rules }: Church): boolean =>
  indication !== undefined && rules?.length === 0;

/** Églises sans heure connue : d'abord celles dont l'annuaire dit quelque chose. */
export function SilentList({ churches, place, chosenId, shownCount, onMore }: SilentListProps) {
  const spoken = churches.filter(hasOnlyWords);
  const mute = churches.filter((church) => !hasOnlyWords(church));
  const words = spoken.length > 1 ? `${spoken.length} églises donnent` : 'Une église donne';
  const card = (church: Church, details: readonly string[]) => (
    <ChurchCard
      key={church.id}
      {...{ church, details }}
      rank={null}
      isChosen={church.id === chosenId}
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
            .map((church) => card(church, [writeIndication(church)]))}
        </>
      )}
      {mute.length > 0 && (
        <>
          <SectionTitle>{writeTitle(mute.length, ' sans heure connue')}</SectionTitle>
          <PageText isSoft>{`${ASK_THERE}.`}</PageText>
          {mute.slice(0, shownCount).map((church) => card(church, []))}
          <MoreButton count={mute.length - shownCount} onMore={onMore} />
        </>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  more: { flexDirection: 'row', paddingHorizontal: SPACE[5], paddingTop: SPACE[4] },
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'flex-start',
    gap: SPACE[2],
    marginHorizontal: PAGE_MARGIN,
    marginTop: SPACE[3],
    paddingVertical: SPACE[3],
    paddingHorizontal: SPACE[3],
    borderRadius: RADIUS.card,
  },
  markPlace: { width: 32, alignItems: 'center' },
  mark: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS.round },
  point: { width: 12, height: 12, marginTop: SPACE[2] },
  words: { flex: 1, gap: 2 },
});
