import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useDayWords } from '../../companion/use-texts';
import { matchGospel } from '../../liturgy/gospel-name';
import { useSettings } from '../../preferences/settings-context';
import { useAppTheme } from '../../theme/app-theme';
import { SPACE, STROKE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { AppText } from '../../ui/app-text';
import { Touchable } from '../../ui/touchable';
import { useFirstVerse } from '../gospel/use-first-verse';
import type { TodayContent } from './today-content';

type DayPhrase = {
  /** « Saint Luc 2, 33 (Bible Fillion) ». */
  readonly origin: string;
  readonly text: string;
  readonly language: 'la' | 'fr';
};

/** Entre guillemets, sauf un verset qui a déjà les siens. */
const quote = (text: string): string => (/[«»]/u.test(text) ? text : `« ${text} »`);

/** Phrase choisie dans la bibliothèque, si elle est de l'évangile que l'app ouvre ; sinon, le premier verset de celui-ci. */
function useDayPhrase({ day: { date }, gospelReference }: TodayContent): DayPhrase | null {
  const { language } = useSettings().settings;
  const words = useDayWords();
  const gospel = words?.gospels[date];
  const isOtherGospel = gospel !== undefined && matchGospel(gospel, gospelReference) === null;
  const chosen = isOtherGospel ? undefined : words?.verses[date];
  const first = useFirstVerse(chosen === undefined ? gospelReference : null);
  if (chosen !== undefined) {
    const { reference: origin, latin, french } = chosen;
    return language === 'latin'
      ? { origin, text: latin, language: 'la' }
      : { origin, text: quote(french), language: 'fr' };
  }
  if (first === null) return null;
  return { origin: `${first.reference} (${first.bible.name})`, text: quote(first.text), language: 'fr' };
}

/** Phrase de l'évangile du jour, et le lien qui l'ouvre ; rien si aucune Bible française n'a ce passage. */
export function DayVerse({ today }: { readonly today: TodayContent }) {
  const router = useRouter();
  const { colors, shape } = useAppTheme();
  const phrase = useDayPhrase(today);
  if (phrase === null) return null;
  const size = 25 * shape.fontScale;
  return (
    <View style={styles.verse}>
      <AppText type="small" family={FONT.text} tone="inkSoft">
        {phrase.origin}
      </AppText>
      <AppText
        type="lead"
        family={FONT.text}
        language={phrase.language}
        style={[styles.words, { fontSize: size, lineHeight: size * 1.34 }]}
      >
        {phrase.text}
      </AppText>
      <Touchable
        onPress={() => router.navigate({ pathname: '/evangile', params: { date: today.day.date } })}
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
