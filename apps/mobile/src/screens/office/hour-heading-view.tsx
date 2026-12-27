import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusIfChosen } from '../../accessibility/chosen-page';
import { useDevotions } from '../../companion/use-texts';
import { usePhoneHour, useToday } from '../../liturgy/use-today';
import { useFavourite } from '../../personal/use-personal';
import { useReadingColumn, useTitleFit } from '../../reading/use-reading-column';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE, TARGET } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { LinkButton } from '../../ui/button';
import { formatLongDate } from '../../ui/liturgical-words';
import { PAGE_MARGIN } from '../../ui/page';
import { RoundButton } from '../../ui/pills';
import { resolvePageTitle } from '../../ui/title-size';
import { YearNotice } from '../../ui/year-notice';
import { useHourChoice } from './hour-choice';
import { HourCover } from './hour-cover';
import { HourGrid } from './hour-grid';
import type { HourHeading, SaidOffice } from './hour-heading';
import { formatHourKey, type HourAddress } from './hour-place';
import { findOtherDay } from './hour-request';
import { nameHour, nameHourInLatin } from './hours';
import { TitleDot } from './title-dot';

/** « vendredi 25 décembre ». */
const formatDay = (date: string): string => formatLongDate(date, false).toLowerCase();

/**
 * Ce que l'heure dit d'un autre soir que le sien, ou des Vêpres d'un office qui en a deux : « Premières Vêpres du vendredi
 * 25 décembre », « Secondes Vêpres », « Office du vendredi 25 décembre » à Complies.
 */
function describeEvening({ nextDay, vespers }: SaidOffice): string | null {
  if (vespers === 'second') return 'Secondes Vêpres';
  if (nextDay === null) return null;
  return `${vespers === 'first' ? 'Premières Vêpres' : 'Office'} du ${formatDay(nextDay)}`;
}

/** Haut de la page d'une heure : la gravure et la date, les huit heures, puis le titre de l'heure et son office. */
export function HourHeadingView({ heading }: { readonly heading: HourHeading }) {
  const { office } = heading;
  return (
    <View>
      <FullWidthHead heading={heading} />
      <HourTitle shown={heading} />
      {office !== null && <OfficeLines office={office} />}
      <YearNotice isVerified={heading.isVerifiedYear} />
    </View>
  );
}

/** Ce qui sort de la colonne du texte. Son fond est opaque : le fil de la page ne commence qu'au titre de l'heure. */
function FullWidthHead({ heading }: { readonly heading: HourHeading }) {
  const { colors, shape } = useAppTheme();
  const { left, right } = useSafeAreaInsets();
  const { paddingLeft, paddingRight, columnWidth } = useReadingColumn();
  const bleed = { marginLeft: -paddingLeft - left, marginRight: -paddingRight - right };
  const sides = shape.isWide
    ? { paddingLeft: paddingLeft + left, paddingRight: paddingRight + right }
    : { paddingLeft: PAGE_MARGIN + left, paddingRight: PAGE_MARGIN + right };
  return (
    <View style={[styles.head, bleed, { backgroundColor: colors.background }]}>
      <HourCover date={heading.date} color={heading.office?.colorLine?.color ?? null} />
      <View style={[styles.hours, sides]}>
        <HourGrid shown={heading} width={shape.isWide ? columnWidth : shape.width - 2 * PAGE_MARGIN} />
        <OtherDayLink shown={heading} />
      </View>
    </View>
  );
}

/** Passé minuit, l'heure de la veille ; sur un autre jour, celle d'aujourd'hui. */
function OtherDayLink({ shown }: { readonly shown: HourAddress }) {
  const today = useToday();
  const phoneHour = usePhoneHour();
  const { choose } = useHourChoice();
  const other = findOtherDay(shown, { today, phoneHour });
  if (other === null) return null;
  return (
    <LinkButton
      label={`${other.label}, ${formatDay(other.date)}`}
      onPress={() => choose({ date: other.date, hour: other.hour })}
      isCentered
    />
  );
}

/** « Ad Laudes », et son cœur. Le lecteur d'écran dit le nom français de l'heure. */
function HourTitle({ shown }: { readonly shown: HourAddress }) {
  const { shape } = useAppTheme();
  const titleRef = useFocusIfChosen(formatHourKey(shown));
  const { isKept, toggle } = useFavourite({ kind: 'hour', id: shown.hour });
  const isBare = useDevotions() !== null;
  const title = nameHourInLatin(shown.hour);
  const fit = useTitleFit(title);
  const titleSize = resolvePageTitle(shape, { ...fit, columnWidth: fit.columnWidth - TARGET.normal });
  return (
    <View style={styles.titleRow}>
      <TitleDot lineHeight={TARGET.normal} />
      <AppText
        ref={titleRef}
        type="part"
        heading
        accessibilityLabel={nameHour(shown.hour)}
        style={[styles.title, titleSize]}
      >
        {title}
      </AppText>
      {!isBare && (
        <RoundButton
          icon="heart"
          label={isKept ? 'Retirer des favoris' : 'Ajouter aux favoris'}
          isActive={isKept}
          onPress={toggle}
        />
      )}
    </View>
  );
}

function OfficeLines({ office }: { readonly office: SaidOffice }) {
  const { title } = office;
  const evening = describeEvening(office);
  return (
    <>
      <AppText type="ui" family={FONT.text} tone="inkSoft" language={title === null ? 'fr' : 'la'}>
        {title ?? 'Cet office n’a pas de titre dans nos textes.'}
      </AppText>
      {evening !== null && (
        <AppText type="ui" family={FONT.text} tone="inkSoft" numerals="oldstyle">
          {evening}
        </AppText>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  // La page de lecture laisse un blanc en haut de son texte : la gravure le reprend.
  head: { marginTop: -SPACE[3] },
  hours: { gap: SPACE[2], paddingTop: SPACE[4], paddingBottom: SPACE[4] },
  titleRow: { flexDirection: 'row', alignItems: 'center', minHeight: TARGET.normal },
  title: { flexGrow: 1, flexShrink: 1 },
});
