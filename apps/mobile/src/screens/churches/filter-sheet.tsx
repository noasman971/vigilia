import { StyleSheet, View } from 'react-native';
import {
  chooseCommunity,
  chooseDay,
  countFilters,
  switchNow,
  wantsTraditional,
  type ChurchFilter,
} from '../../churches/church-filter';
import type { Community } from '../../churches/church-types';
import { COMMUNITY_SHORT_NAMES } from '../../churches/communities';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE, STROKE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { BottomSheet } from '../../ui/bottom-sheet';
import { PAGE_MARGIN } from '../../ui/page';
import { Chips, type ChipChoice } from '../../ui/pills';
import { SwitchRow } from '../../ui/switch-row';
import { ChurchButton, ChurchButtons } from './church-buttons';
import { DayChoice } from './day-choice';
import { writeSeeButton } from './filter-words';

type FilterSheetProps = {
  readonly visible: boolean;
  readonly filter: ChurchFilter;
  /** Églises de la vue qui répondent. */
  readonly count: number;
  readonly timeZone: string;
  readonly now: Date;
  readonly onChange: (filter: ChurchFilter) => void;
  readonly onTraditional: (isOn: boolean) => void;
  readonly onClear: () => void;
  readonly onClose: () => void;
};

const EVERY = 'all';
const COMMUNITIES: readonly ChipChoice<Community | typeof EVERY>[] = [
  { value: EVERY, label: 'Toutes' },
  ...(Object.entries(COMMUNITY_SHORT_NAMES) as [Community, string][]).map(([value, label]) => ({
    value,
    label,
  })),
];

/** Tous les filtres, avec le nombre d'églises qui répondent. */
export function FilterSheet(props: FilterSheetProps) {
  const { visible, filter, count, timeZone, now, onChange, onTraditional, onClear, onClose } = props;
  return (
    <BottomSheet visible={visible} title="Filtrer les églises" variant="tall" onClose={onClose}>
      <FilterTitle>Jour de confession</FilterTitle>
      <View style={styles.bleed}>
        <DayChoice
          {...{ timeZone, now }}
          day={filter.day}
          onChoose={(day) => onChange(chooseDay(filter, day))}
        />
      </View>
      <SwitchRow
        label="Confession maintenant"
        value={filter.isNow}
        onChange={(isNow) => onChange(switchNow(filter, isNow))}
      />
      <AppText type="small" family={FONT.text} tone="inkSoft" style={styles.note}>
        Là où elle a commencé, et où l’on sait quand elle finit.
      </AppText>
      <Line />
      <SwitchRow
        label="Heure connue"
        value={filter.isTimed}
        onChange={(isTimed) => onChange({ ...filter, isTimed })}
      />
      <Line />
      <SwitchRow label="Messe traditionnelle" value={wantsTraditional(filter)} onChange={onTraditional} />
      <FilterTitle>Communauté</FilterTitle>
      <View style={styles.bleed}>
        <Chips
          label="Communauté"
          choices={COMMUNITIES}
          value={filter.community ?? EVERY}
          onChange={(chosen) => onChange(chooseCommunity(filter, chosen === EVERY ? null : chosen))}
        />
      </View>
      <View style={styles.buttons}>
        <ChurchButtons>
          <ChurchButton label="Tout effacer" isDisabled={countFilters(filter) === 0} onPress={onClear} />
          <ChurchButton isMain label={writeSeeButton(count)} onPress={onClose} />
        </ChurchButtons>
      </View>
    </BottomSheet>
  );
}

function FilterTitle({ children }: { readonly children: string }) {
  return (
    <AppText type="label" heading style={styles.title}>
      {children}
    </AppText>
  );
}

function Line() {
  const { colors } = useAppTheme();
  return <View style={{ height: STROKE.hair, backgroundColor: colors.hairline }} />;
}

const styles = StyleSheet.create({
  title: { paddingTop: SPACE[4], paddingBottom: SPACE[3] },
  // Les cases et les pastilles ont déjà la marge d'une page.
  bleed: { marginHorizontal: -PAGE_MARGIN },
  note: { marginTop: -SPACE[2], paddingBottom: SPACE[3] },
  buttons: { paddingTop: SPACE[5] },
});
