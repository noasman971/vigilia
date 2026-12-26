import { StyleSheet, View } from 'react-native';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE, STROKE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { Icon } from '../../ui/icon';
import { RoundButton } from '../../ui/pills';
import { Touchable } from '../../ui/touchable';
import { namePsalm } from './psalter';

const ARROW_SIZE = 18;

type BibleHeaderProps = {
  readonly psalm: number;
  readonly isBookmarked: boolean;
  readonly onSearch: () => void;
  readonly onOptions: () => void;
  readonly onChoosePsalm: () => void;
  readonly onBookmark: () => void;
};

/** En-tête de la Bible, qui reste en haut : chercher, régler, changer de psaume, poser un signet. */
export function BibleHeader(props: BibleHeaderProps) {
  const { psalm, isBookmarked, onSearch, onOptions, onChoosePsalm, onBookmark } = props;
  const { colors } = useAppTheme();
  return (
    <View style={[styles.header, { borderColor: colors.hairline }]}>
      <View style={styles.line}>
        <AppText type="mass" heading style={styles.grow}>
          Bible
        </AppText>
        <RoundButton icon="search" label="Chercher dans la Bible" onPress={onSearch} />
        <RoundButton icon="menu" label="Options de lecture" onPress={onOptions} />
      </View>
      <View style={styles.line}>
        <Touchable
          accessibilityLabel={`${namePsalm(psalm)}, choisir un psaume`}
          onPress={onChoosePsalm}
          style={styles.choice}
        >
          <AppText type="ui" family={FONT.touchStrong}>
            {namePsalm(psalm)}
          </AppText>
          <Icon name="down" size={ARROW_SIZE} />
        </Touchable>
        <RoundButton
          icon="bookmark"
          label="Signet sur ce psaume"
          isActive={isBookmarked}
          onPress={onBookmark}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { borderBottomWidth: STROKE.hair },
  line: { flexDirection: 'row', alignItems: 'center', paddingLeft: SPACE[5], paddingRight: SPACE[2] },
  grow: { flexGrow: 1, flexShrink: 1 },
  choice: {
    flexGrow: 1,
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: SPACE[2],
  },
});
