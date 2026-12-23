import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useAppTheme } from '../theme/app-theme';
import { SPACE, STROKE } from '../theme/tokens';
import { FONT, resolveTypeSize } from '../theme/typography';
import { AppText } from './app-text';
import { Icon } from './icon';
import { formatLongDate } from './liturgical-words';
import { Touchable } from './touchable';

const CALENDAR_ICON_EM = 1.2;

const describeDate = (date: string) => {
  const words = formatLongDate(date);
  return { words, spoken: `${words}, ouvrir le calendrier` };
};

/** Date d'une page de titre : au milieu, soulignée ; elle ouvre le calendrier. */
export function TitlePageDate({ date }: { readonly date: string }) {
  const { colors, shape } = useAppTheme();
  const router = useRouter();
  const { words, spoken } = describeDate(date);
  return (
    <Touchable
      accessibilityLabel={spoken}
      onPress={() => router.navigate('/calendrier')}
      style={[styles.centered, shape.isNarrow && styles.apart]}
    >
      <View style={[styles.underline, { borderColor: colors.contour }]}>
        <AppText type="ui" family={FONT.text} numerals="oldstyle" style={styles.centeredText}>
          {words}
        </AppText>
      </View>
    </Touchable>
  );
}

type ThreadDateProps = {
  readonly date: string;
  /** Aujourd'hui l'écrit plus grand que la messe. */
  readonly type: 'lead' | 'ui';
};

/** Date posée à côté du fil, avec son icône ; elle ouvre le calendrier. */
export function ThreadDate({ date, type }: ThreadDateProps) {
  const { colors, shape } = useAppTheme();
  const router = useRouter();
  const { words, spoken } = describeDate(date);
  const { fontSize } = resolveTypeSize(type, shape.fontScale, shape.width);
  return (
    <Touchable
      accessibilityLabel={spoken}
      onPress={() => router.navigate('/calendrier')}
      style={styles.besideThread}
    >
      <AppText type={type} numerals="oldstyle" style={styles.shrink}>
        {words}
      </AppText>
      <Icon name="calendar" size={fontSize * CALENDAR_ICON_EM} color={colors.inkSoft} />
    </Touchable>
  );
}

const styles = StyleSheet.create({
  centered: { alignSelf: 'center', paddingHorizontal: SPACE[3] },
  apart: { marginBottom: SPACE[3] },
  underline: { borderBottomWidth: STROKE.hair },
  centeredText: { textAlign: 'center' },
  besideThread: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    justifyContent: 'flex-start',
    gap: SPACE[2],
    marginHorizontal: -SPACE[1],
    paddingHorizontal: SPACE[1],
  },
  shrink: { flexShrink: 1 },
});
