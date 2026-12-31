import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE, STROKE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { Icon } from '../../ui/icon';
import { RoundButton } from '../../ui/pills';
import { Touchable } from '../../ui/touchable';

const ARROW_SIZE = 18;
/** Fin d'un nom dans une case à sa mesure : Android 15 passerait sinon son dernier mot à la ligne (voir `AppText`). */
const END_ROOM = String.fromCharCode(0xa0);

type BibleHeaderProps = {
  /** « Genèse 1 ». */
  readonly chapterName: string;
  /** « Fillion », ou « Fillion et Vulgate ». */
  readonly versionName: string;
  readonly isBookmarked: boolean;
  /** « Écouter », si ce chapitre peut se lire à voix haute. */
  readonly listenButton: ReactNode;
  readonly onSearch: () => void;
  readonly onOptions: () => void;
  readonly onChooseChapter: () => void;
  readonly onChooseVersion: () => void;
  readonly onBookmark: () => void;
};

/** En-tête de la Bible, qui reste en haut : chercher, régler, changer de chapitre ou de version, poser un signet. */
export function BibleHeader(props: BibleHeaderProps) {
  const { chapterName, versionName, isBookmarked, onChooseChapter, onChooseVersion } = props;
  const { colors } = useAppTheme();
  return (
    <View style={[styles.header, { borderColor: colors.hairline }]}>
      <View style={styles.line}>
        <AppText type="mass" heading style={styles.grow}>
          Bible
        </AppText>
        {props.listenButton}
        <RoundButton icon="search" label="Chercher dans la Bible" onPress={props.onSearch} />
        <RoundButton icon="menu" label="Options de lecture" onPress={props.onOptions} />
      </View>
      <View style={styles.line}>
        <Touchable
          accessibilityLabel={`${chapterName}, choisir un livre et un chapitre`}
          onPress={onChooseChapter}
          style={styles.chapter}
        >
          <AppText type="ui" family={FONT.touchStrong} style={styles.chapterName}>
            {chapterName + END_ROOM}
          </AppText>
          <Icon name="down" size={ARROW_SIZE} />
        </Touchable>
        <Touchable
          accessibilityLabel={`${versionName}, changer de version`}
          onPress={onChooseVersion}
          style={styles.version}
        >
          <AppText type="label" family={FONT.touch} tone="inkSoft" style={styles.versionName}>
            {versionName + END_ROOM}
          </AppText>
        </Touchable>
        <RoundButton
          icon="bookmark"
          label="Signet sur ce chapitre"
          isActive={isBookmarked}
          onPress={props.onBookmark}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { borderBottomWidth: STROKE.hair },
  line: { flexDirection: 'row', alignItems: 'center', paddingLeft: SPACE[5], paddingRight: SPACE[2] },
  grow: { flexGrow: 1, flexShrink: 1 },
  chapter: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: SPACE[2],
  },
  chapterName: { flexShrink: 1 },
  version: { maxWidth: '46%', paddingHorizontal: SPACE[2] },
  versionName: { textAlign: 'right' },
});
