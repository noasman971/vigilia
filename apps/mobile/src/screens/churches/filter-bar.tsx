import { ScrollView, StyleSheet, View } from 'react-native';
import { switchNow, wantsTraditional, type ChurchFilter } from '../../churches/church-filter';
import { COMMUNITY_SHORT_NAMES } from '../../churches/communities';
import { useAppTheme } from '../../theme/app-theme';
import { MAP_SHADOW, RADIUS, SPACE, STROKE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { Icon } from '../../ui/icon';
import { PAGE_MARGIN } from '../../ui/page';
import { Touchable } from '../../ui/touchable';
import { nameDay } from './filter-words';

type FilterBarProps = {
  readonly filter: ChurchFilter;
  readonly onChange: (filter: ChurchFilter) => void;
  readonly onTraditional: (isOn: boolean) => void;
  /** Ouvre les filtres : le jour et la communauté s'y choisissent. */
  readonly onOpen: () => void;
  /** Date du lieu qu'on regarde. */
  readonly today: string;
  /** Faux : la page a déjà ses cases de jours. */
  readonly hasDay?: boolean;
  /** Vrai : posées sur la carte, avec une ombre. */
  readonly isOnMap?: boolean;
};

/**
 * Filtres en pastilles, sur une ligne qui défile. Ils se combinent. Aucune ne s'ajoute ni ne s'ôte : les autres
 * bougeraient sous le doigt. « Tout effacer » est donc à côté du nombre d'églises.
 */
export function FilterBar(props: FilterBarProps) {
  const { filter, onChange, onTraditional, onOpen, today, hasDay = true, isOnMap = false } = props;
  const { day, isNow, isTimed, community } = filter;
  const dayName = nameDay(day, today);
  const communityName = community === null ? 'Communauté' : COMMUNITY_SHORT_NAMES[community];
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.line}
      style={styles.scroll}
    >
      <FilterPill
        label="Maintenant"
        spoken="Confession maintenant"
        isOn={isNow}
        onPress={() => onChange(switchNow(filter, !isNow))}
        {...{ isOnMap }}
      />
      {hasDay && (
        <FilterPill
          label={dayName}
          spoken={`Jour de confession${day === null ? '' : ` : ${dayName}`}`}
          isOn={day !== null}
          opensMore
          onPress={onOpen}
          {...{ isOnMap }}
        />
      )}
      <FilterPill
        label="Heure connue"
        isOn={isTimed}
        onPress={() => onChange({ ...filter, isTimed: !isTimed })}
        {...{ isOnMap }}
      />
      <FilterPill
        label="Messe traditionnelle"
        isOn={wantsTraditional(filter)}
        onPress={() => onTraditional(!wantsTraditional(filter))}
        {...{ isOnMap }}
      />
      <FilterPill
        label={communityName}
        spoken={community === null ? 'Communauté' : `Communauté : ${communityName}`}
        isOn={community !== null}
        opensMore
        onPress={onOpen}
        {...{ isOnMap }}
      />
    </ScrollView>
  );
}

type FilterPillProps = {
  readonly label: string;
  /** Dit par le lecteur d'écran, si les mots de la pastille ne suffisent pas. */
  readonly spoken?: string;
  readonly isOn?: boolean;
  /** Vrai : elle ouvre les filtres, au lieu de s'allumer et de s'éteindre. */
  readonly opensMore?: boolean;
  readonly isOnMap: boolean;
  readonly onPress: () => void;
};

const SIGN_SIZE = 18;

/** Une pastille : allumée, elle porte une coche, et pas seulement une autre couleur. */
function FilterPill(props: FilterPillProps) {
  const { label, spoken = label, isOn = false, opensMore = false, isOnMap, onPress } = props;
  const { colors, shape } = useAppTheme();
  const ink = isOn ? colors.background : colors.ink;
  const size = SIGN_SIZE * shape.fontScale;
  return (
    <View style={styles.place}>
      <Touchable
        accessibilityRole={opensMore ? 'button' : 'switch'}
        accessibilityLabel={spoken}
        accessibilityState={opensMore ? undefined : { checked: isOn }}
        onPress={onPress}
        style={[
          styles.pill,
          { backgroundColor: isOn ? colors.ink : colors.background },
          { borderColor: isOn ? colors.ink : colors.hairline },
          isOnMap && { boxShadow: MAP_SHADOW.button },
        ]}
      >
        {isOn && <Icon name="check" size={size} color={ink} />}
        <AppText type="label" family={FONT.touch} style={{ color: ink }}>
          {label}
        </AppText>
        {opensMore && <Icon name="down" size={size} color={ink} />}
      </Touchable>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0 },
  line: { gap: SPACE[2], paddingHorizontal: PAGE_MARGIN, paddingVertical: SPACE[1] },
  place: { justifyContent: 'center' },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE[1],
    paddingHorizontal: SPACE[4],
    borderWidth: STROKE.hair,
    borderRadius: RADIUS.round,
  },
});
