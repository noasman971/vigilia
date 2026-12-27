import { useRouter } from 'expo-router';
import { Fragment, useMemo, useRef, useState } from 'react';
import { StyleSheet, View, type ScrollViewInstance } from 'react-native';
import { FAR, type ChurchDirectory } from '../../churches/church-directory';
import { measureDistance, writeDistance } from '../../churches/church-geometry';
import { addDays, readLocalTime, readWeekday } from '../../churches/church-times';
import type { Church, ChurchSource, Place } from '../../churches/church-types';
import { frameChurches, type Camera } from '../../churches/map-camera';
import { searchPlaces } from '../../churches/town-search';
import { changeDiary, useDiary } from '../../companion/use-diary';
import { useLibrary } from '../../library/library-context';
import type { Library } from '../../library/library-types';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE, STROKE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { formatLongDate } from '../../ui/liturgical-words';
import { PAGE_MARGIN, PageHeader, PageText, ScrollPage, SectionTitle } from '../../ui/page';
import { PillButton } from '../../ui/pills';
import { Row, RowGroup } from '../../ui/rows';
import { SwitchRow } from '../../ui/switch-row';
import { Touchable } from '../../ui/touchable';
import { countWords } from '../confession/fault-words';
import { ChurchCredits } from './church-credits';
import { ChurchMap, describeMapSize, isCrowded } from './church-map';
import { countInView, listVisits, selectInView, type Visit } from './map-visits';
import { PlaceField } from './place-field';
import { useChurchDirectory, useChurchPlace, useMinute } from './use-churches';
import { locateMe } from './locate-me';

const PAGE = 20;
const FEW_INDICATIONS = 6;

/** « Où se confesser » : une carte, et les églises qu'elle montre, avec leur prochaine heure. */
export function ChurchesScreen() {
  const library = useLibrary();
  const directory = useChurchDirectory();
  const place = useChurchPlace();
  if (library === null || directory === null) {
    return (
      <ScrollPage bottom="alone" header={<PageHeader title="Où se confesser" />}>
        <PageText>Cette version de l’app n’a pas la liste des églises.</PageText>
      </ScrollPage>
    );
  }
  return <Churches key={`${place.lat} ${place.lon}`} library={library} directory={directory} place={place} />;
}

type ChurchesProps = {
  readonly library: Library;
  readonly directory: ChurchDirectory;
  readonly place: Place;
};

function Churches({ library, directory, place }: ChurchesProps) {
  const [typed, setTyped] = useState('');
  const answers = useMemo(
    () => searchPlaces(library, directory, typed, place),
    [library, directory, typed, place],
  );
  const scrollRef = useRef<ScrollViewInstance>(null);
  return (
    <ScrollPage bottom="alone" scrollRef={scrollRef} header={<PageHeader title="Où se confesser" />}>
      <PlaceField placeName={place.name} value={typed} onChange={setTyped} onLocate={() => void locateMe()} />
      {answers === null ? <MapAndList {...{ library, directory, place }} /> : <Answers {...answers} />}
    </ScrollPage>
  );
}

function Answers({ towns, churches }: NonNullable<ReturnType<typeof searchPlaces>>) {
  const router = useRouter();
  if (towns.length + churches.length === 0) {
    return (
      <PageText isSoft>
        Rien trouvé. Essayez le nom d’une ville ou un code postal. Les horaires connus couvrent 148 pays, mais
        pas toutes les villes.
      </PageText>
    );
  }
  return (
    <>
      {towns.length > 0 && (
        <RowGroup>
          {towns.map(({ place, title, detail }) => (
            <Row
              key={`${title} ${place.lat} ${place.lon}`}
              title={title}
              text={detail}
              onPress={() => changeDiary((diary) => ({ ...diary, place }))}
            />
          ))}
        </RowGroup>
      )}
      {churches.length > 0 && (
        <>
          <SectionTitle>Églises</SectionTitle>
          <RowGroup>
            {churches.map(({ id, name, town }) => (
              <Row
                key={id}
                title={name}
                text={town}
                onPress={() => router.navigate({ pathname: '/eglise/[id]', params: { id } })}
              />
            ))}
          </RowGroup>
        </>
      )}
    </>
  );
}

