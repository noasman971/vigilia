import { useRouter } from 'expo-router';
import { useMemo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import type { ChurchDirectory } from '../../churches/church-directory';
import { writeDistance } from '../../churches/church-geometry';
import { addDays, isFeastDay, writeConfession, writeSurveyDate } from '../../churches/church-times';
import type { Church, Place } from '../../churches/church-types';
import { createClock, findComing } from '../../churches/coming-confession';
import { describeRite } from '../../churches/communities';
import {
  findNearestChurch,
  findNextConfession,
  SOON,
  type NearbyChurch,
  type NextConfession,
} from '../../churches/next-confession';
import { useDiary } from '../../companion/use-diary';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE, STROKE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { WIDE_BUTTON } from '../../ui/button-line';
import { Icon } from '../../ui/icon';
import { PillButton } from '../../ui/pills';
import { Touchable } from '../../ui/touchable';
import { ASK_THERE } from './church-list';
import { writeAddress } from './church-screen';
import { writeNear } from './place-words';
import { RouteButton } from './route-button';
import { useChurchDirectory, useChurchPlace, useMinute } from './use-churches';

type Nearer = NearbyChurch & {
  /** Son heure, ou « à demander sur place ». */
  readonly words: string;
  /** De quand est cette heure ; vide sans elle. */
  readonly survey: string;
};

type Proposal = {
  readonly church: Church;
  readonly distance: number;
  /** `null` : la plus proche, sans heure connue ; aucune autre n'en a. */
  readonly next: NextConfession | null;
  /** Une église plus proche, où l'on ne confesse pas bientôt, ou l'on ne sait pas. */
  readonly nearer: Nearer | null;
};

/** L'église la plus proche, si elle l'est plus que celle où l'on confesse bientôt. */
function findNearer(
  directory: ChurchDirectory,
  nearest: NearbyChurch | null,
  next: NextConfession,
  now: Date,
): Nearer | null {
  if (nearest === null || nearest.distance >= next.distance) return null;
  const coming = findComing(directory, nearest.church, createClock(now));
  if (coming === null) return { ...nearest, words: ASK_THERE, survey: '' };
  const words = writeConfession(coming.slot, coming.now);
  return { ...nearest, words, survey: writeSurveyDate(coming.church, directory.timesDate) };
}

/** La plus proche où l'on confesse bientôt, sinon la plus proche ; `null` : aucune à moins de 60 km. */
function useProposal(directory: ChurchDirectory | null, place: Place | null): Proposal | null {
  const now = useMinute();
  const { onlyTraditional } = useDiary();
  return useMemo(() => {
    if (directory === null || place === null) return null;
    const next = findNextConfession(directory, place, onlyTraditional, now);
    const nearest = findNearestChurch(directory, place, onlyTraditional);
    if (next === null) return nearest === null ? null : { ...nearest, next, nearer: null };
    const { church, distance } = next;
    return { church, distance, next, nearer: findNearer(directory, nearest, next, now) };
  }, [directory, place, onlyTraditional, now]);
}

/** Ce que la carte propose : la plus proche où l'on confesse, ou seulement la plus proche. */
function writeHeading(place: Place, { next }: Proposal): string {
  const heading = `L’église la plus proche ${writeNear(place)}`;
  if (next === null) return heading;
  return `${heading} ${next.slot[0] <= SOON ? 'où l’on confesse bientôt' : 'dont une heure est connue'}`;
}

type CardProps = {
  readonly place: Place;
  readonly proposal: Proposal | null;
  readonly directory: ChurchDirectory;
  readonly children?: ReactNode;
};

/** L'église proposée : son nom, son heure, son adresse. `children` : les boutons. */
function ProposalCard({ place, proposal, directory, children }: CardProps) {
  return (
    <View style={styles.card}>
      {proposal === null ? (
        <AppText type="ui" family={FONT.text}>
          {`Aucune église connue à moins de 60 km ${writeNear(place)}.`}
        </AppText>
      ) : (
        <>
          <AppText type="small" family={FONT.text} tone="inkSoft">
            {writeHeading(place, proposal)}
          </AppText>
          <ProposalWords proposal={proposal} directory={directory} />
        </>
      )}
      <View style={styles.buttons}>{children}</View>
      {proposal !== null && proposal.nearer !== null && <NearerChurch {...proposal.nearer} />}
    </View>
  );
}

/** Plus près encore, mais sans confession bientôt : dite à part, pour que l'on ne prenne pas l'une pour l'autre. */
function NearerChurch({ church, distance, words, survey }: Nearer) {
  const router = useRouter();
  const { colors } = useAppTheme();
  return (
    <Touchable
      onPress={() => router.navigate({ pathname: '/eglise/[id]', params: { id: church.id } })}
      style={[styles.nearer, { borderColor: colors.hairline }]}
    >
      <View style={styles.nearerWords}>
        <AppText type="small" family={FONT.text} tone="inkSoft">
          {`Plus près encore, à ${writeDistance(distance)}`}
        </AppText>
        <AppText type="label">{church.name}</AppText>
        <AppText type="ui" family={FONT.text}>
          {`${words}.`}
        </AppText>
        {survey !== '' && (
          <AppText type="small" family={FONT.text} tone="inkSoft">
            {survey}
          </AppText>
        )}
      </View>
      <Icon name="right" size={20} color={colors.inkSoft} />
    </Touchable>
  );
}

function ProposalWords({
  proposal,
  directory,
}: {
  readonly proposal: Proposal;
  readonly directory: ChurchDirectory;
}) {
  const { church, distance, next } = proposal;
  const rite = describeRite(church);
  return (
    <>
      <AppText type="block" heading>
        {church.name}
      </AppText>
      {next === null ? (
        <AppText type="ui" family={FONT.text}>
          {`${ASK_THERE}.`}
        </AppText>
      ) : (
        <AppText type="ui" family={FONT.textSemiBold} tone="rubric">
          {writeConfession(next.slot, next.now)}
        </AppText>
      )}
      <AppText type="ui" family={FONT.text}>
        {`${writeAddress(church, directory)}, à ${writeDistance(distance)}`}
      </AppText>
      {rite !== '' && (
        <AppText type="ui" family={FONT.text}>
          {rite}
        </AppText>
      )}
      {next !== null && <SlotNotes next={next} timesDate={directory.timesDate} />}
    </>
  );
}

/** Ce qu'il faut savoir de cette heure avant de partir. */
function SlotNotes({
  next: { church, slot, now },
  timesDate,
}: {
  readonly next: NextConfession;
  readonly timesDate: string;
}) {
  const [day, , , note = ''] = slot;
  const survey = writeSurveyDate(church, timesDate);
  return (
    <>
      {note !== '' && (
        <AppText type="ui" family={FONT.text}>
          {note}
        </AppText>
      )}
      {survey !== '' && (
        <AppText type="small" family={FONT.text} tone="inkSoft">
          {survey}
        </AppText>
      )}
      {isFeastDay(addDays(now.date, day)) && (
        <AppText type="ui" family={FONT.text} tone="rubric">
          Jour de fête : l’horaire peut changer.
        </AppText>
      )}
    </>
  );
}

function SeeButton({ church }: { readonly church: Church }) {
  const router = useRouter();
  return (
    <PillButton
      label="Voir"
      onPress={() => router.navigate({ pathname: '/eglise/[id]', params: { id: church.id } })}
      style={WIDE_BUTTON}
    />
  );
}

/** En tête de l'écran des églises : la plus proche, et comment y aller. */
export function NearestChurchCard({ directory, place }: Pick<CardProps, 'directory' | 'place'>) {
  const proposal = useProposal(directory, place);
  return (
    <ProposalCard {...{ place, proposal, directory }}>
      {proposal !== null && (
        <>
          <SeeButton church={proposal.church} />
          <RouteButton church={proposal.church} />
        </>
      )}
    </ProposalCard>
  );
}

/** « Prochaine confession » près du lieu choisi. Rien si la bibliothèque n'a pas les églises. */
export function NextConfessionCard() {
  const router = useRouter();
  const directory = useChurchDirectory();
  const place = useChurchPlace();
  const proposal = useProposal(directory, place);
  if (directory === null) return null;
  const search = (
    <PillButton
      isMain
      label="Où se confesser"
      onPress={() => router.navigate('/eglises')}
      style={WIDE_BUTTON}
    />
  );
  if (place === null) {
    return (
      <View style={styles.card}>
        <AppText type="ui" family={FONT.text}>
          Trouvez l’église la plus proche où l’on confesse.
        </AppText>
        <View style={styles.buttons}>{search}</View>
      </View>
    );
  }
  return (
    <ProposalCard {...{ place, proposal, directory }}>
      {proposal !== null && <SeeButton church={proposal.church} />}
      {search}
    </ProposalCard>
  );
}

const styles = StyleSheet.create({
  card: { gap: 2, paddingHorizontal: SPACE[5], paddingTop: SPACE[5], paddingBottom: SPACE[3] },
  buttons: { flexDirection: 'row', gap: SPACE[3], paddingTop: SPACE[3] },
  nearer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: SPACE[3],
    marginTop: SPACE[4],
    paddingTop: SPACE[3],
    borderTopWidth: STROKE.hair,
  },
  nearerWords: { flexGrow: 1, flexShrink: 1, flexBasis: 0, gap: 2 },
});
