import { useLocalSearchParams, useRouter } from 'expo-router';
import { Linking, StyleSheet, View } from 'react-native';
import type { ChurchDirectory } from '../../churches/church-directory';
import {
  isOld,
  listComingSlots,
  nameSlotDay,
  readLocalTime,
  writeDate,
  writeRange,
  writeRule,
  writeSentence,
  writeSurveyDate,
} from '../../churches/church-times';
import type { Church, ChurchSource, Slot } from '../../churches/church-types';
import { foldName } from '../../churches/church-geometry';
import { describeRite } from '../../churches/communities';
import { writeEmberPage } from '../../churches/parish-times';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE, STROKE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { ButtonLine, WIDE_BUTTON } from '../../ui/button-line';
import { Fold } from '../../ui/fold';
import { EmptyCard, NoticeCard } from '../../ui/notice-card';
import { PageHeader, PageText, ScrollPage, SectionTitle } from '../../ui/page';
import { PillButton } from '../../ui/pills';
import { Row, RowGroup } from '../../ui/rows';
import { countWords } from '../confession/fault-words';
import { CreditLink, MAP_COPYRIGHT } from './church-credits';
import { ASK_THERE, ON_SITE } from './church-list';
import { ReportTimes } from './report-times';
import { RouteButton } from './route-button';
import { isOurs } from './times-report';
import { useChurchDirectory, useMinute } from './use-churches';

const SOURCE_NAMES: Readonly<Record<ChurchSource, string>> = {
  m: 'relevé à la main',
  c: 'Confessio',
  p: 'le site de la paroisse',
  l: 'LocalMass',
  e: 'Ember',
  i: 'Ember',
  o: 'OpenStreetMap',
};
const NO_DATE = 'Aucune date à venir dans ce relevé';
const SHOWN_DAYS = 7;
const SHOWN_SENTENCES = 8;

/** Lieu écrit : ville, région, pays. */
function describeTown({ town, region, country }: Church, { hand: { countries } }: ChurchDirectory): string {
  const hasRegion = region !== undefined && region !== '' && foldName(region) !== foldName(town);
  const land = country === undefined || country === 'FR' ? '' : (countries[country] ?? country);
  return [town, hasRegion ? region : '', land].filter((words) => words !== '').join(', ');
}

/** Adresse d'une église, en une ligne. */
export const writeAddress = (church: Church, directory: ChurchDirectory): string =>
  [church.address, `${church.postcode ?? ''} ${describeTown(church, directory)}`.trim()]
    .filter((words) => words !== '')
    .join(', ');

/** Une église : comment y aller, quand on y confesse, et d'où vient l'horaire. */
export function ChurchScreen() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const directory = useChurchDirectory();
  const church = directory?.find(id) ?? null;
  return (
    <ScrollPage bottom="alone" header={<PageHeader title="Où se confesser" />}>
      {church === null || directory === null ? (
        <PageText>Cette église n’est plus dans le relevé.</PageText>
      ) : (
        <ChurchPage church={church} directory={directory} />
      )}
    </ScrollPage>
  );
}

type ChurchPageProps = { readonly church: Church; readonly directory: ChurchDirectory };

function ChurchPage({ church, directory }: ChurchPageProps) {
  const router = useRouter();
  const now = readLocalTime(church.timeZone, useMinute());
  const slots = listComingSlots(church, now, directory.releaseDate);
  const { indication, rules, source, sentences = [], note = '' } = church;
  const isSilent = slots.length + sentences.length === 0 && !rules?.length && note === '';
  const rite = describeRite(church);
  const others = directory.findOthers(church.id);
  return (
    <>
      <View style={styles.head}>
        <AppText type="day" heading>
          {church.name}
        </AppText>
        <AppText type="ui" family={FONT.text} tone="inkSoft">
          {writeAddress(church, directory)}
        </AppText>
        {rite !== '' && (
          <AppText type="ui" family={FONT.text}>
            {rite}
          </AppText>
        )}
      </View>
      <ChurchLinks church={church} />
      {indication !== undefined && (
        <NoticeCard
          title={rules?.length ? 'Confessions : ce qu’indique l’annuaire' : 'Confessions sans heure fixe'}
        >
          <AppText type="ui" family={FONT.text}>{`« ${indication} »`}</AppText>
        </NoticeCard>
      )}
      {source !== 'o' && (indication === undefined || slots.length > 0) && (
        <ComingSlots slots={slots} today={now.date} emptyWords={describeAbsence(church, isSilent)} />
      )}
      <UsualHours church={church} />
      <CheckNotice {...{ church, isSilent }} today={now.date} timesDate={directory.timesDate} />
      {isOurs(church) && <ReportTimes church={church} />}
      {others.length > 0 && (
        <View style={styles.others}>
          <RowGroup>
            {others.map((other) => (
              <Row
                key={other.id}
                title={nameOther(other)}
                text={`Selon ${SOURCE_NAMES[other.source]}${other.verified ? `, vérifié le ${writeDate(other.verified)}` : ''}`}
                onPress={() => router.push({ pathname: '/eglise/[id]', params: { id: other.id } })}
              />
            ))}
          </RowGroup>
        </View>
      )}
      <ButtonLine>
        <PillButton label="Faire mon examen de conscience" onPress={() => router.navigate('/examen')} />
      </ButtonLine>
    </>
  );
}