function MapAndList({ library, directory, place }: ChurchesProps) {
  const { shape } = useAppTheme();
  const { onlyTraditional } = useDiary();
  const now = useMinute();
  const [camera, setCamera] = useState<Camera>(() => frameChurches(place, directory.points));
  const [day, setDay] = useState<number | null>(null);
  const [shownCount, setShownCount] = useState(PAGE);
  const [chosenId, setChosenId] = useState<string | null>(null);
  const size = describeMapSize(Math.min(shape.width - 2 * PAGE_MARGIN, 620));
  const isFar = camera.reach > FAR;
  const churches = useMemo(
    () => (isFar ? [] : directory.loadAround(camera, camera.reach)),
    [directory, camera, isFar],
  );
  const known = useMemo(
    () => listVisits(directory, churches, { day, onlyTraditional }, place, now),
    [directory, churches, day, onlyTraditional, place, now],
  );
  const visits = selectInView(known, camera, size);
  const shownIds = new Set(visits.map(({ church }) => church.id));
  const silent = selectInView(
    churches.map((church) => ({ church })),
    camera,
    size,
  ).flatMap(({ church }) => (shownIds.has(church.id) ? [] : [church]));
  const move = (next: Camera) => {
    setCamera(next);
    setShownCount(PAGE);
  };
  const choose = (id: string) => {
    setChosenId(id);
    const rank = visits.findIndex(({ church }) => church.id === id);
    if (rank >= shownCount) setShownCount(rank + 1);
  };
  const isCounted = isCrowded(visits, camera, size);
  return (
    <>
      <DayChoice camera={camera} directory={directory} now={now} day={day} onChoose={setDay} />
      <ChurchMap
        {...{ library, directory, camera, place, visits, silent, known, chosenId }}
        width={size.width}
        onMove={move}
        onChoose={choose}
      />
      {isFar ? (
        <FarNotice
          count={countInView(directory.points, camera, size)}
          isFiltered={day !== null || onlyTraditional}
        />
      ) : (
        <VisitList
          {...{ visits, chosenId, day, onlyTraditional, shownCount, isCounted }}
          onMore={() => setShownCount((count) => count + PAGE)}
        />
      )}
      {!isFar && day === null && !onlyTraditional && (
        <Indications
          churches={churches}
          camera={camera}
          width={size.width}
          place={place}
          isWhole={shownCount > PAGE}
        />
      )}
      <View style={styles.switch}>
        <RowGroup>
          <SwitchRow
            label="Messe traditionnelle seulement"
            value={onlyTraditional}
            onChange={(value) => changeDiary((diary) => ({ ...diary, onlyTraditional: value }))}
          />
        </RowGroup>
      </View>
      <ChurchCredits sources={listSources(visits)} releaseDate={directory.releaseDate} hasMap />
    </>
  );
}

const listSources = (visits: readonly Visit[]): ReadonlySet<ChurchSource> =>
  new Set(visits.map(({ church }) => church.source));

type DayChoiceProps = {
  readonly camera: Camera;
  readonly directory: ChurchDirectory;
  readonly now: Date;
  readonly day: number | null;
  readonly onChoose: (day: number | null) => void;
};

const WEEKDAYS = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'] as const;

/** Tous les jours, ou l'un des sept qui viennent, à la date du lieu qu'on regarde. */
function DayChoice({ camera, directory, now, day, onChoose }: DayChoiceProps) {
  const { colors } = useAppTheme();
  const nearest = camera.reach > FAR ? undefined : directory.loadAround(camera, camera.reach)[0];
  const today = readLocalTime(nearest?.timeZone ?? 'America/Toronto', now).date;
  const choices = [null, 0, 1, 2, 3, 4, 5, 6] as const;
  return (
    <View accessibilityRole="radiogroup" style={styles.days}>
      {choices.map((choice) => {
        const isChosen = choice === day;
        const ink = isChosen ? colors.background : colors.ink;
        const date = addDays(today, choice ?? 0);
        return (
          <Touchable
            key={choice ?? 'all'}
            accessibilityRole="radio"
            accessibilityState={{ checked: isChosen }}
            accessibilityLabel={choice === null ? 'Tous les jours' : formatLongDate(date, false)}
            onPress={() => onChoose(choice)}
            style={[
              styles.day,
              choice === null && styles.everyDay,
              isChosen && { backgroundColor: colors.ink },
            ]}
          >
            {choice !== null && (
              <AppText type="tab" family={FONT.touch} style={[styles.dayWords, { color: ink }]}>
                {choice === 0 ? 'Auj.' : WEEKDAYS[readWeekday(date)]}
              </AppText>
            )}
            <AppText type="label" style={[styles.dayWords, { color: ink }]}>
              {choice === null ? 'Tous' : String(Number(date.slice(8)))}
            </AppText>
          </Touchable>
        );
      })}
    </View>
  );
}

function FarNotice({ count, isFiltered }: { readonly count: number; readonly isFiltered: boolean }) {
  return (
    <>
      <SectionTitle>{`${countWords(count, 'église').replace(/(\d)(\d{3})\b/u, '$1\u202f$2')} sur cette carte`}</SectionTitle>
      <PageText isSoft>
        {`Touchez un rond pour voir ses églises et leurs horaires.${isFiltered ? ' De si loin, toutes sont comptées, sans tenir compte de vos filtres.' : ''}`}
      </PageText>
    </>
  );
}

type VisitListProps = {
  readonly visits: readonly Visit[];
  readonly chosenId: string | null;
  readonly day: number | null;
  readonly onlyTraditional: boolean;
  readonly shownCount: number;
  /** Vrai : la carte compte les églises, la liste ne les numérote pas. */
  readonly isCounted: boolean;
  readonly onMore: () => void;
};

function describeEmptiness({
  day,
  onlyTraditional,
}: Pick<VisitListProps, 'day' | 'onlyTraditional'>): string {
  const reason = onlyTraditional
    ? 'Seules les églises connues pour la messe traditionnelle sont montrées.'
    : day === null
      ? 'Aucun horaire connu ici.'
      : 'Aucun horaire connu ce jour-là.';
  return `${reason} Élargissez la carte${day === null ? '' : ' ou choisissez un autre jour'}.`;
}

