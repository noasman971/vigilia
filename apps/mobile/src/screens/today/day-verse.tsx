import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useDayWords } from '../../companion/use-texts';
import { useSettings } from '../../preferences/settings-context';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE, STROKE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { Touchable } from '../../ui/touchable';

/** Verset tiré de l'évangile du jour, si la bibliothèque en donne un. */
export function DayVerse({ date }: { readonly date: string }) {
  const router = useRouter();
  const { colors, shape } = useAppTheme();
  const { language } = useSettings().settings;
  const verse = useDayWords()?.verses[date];
  if (verse === undefined) return null;
  const size = 25 * shape.fontScale;
  const isLatin = language === 'latin';
  return (
    <View style={styles.verse}>
      <AppText type="small" family={FONT.text} tone="inkSoft">
        {verse.reference}
      </AppText>
      <AppText
        type="lead"
        family={FONT.text}
        language={isLatin ? 'la' : 'fr'}
        style={[styles.words, { fontSize: size, lineHeight: size * 1.34 }]}
      >
        {isLatin ? verse.latin : `« ${verse.french} »`}
      </AppText>
      <Touchable
        onPress={() => router.navigate({ pathname: '/evangile', params: { date } })}
        style={[styles.link, { borderColor: colors.rubric }]}
      >
        <AppText type="label" family={FONT.touch}>
          Lire l’évangile du jour
        </AppText>
      </Touchable>
    </View>
  );
}

const styles = StyleSheet.create({
  verse: { alignItems: 'center', gap: SPACE[2], paddingHorizontal: SPACE[6], paddingTop: SPACE[8] },
  words: { textAlign: 'center' },
  link: { borderBottomWidth: STROKE.contour },
});
