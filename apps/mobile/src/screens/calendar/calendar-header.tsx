import type { Ref } from 'react';
import { StyleSheet, View, type HostInstance } from 'react-native';
import { isVerifiedYear, UNVERIFIED_YEAR_TEXT } from '../../liturgy/day-view';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE } from '../../theme/tokens';
import { AppText } from '../../ui/app-text';
import { LinkButton } from '../../ui/button';
import { Icon } from '../../ui/icon';
import { Touchable } from '../../ui/touchable';
import { useThreadSides } from './calendar-sides';
import { computeMonthTitleSize } from './calendar-sizes';

/** Une flèche de l'en-tête. `null` : le moteur ne calcule rien de ce côté. */
export type HeaderMove = { readonly name: string; readonly onPress: () => void } | null;

export type CalendarHeaderProps = {
  /** « Décembre » ; `null` dans la vue « Année », dont l'année est le titre. */
  readonly monthName: string | null;
  readonly year: number;
  readonly previous: HeaderMove;
  readonly next: HeaderMove;
  readonly onGoToToday: () => void;
  readonly titleRef?: Ref<HostInstance>;
};

/** En-tête d'un mois ou d'une année : le titre, le précédent, le suivant, et le retour à aujourd'hui. */
export function CalendarHeader(props: CalendarHeaderProps) {
  const { monthName, year, previous, next, onGoToToday, titleRef } = props;
  const { shape, margins } = useAppTheme();
  const sides = useThreadSides(margins.rail + margins.margin, SPACE[3]);
  return (
    <View style={[styles.header, sides, shape.isNarrow && styles.stacked]}>
      <View style={styles.names}>
        <HeaderTitle monthName={monthName} year={year} titleRef={titleRef} />
        {!isVerifiedYear(year) && (
          <AppText type="small" tone="inkSoft">
            {UNVERIFIED_YEAR_TEXT}
          </AppText>
        )}
      </View>
      <View style={shape.isNarrow ? styles.commandRow : styles.commandColumn}>
        <View style={styles.arrows}>
          <ArrowButton icon="left" move={previous} label="Précédent" />
          <ArrowButton icon="right" move={next} label="Suivant" />
        </View>
        <LinkButton label="Aujourd’hui" onPress={onGoToToday} style={styles.today} />
      </View>
    </View>
  );
}

type HeaderTitleProps = Pick<CalendarHeaderProps, 'monthName' | 'year' | 'titleRef'>;

function HeaderTitle({ monthName, year, titleRef }: HeaderTitleProps) {
  const { shape } = useAppTheme();
  const size = computeMonthTitleSize(shape);
  if (monthName === null) {
    return (
      <AppText ref={titleRef} type="day" heading numerals="lining">
        {String(year)}
      </AppText>
    );
  }
  return (
    <>
      <AppText
        ref={titleRef}
        type="mass"
        heading
        accessibilityLabel={`${monthName} ${year}`}
        style={{ fontSize: size, lineHeight: size }}
      >
        {monthName}
      </AppText>
      {/* Le titre dit déjà l'année au lecteur d'écran. */}
      <AppText
        type="small"
        tone="inkSoft"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {String(year)}
      </AppText>
    </>
  );
}

type ArrowButtonProps = {
  readonly icon: 'left' | 'right';
  readonly move: HeaderMove;
  /** Nom de la flèche éteinte, qui ne mène nulle part. */
  readonly label: string;
};

function ArrowButton({ icon, move, label }: ArrowButtonProps) {
  const { colors } = useAppTheme();
  return (
    <Touchable
      accessibilityLabel={move?.name ?? label}
      disabled={move === null}
      onPress={move?.onPress}
      style={styles.arrow}
    >
      <Icon name={icon} color={move === null ? colors.contour : colors.ink} />
    </Touchable>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: SPACE[8],
    paddingBottom: SPACE[4],
  },
  // Texte agrandi : le nom du mois prend toute la largeur, les commandes passent dessous.
  stacked: { flexDirection: 'column', alignItems: 'stretch' },
  names: { flexGrow: 1, flexShrink: 1 },
  // Deux rangées de 48 dp débordent dans les marges : l'en-tête garde la hauteur de la maquette.
  commandColumn: { alignItems: 'flex-end', marginVertical: -SPACE[4] },
  commandRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  arrows: { flexDirection: 'row' },
  arrow: { alignItems: 'center' },
  today: { paddingHorizontal: SPACE[1] },
});