function VisitList(props: VisitListProps) {
  const { visits, chosenId, shownCount, isCounted, onMore } = props;
  const count = visits.length;
  return (
    <>
      <SectionTitle>{`${count === 0 ? 'Aucune église' : countWords(count, 'église')} sur cette carte`}</SectionTitle>
      {count === 0 && <PageText isSoft>{describeEmptiness(props)}</PageText>}
      {visits.slice(0, shownCount).map((visit, rank) => (
        <VisitCard
          key={visit.church.id}
          visit={visit}
          rank={isCounted ? null : rank + 1}
          isChosen={visit.church.id === chosenId}
        />
      ))}
      {count > shownCount && (
        <View style={styles.more}>
          <PillButton label={`Afficher ${Math.min(PAGE, count - shownCount)} de plus`} onPress={onMore} />
        </View>
      )}
    </>
  );
}

type VisitCardProps = { readonly visit: Visit; readonly rank: number | null; readonly isChosen: boolean };

function VisitCard({ visit, rank, isChosen }: VisitCardProps) {
  const { church, slot, when, distance } = visit;
  const rite = church.source === 'm' ? 'rite de 1962' : 'messe traditionnelle';
  const lines = [
    [church.town, church.isTraditional ? rite : ''].filter((words) => words !== '').join(', '),
    ...(slot[3] ? [slot[3]] : []),
    ...(visit.isOld
      ? [
          church.verified
            ? `Pas vérifié depuis ${church.verified.slice(0, 4)}`
            : 'Date de vérification inconnue',
        ]
      : []),
  ];
  return <ChurchCard {...{ church, rank, isChosen, when, distance }} lines={lines} isPoint={rank === null} />;
}

type ChurchCardProps = {
  readonly church: Church;
  readonly rank: number | null;
  /** Vrai : un point plein, au lieu d'un numéro. */
  readonly isPoint?: boolean;
  readonly isChosen?: boolean;
  readonly when?: string;
  readonly lines: readonly string[];
  readonly distance: number;
};

/** Une église de la liste : son numéro sur la carte, sa prochaine heure, sa distance. */
function ChurchCard({
  church,
  rank,
  isPoint = false,
  isChosen = false,
  when,
  lines,
  distance,
}: ChurchCardProps) {
  const router = useRouter();
  const { colors } = useAppTheme();
  const [town = '', ...others] = lines;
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
      <View style={styles.cardWords}>
        <AppText type="label">{church.name}</AppText>
        {town !== '' && (
          <AppText type="ui" family={FONT.text}>
            {town}
          </AppText>
        )}
        {when !== undefined && (
          <AppText type="ui" family={FONT.textMedium} tone="rubric">
            {when}
          </AppText>
        )}
        {others.map((words) => (
          <Fragment key={words}>
            <AppText type="small" family={FONT.text} tone="inkSoft">
              {words}
            </AppText>
          </Fragment>
        ))}
      </View>
      <AppText type="small" family={FONT.text} tone="inkSoft">
        {writeDistance(distance)}
      </AppText>
    </Touchable>
  );
}

const LONGEST_INDICATION = 88;
const shorten = (words: string): string =>
  words.length > LONGEST_INDICATION + 2
    ? `${words.slice(0, LONGEST_INDICATION).replace(/\s\S*$/u, '')}…`
    : words;

type IndicationsProps = {
  readonly churches: readonly Church[];
  readonly camera: Camera;
  readonly width: number;
  readonly place: Place;
  readonly isWhole: boolean;
};

/** Églises dont l'annuaire ne donne qu'une phrase, sans heure. */
function Indications({ churches, camera, width, place, isWhole }: IndicationsProps) {
  const items = churches
    .filter(({ indication, rules }) => indication !== undefined && rules?.length === 0)
    .map((church) => ({ church }));
  const inView = selectInView(items, camera, describeMapSize(width));
  if (inView.length === 0) return null;
  const words = inView.length > 1 ? `${inView.length} églises donnent` : 'Une église donne';
  return (
    <>
      <SectionTitle>Sans heure fixe</SectionTitle>
      <PageText isSoft>{`${words} seulement une indication. Appelez avant de partir.`}</PageText>
      {inView.slice(0, isWhole ? undefined : FEW_INDICATIONS).map(({ church }) => (
        <ChurchCard
          key={church.id}
          church={church}
          rank={null}
          lines={[church.town, shorten(church.indication ?? '')]}
          distance={measureDistance(church, place)}
        />
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  days: { flexDirection: 'row', gap: SPACE[1], paddingHorizontal: PAGE_MARGIN, paddingBottom: SPACE[3] },
  day: { flex: 1, minWidth: 0, minHeight: 50, borderRadius: 14 },
  everyDay: { flex: 1.25 },
  dayWords: { textAlign: 'center' },
  switch: { paddingTop: SPACE[6] },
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
  cardWords: { flex: 1, gap: 2 },
});
