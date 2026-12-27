import type { LiturgicalColor } from '@vigilia/liturgy-engine';
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Engraving } from '../../gravures/engraving';
import { useDevotions } from '../../companion/use-texts';
import { useToday } from '../../liturgy/use-today';
import { useAppTheme } from '../../theme/app-theme';
import { COLORS, SPACE, STROKE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { useDayGround } from '../../theme/use-ground';
import { AppText } from '../../ui/app-text';
import { Fade } from '../../ui/fade';
import { formatLongDate } from '../../ui/liturgical-words';
import { useGoBack } from '../../ui/page';
import { RoundButton } from '../../ui/pills';
import { Touchable } from '../../ui/touchable';

/** Hauteur de la gravure ; moins sur un téléphone couché, et sans gravure (« Église »). */
const COVER_HEIGHT = { tall: 250, short: 168, bare: 104 } as const;
/** Où le bas de la gravure commence à se fondre dans la page, et où il y est tout à fait. */
const FADE = { from: 0.74, to: 0.96 } as const;
/** Place libre à gauche du clerc de la gravure : la date y tient sur deux lignes. */
const WORDS_WIDTH = 124;
/**
 * La case épouse la date, soulignée par son bord : Android 15 peut en rejeter le dernier mot hors de la case (`AppText` dit
 * pourquoi). Cette espace de la fin élargit la case ; elle ne compte pas dans la ligne.
 */
const INK_ROOM = ' ';

type HourCoverProps = {
  readonly date: string;
  /** `null` : pas encore calculée. */
  readonly color: LiturgicalColor | null;
};

/** Haut de l'office : sa gravure, son nom, la date, « Retour ». Il va d'un bord à l'autre de l'écran. */
export function HourCover({ date, color }: HourCoverProps) {
  const { name, colors, shape } = useAppTheme();
  const { left, right } = useSafeAreaInsets();
  const { ink } = useDayGround(color);
  const goBack = useGoBack();
  const isBare = name === 'church';
  const height = COVER_HEIGHT[isBare ? 'bare' : shape.isShort ? 'short' : 'tall'];
  return (
    <View style={[styles.cover, { minHeight: height, paddingLeft: SPACE[5] + left }]}>
      {!isBare && (
        <>
          <Engraving name="office" ink={ink} style={StyleSheet.absoluteFill} />
          <Fade color={colors.background} {...FADE} />
        </>
      )}
      <CoverWords date={date} ink={isBare ? colors.ink : COLORS.light.ink} />
      <View style={[styles.back, { right: SPACE[3] + right }]}>
        <RoundButton icon="arrowLeft" label="Retour" isOnPicture onPress={goBack} />
      </View>
    </View>
  );
}

/** « Office », et le jour, qui ouvre le calendrier. Sur le papier de la gravure, l'encre reste sombre dans chaque thème. */
function CoverWords({ date, ink }: { readonly date: string; readonly ink: string }) {
  const { shape } = useAppTheme();
  const router = useRouter();
  const today = useToday();
  const isBare = useDevotions() !== null;
  // L'année ne s'écrit que si ce n'est pas celle du téléphone ; le lecteur d'écran, lui, la dit toujours.
  const written = formatLongDate(date, date.slice(0, 4) !== today.slice(0, 4));
  return (
    <View style={{ maxWidth: WORDS_WIDTH * shape.fontScale }}>
      <AppText type="day" heading style={{ color: ink }}>
        Office
      </AppText>
      <Touchable
        accessibilityLabel={`${formatLongDate(date)}, ouvrir le calendrier`}
        onPress={() => router.navigate('/calendrier')}
        style={styles.date}
      >
        <View style={!isBare && [styles.underline, { borderColor: ink }]}>
          <AppText type="ui" family={FONT.text} numerals="oldstyle" style={{ color: ink }}>
            {`${written.replace(' ', '\n')}${INK_ROOM}`}
          </AppText>
        </View>
      </Touchable>
    </View>
  );
}

const styles = StyleSheet.create({
  cover: { paddingTop: SPACE[4], alignItems: 'flex-start' },
  back: { position: 'absolute', top: SPACE[3] },
  date: { alignSelf: 'flex-start' },
  underline: { borderBottomWidth: STROKE.hair },
});
