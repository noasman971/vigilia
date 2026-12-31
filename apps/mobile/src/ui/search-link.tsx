import { StyleSheet } from 'react-native';
import { useAppTheme } from '../theme/app-theme';
import { RADIUS, SPACE } from '../theme/tokens';
import { FONT } from '../theme/typography';
import { AppText } from './app-text';
import { Icon } from './icon';
import { PAGE_MARGIN } from './page';
import { Touchable } from './touchable';

type SearchLinkProps = {
  /** Dit par le lecteur d'écran. */
  readonly label: string;
  /** Mots pâles du champ. */
  readonly hint: string;
  readonly onPress: () => void;
};

/** Champ qui ouvre une recherche : on écrit là-bas. */
export function SearchLink({ label, hint, onPress }: SearchLinkProps) {
  const { colors } = useAppTheme();
  return (
    <Touchable
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.search, { backgroundColor: colors.block }]}
    >
      <Icon name="search" color={colors.inkSoft} />
      <AppText type="ui" family={FONT.text} tone="inkSoft" style={styles.words}>
        {hint}
      </AppText>
    </Touchable>
  );
}

const styles = StyleSheet.create({
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: SPACE[3],
    marginHorizontal: PAGE_MARGIN,
    marginBottom: SPACE[4],
    paddingHorizontal: SPACE[4],
    paddingVertical: SPACE[2],
    borderRadius: RADIUS.round,
  },
  words: { flexGrow: 1, flexShrink: 1 },
});