/** Pourquoi aucune heure ne vient. */
function describeAbsence({ source, isCorrected }: Church, isSilent: boolean): string {
  if (!isSilent) return NO_DATE;
  return source === 'p' && !isCorrected ? ON_SITE : ASK_THERE;
}

/** Ce que donne la fiche d'un autre relevé. */
function nameOther({ source, indication, rules }: Church): string {
  if (source === 'o') return 'Une fiche de la messe traditionnelle';
  if (source === 'p' && rules === undefined) return 'Le site de la paroisse les annonce';
  return indication === undefined
    ? 'Un autre horaire de confession est connu'
    : 'Une autre indication est connue';
}

/** Itinéraire dans l'app de cartes, et site de la paroisse. */
function ChurchLinks({ church }: { readonly church: Church }) {
  const { url } = church;
  return (
    <ButtonLine>
      <RouteButton church={church} />
      {/^https?:/u.test(url) && (
        <PillButton label="Site internet" onPress={() => void Linking.openURL(url)} style={WIDE_BUTTON} />
      )}
    </ButtonLine>
  );
}

type ComingSlotsProps = {
  readonly slots: readonly Slot[];
  readonly today: string;
  /** Dit quand aucune date ne vient. */
  readonly emptyWords: string;
};

function ComingSlots({ slots, today, emptyWords }: ComingSlotsProps) {
  const days = [...new Set(slots.map(([day]) => day))].slice(0, SHOWN_DAYS);
  return (
    <>
      <SectionTitle>Prochaines confessions</SectionTitle>
      {days.length === 0 ? (
        <EmptyCard>{`${emptyWords}.`}</EmptyCard>
      ) : (
        <RowGroup>
          {days.map((day) => (
            <View key={day} style={styles.day}>
              <AppText type="ui" family={FONT.textMedium} style={styles.dayName}>
                {nameSlotDay(today, day)}
              </AppText>
              <View style={styles.hours}>
                {slots
                  .filter(([ahead]) => ahead === day)
                  .map(([, start, end, note]) => (
                    <View key={`${start} ${end} ${note ?? ''}`}>
                      <AppText type="ui" family={FONT.text} style={styles.right}>
                        {writeRange(start, end)}
                      </AppText>
                      {note !== undefined && note !== '' && (
                        <AppText type="small" family={FONT.text} tone="inkSoft" style={styles.right}>
                          {note}
                        </AppText>
                      )}
                    </View>
                  ))}
              </View>
            </View>
          ))}
        </RowGroup>
      )}
    </>
  );
}

/** Règles de l'annuaire, ou phrases du site de la paroisse. */
function UsualHours({ church: { source, rules, sentences = [], note } }: { readonly church: Church }) {
  if (rules !== undefined && rules.length > 0) {
    return (
      <>
        <SectionTitle>Confessions, horaires habituels</SectionTitle>
        <HourLines lines={rules.map((rule) => ({ words: writeRule(rule), note: rule[5] }))} />
      </>
    );
  }
  if (sentences.length > 0) {
    const lines = sentences.map((words) => ({ words: writeSentence(words) }));
    const hidden = lines.slice(SHOWN_SENTENCES);
    return (
      <>
        <SectionTitle>{source === 'o' ? 'Offices annoncés' : 'Confessions annoncées'}</SectionTitle>
        <HourLines lines={lines.slice(0, SHOWN_SENTENCES)} />
        {hidden.length > 0 && (
          <Fold title={hidden.length === 1 ? '1 autre date' : `${countWords(hidden.length, 'autre')} dates`}>
            <HourLines lines={hidden} />
          </Fold>
        )}
      </>
    );
  }
  return note === undefined || note === '' ? null : <PageText>{note}</PageText>;
}

type HourLinesProps = { readonly lines: readonly { readonly words: string; readonly note?: string }[] };

