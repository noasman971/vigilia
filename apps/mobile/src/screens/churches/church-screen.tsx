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
  writeVerified,
} from '../../churches/church-times';
import type { Church, ChurchSource, Slot } from '../../churches/church-types';
import { foldName } from '../../churches/church-geometry';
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
import { CreditLink } from './church-credits';
import { useChurchDirectory, useMinute } from './use-churches';

const SOURCE_NAMES: Readonly<Record<ChurchSource, string>> = {
  m: 'relevé à la main',
  c: 'Confessio',
  l: 'LocalMass',
  e: 'Ember',
  i: 'Ember',
};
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
  [
    church.address,
    church.postcode === undefined ? describeTown(church, directory) : `${church.postcode} ${church.town}`,
  ]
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
  const { indication, rules } = church;
  const rite = church.source === 'm' ? '. Rite de 1962' : '. Messe traditionnelle célébrée ici';
  const others = directory.findOthers(church.id);
  return (
    <>
      <View style={styles.head}>
        <AppText type="day" heading>
          {church.name}
        </AppText>
        <AppText type="ui" family={FONT.text} tone="inkSoft">
          {writeAddress(church, directory) + (church.isTraditional ? rite : '')}
        </AppText>
      </View>
      <ChurchLinks church={church} address={writeAddress(church, directory)} />
      {indication !== undefined && (
        <NoticeCard title={rules?.length ? 'Ce qu’indique l’annuaire' : 'Pas d’heure fixe connue'}>
          <AppText type="ui" family={FONT.text}>{`« ${indication} »`}</AppText>
        </NoticeCard>
      )}
      {(indication === undefined || slots.length > 0) && <ComingSlots slots={slots} today={now.date} />}
      <UsualHours church={church} />
      <CheckNotice church={church} today={now.date} releaseDate={directory.releaseDate} />
      {others.length > 0 && (
        <View style={styles.others}>
          <RowGroup>
            {others.map((other) => (
              <Row
                key={other.id}
                title={
                  other.indication === undefined
                    ? 'Un autre horaire est connu'
                    : 'Une autre indication est connue'
                }
                text={`Selon ${SOURCE_NAMES[other.source]}${other.verified ? `, vérifié le ${writeVerified(other)}` : ''}`}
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

/** Itinéraire dans l'app de cartes, et site de la paroisse. */
function ChurchLinks({ church, address }: { readonly church: Church; readonly address: string }) {
  const { lat, lon, name, url, rules } = church;
  const target = encodeURIComponent(rules === undefined ? `${name}, ${address}` : `${lat},${lon}`);
  const open = (link: string) => void Linking.openURL(link);
  return (
    <ButtonLine>
      <PillButton
        isMain
        label="Itinéraire"
        onPress={() => open(`https://www.google.com/maps/dir/?api=1&destination=${target}`)}
        style={WIDE_BUTTON}
      />
      {/^https?:/u.test(url) && (
        <PillButton label="Site internet" onPress={() => open(url)} style={WIDE_BUTTON} />
      )}
    </ButtonLine>
  );
}

function ComingSlots({ slots, today }: { readonly slots: readonly Slot[]; readonly today: string }) {
  const days = [...new Set(slots.map(([day]) => day))].slice(0, SHOWN_DAYS);
  return (
    <>
      <SectionTitle>Prochaines confessions</SectionTitle>
      {days.length === 0 ? (
        <EmptyCard>Aucune date à venir dans ce relevé.</EmptyCard>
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
function UsualHours({ church: { rules, sentences = [], note } }: { readonly church: Church }) {
  if (rules !== undefined && rules.length > 0) {
    return (
      <>
        <SectionTitle>Horaires habituels</SectionTitle>
        <HourLines lines={rules.map((rule) => ({ words: writeRule(rule), note: rule[5] }))} />
      </>
    );
  }
  if (sentences.length > 0) {
    const lines = sentences.map((words) => ({ words: writeSentence(words) }));
    const hidden = lines.slice(SHOWN_SENTENCES);
    return (
      <>
        <SectionTitle>Horaires annoncés</SectionTitle>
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
  readonly releaseDate: string;
};

/** « Vérifiez avant de partir » : l'âge de l'horaire, sa source, et où le corriger. */
function CheckNotice({ church, today, releaseDate }: CheckNoticeProps) {
  const { source, page = '', id, indication } = church;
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
      {source === 'm' && words('Horaires relevés à la main le 23 décembre 2026.')}
      {source === 'c' && (
        <>
          {words(
            `Confessio a lu ces horaires sur le site de la paroisse. Relevé du ${writeDate(releaseDate)}.`,
          )}
          <CreditLink address={`https://confessio.fr/church/${id}`}>
            Signaler une erreur sur Confessio
          </CreditLink>
        </>
      )}
      {source !== 'm' && source !== 'c' && (
        <>
          {words(`${age}Dernière vérification : ${writeVerified(church)}.`)}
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
