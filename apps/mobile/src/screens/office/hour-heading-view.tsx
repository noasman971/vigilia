import { StyleSheet, View } from 'react-native';
import { useFocusIfChosen } from '../../accessibility/chosen-page';
import { usePhoneHour, useToday } from '../../liturgy/use-today';
import { useTitleFit } from '../../reading/use-reading-column';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { LinkButton } from '../../ui/button';
import { TitlePageDate } from '../../ui/date-button';
import { ColorLineRow } from '../../ui/day-lines';
import { DoubleRule } from '../../ui/double-rule';
import { formatLongDate } from '../../ui/liturgical-words';
import { resolvePageTitle } from '../../ui/title-size';
import { YearNotice } from '../../ui/year-notice';
import { useHourChoice } from './hour-choice';
import type { HourHeading, SaidOffice } from './hour-heading';
import { formatHourKey, type HourAddress } from './hour-place';
import { findOtherDay } from './hour-request';
import { HourGrid } from './hour-grid';
import { nameHour } from './hours';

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

/** Page de titre d'une heure : son jour, toujours écrit ; son nom ; l'office qu'elle dit ; les heures du jour. */
export function HourHeadingView({ heading }: { readonly heading: HourHeading }) {
  const { shape } = useAppTheme();
  const name = nameHour(heading.hour);
  const titleSize = resolvePageTitle(shape, useTitleFit(name));
  const titleRef = useFocusIfChosen(formatHourKey(heading));
  return (
    <View>
      <TitlePageDate date={heading.date} />
      <OtherDayLink shown={heading} />
      <DoubleRule />
      <View style={styles.titlePage}>
        <AppText ref={titleRef} type="part" heading style={[styles.centered, titleSize]}>
          {name}
        </AppText>
        {heading.office !== null && <OfficeLines office={heading.office} />}
        <YearNotice isVerified={heading.isVerifiedYear} isCentered />
      </View>
      <DoubleRule isEnd />
      <HourGrid shown={heading} />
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

function OfficeLines({ office }: { readonly office: SaidOffice }) {
  const { title, colorLine } = office;
  const evening = describeEvening(office);
  return (
    <>
      <AppText
        type="ui"
        family={FONT.text}
        language={title === null ? 'fr' : 'la'}
        textBreakStrategy="balanced"
        style={styles.centered}
      >
        {title ?? 'Cet office n’a pas de titre dans nos textes.'}
      </AppText>
      {evening !== null && (
        <AppText type="ui" family={FONT.text} tone="inkSoft" numerals="oldstyle" style={styles.centered}>
          {evening}
        </AppText>
      )}
      {colorLine === null ? (
        <AppText type="ui" family={FONT.text} style={styles.centered}>
          Couleur non déterminée.
        </AppText>
      ) : (
        <ColorLineRow line={colorLine} isCentered />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  centered: { textAlign: 'center' },
  titlePage: { gap: SPACE[3], paddingVertical: SPACE[4] },
});