function HourLines({ lines }: HourLinesProps) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.lines}>
      {lines.map(({ words, note }, index) => (
        <View
          key={index}
          style={[styles.line, index > 0 && { borderTopWidth: STROKE.hair, borderColor: colors.hairline }]}
        >
          <AppText type="ui" family={FONT.text}>
            {words}
          </AppText>
          {note !== undefined && note !== '' && (
            <AppText type="small" family={FONT.text} tone="inkSoft">
              {note}
            </AppText>
          )}
        </View>
      ))}
    </View>
  );
}

type CheckNoticeProps = {
  readonly church: Church;
  readonly today: string;
  /** Vrai : aucun horaire n'est connu. */
  readonly isSilent: boolean;
  /** Jour des horaires de Confessio. */
  readonly timesDate: string;
};

/** Ce que l'app a lu sur le site d'une paroisse. */
function describeReading(church: Church, isSilent: boolean): string {
  const date = writeDate(church.verified ?? '');
  if (!isSilent) return writeSurveyDate(church, '');
  if (church.isCorrected) return `Plus d’horaire connu depuis un signalement, le ${date}`;
  return `Le site de la paroisse parle des confessions, au ${date} : l’app n’a pas su en lire les heures avec certitude`;
}

/** « Vérifiez avant de partir » : l'âge de l'horaire, sa source, et où le corriger. */
function CheckNotice({ church, today, isSilent, timesDate }: CheckNoticeProps) {
  const { source, page = '', indication, sentences = [] } = church;
  const age = !isOld(church, today)
    ? ''
    : indication === undefined
      ? 'Cet horaire est ancien, il a pu changer. '
      : 'Cette indication est ancienne, elle a pu changer. ';
  const words = (text: string) => (
    <AppText type="ui" family={FONT.text}>
      {text}
    </AppText>
  );
  const isLocalMass = source === 'l';
  return (
    <NoticeCard title="Vérifiez avant de partir">
      {source === 'm' && words(`${writeSurveyDate(church, timesDate)}.`)}
      {source === 'c' && (
        <>
          {words(
            isSilent
              ? `Confessio ne connaît pas d’horaire pour cette église, au ${writeDate(timesDate)}.`
              : `Confessio a lu ces horaires sur le site de la paroisse. Relevé du ${writeDate(timesDate)}.`,
          )}
          <CreditLink address={`https://confessio.fr/church/${page}`}>
            Signaler une erreur sur Confessio
          </CreditLink>
        </>
      )}
      {source === 'o' && (
        <>
          {words(
            sentences.length > 0
              ? 'Demandez sur place les heures des confessions, et si ces offices ont changé.'
              : 'Heures de la messe et des confessions inconnues : demandez-les sur place.',
          )}
          <CreditLink address={MAP_COPYRIGHT.address}>{`Lieu : ${MAP_COPYRIGHT.words}`}</CreditLink>
          <CreditLink address={`https://www.openstreetmap.org/${page}`}>
            Voir ou corriger sur OpenStreetMap
          </CreditLink>
        </>
      )}
      {source === 'p' && (
        <>
          {words(`${age}${describeReading(church, isSilent)}.`)}
          {church.url !== '' && <CreditLink address={church.url}>Voir la page de la paroisse</CreditLink>}
          <CreditLink address={`https://ember.dpgu.me/${writeEmberPage(page)}`}>
            Mass times from Ember
          </CreditLink>
        </>
      )}
      {(isLocalMass || source === 'e' || source === 'i') && (
        <>
          {words(`${age}${writeSurveyDate(church, timesDate)}.`)}
          <CreditLink address={isLocalMass ? 'https://localmass.org/data' : 'https://ember.dpgu.me/app/'}>
            {isLocalMass
              ? 'Data from LocalMass.org contributors and © OpenStreetMap contributors, ODbL'
              : 'Mass times from Ember'}
          </CreditLink>
          <CreditLink address={`https://${isLocalMass ? 'localmass.org/parish/' : 'ember.dpgu.me/'}${page}`}>
            {`Voir ou corriger sur ${SOURCE_NAMES[source]}`}
          </CreditLink>
        </>
      )}
    </NoticeCard>
  );
}

const styles = StyleSheet.create({
  head: { gap: SPACE[1], paddingHorizontal: SPACE[5] },
  others: { paddingTop: SPACE[3] },
  day: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: SPACE[3],
    minHeight: 52,
    paddingVertical: SPACE[2],
  },
  dayName: { flexShrink: 1 },
  hours: { flexShrink: 1 },
  right: { textAlign: 'right' },
  lines: { paddingHorizontal: SPACE[5] },
  line: { paddingVertical: SPACE[2] },
});
