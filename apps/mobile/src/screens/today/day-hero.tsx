import { useRouter } from 'expo-router';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { nameDay } from '../../companion/texts';
import { useDayWords } from '../../companion/use-texts';
import { findDayMoment } from '../../gravures/choose-gravure';
import { Engraving } from '../../gravures/engraving';
import type { ScreenShape } from '../../layout/screen-shape';
import { formatCelebrationLink } from '../../liturgy/celebration-name';
import { describeDayLines } from '../../liturgy/day-line';
import { usePhoneHour } from '../../liturgy/use-today';
import { usePersonal } from '../../personal/use-personal';
import { useSettingControls } from '../../preferences/settings-context';
import { preferences } from '../../preferences/store';
import { useAppTheme } from '../../theme/app-theme';
import type { Ground } from '../../theme/day-palette';
import { RADIUS, SPACE, TARGET } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { useDayGround } from '../../theme/use-ground';
import { AppText } from '../../ui/app-text';
import { ColorDot } from '../../ui/color-dot';
import { Fade } from '../../ui/fade';
import { formatLongDate } from '../../ui/liturgical-words';
import { PillButton, RoundButton } from '../../ui/pills';
import { resolveTitleSize } from '../../ui/title-size';
import { Touchable } from '../../ui/touchable';
import { MISSING_TITLE_TEXT } from '../calendar/day-words';
import { toggleChurchTheme } from './church-theme';
import { isEvening, selectFirstPrayer } from './day-moment';
import { HERO_PADDING, resolveHeroColumn } from './hero-sizes';
import { useHourLink } from './hour-link';
import type { TodayContent } from './today-content';
import { useAngelus } from './use-angelus';

/** Le titre remonte sur le pied de la gravure, déjà à la couleur du jour. */
const TITLE_RISE = 34;
/** Où la gravure commence à se fondre dans la couleur du jour, et où elle a disparu. */
const FADE = { from: 0.58, to: 0.98 } as const;
const PILL_DOT = 12;
/** Transparences écrites en fin de « #rrggbb » : papier sur la gravure, pastille du jour, trait d'un bouton. */
const ALPHA = { paper: 'e6', pill: 'a8', border: 'b0' } as const;

/** Un téléphone couché, une tablette : la gravure ne prend pas tout l'écran. */
function selectRatio({ isShort, isWide }: ScreenShape): number {
  if (isShort) return 390 / 130;
  return isWide ? 390 / 236 : 390 / 424;
}

/** Haut de l'accueil : la gravure du moment à l'encre du jour, la date, la fête, et de quoi prier tout de suite. */
export function DayHero({ today }: { readonly today: TodayContent }) {
  const { name, colors, shape } = useAppTheme();
  const { top } = useSafeAreaInsets();
  const ground = useDayGround(today.day.color?.color ?? null);
  const moment = findDayMoment(usePhoneHour());
  const isChurch = name === 'church';
  return (
    <View style={{ backgroundColor: isChurch ? colors.background : ground.ground }}>
      {!isChurch && (
        <View>
          <Engraving name={moment} ink={ground.ink} ratio={selectRatio(shape)} />
          <Fade color={ground.ground} {...FADE} />
        </View>
      )}
      <TopLine ground={ground} />
      <View style={[styles.words, isChurch ? { paddingTop: top + SPACE[18] } : styles.risen]}>
        <DayPill today={today} ground={ground} />
        <View>
          <DayTitle title={today.day.title} color={ground.onGround} />
          <FrenchTitle date={today.day.date} color={ground.onGround} />
        </View>
        <FirstButtons today={today} ground={ground} />
      </View>
    </View>
  );
}

/** « Bonsoir », puis « Église » et les réglages, sur la gravure. */
function TopLine({ ground }: { readonly ground: Ground }) {
  const { name, colors } = useAppTheme();
  const { top } = useSafeAreaInsets();
  const { settings, updateSettings } = useSettingControls();
  const { firstName } = usePersonal();
  const router = useRouter();
  const greeting = isEvening(usePhoneHour()) ? 'Bonsoir' : 'Bonjour';
  const paper = name === 'light' ? colors.paper + ALPHA.paper : colors.block;
  // De nuit, l'encre du jour serait trop sombre sur le bouton.
  const ink = name === 'light' ? ground.ink : undefined;
  return (
    <View pointerEvents="box-none" style={[styles.topLine, { top: top + SPACE[2] }]}>
      <View style={styles.greeting}>
        <View style={[styles.greetingPill, { backgroundColor: paper }]}>
          <AppText type="ui" family={FONT.touchStrong} numberOfLines={1}>
            {firstName === '' ? greeting : `${greeting}, ${firstName}`}
          </AppText>
        </View>
      </View>
      <RoundButton
        icon="church"
        label="Église, lumière très faible"
        isOnPicture
        isActive={settings.theme === 'church'}
        color={ink}
        onPress={() => updateSettings({ theme: toggleChurchTheme(settings.theme, preferences) })}
      />
      <RoundButton
        icon="settings"
        label="Réglages"
        isOnPicture
        color={ink}
        onPress={() => router.navigate('/reglages')}
      />
    </View>
  );
}

type OnGroundProps = { readonly today: TodayContent; readonly ground: Ground };

/** « Samedi 26 décembre 2026, rouge, 2ᵉ classe ». Une touche ouvre le calendrier. */
function DayPill({ today: { day }, ground }: OnGroundProps) {
  const router = useRouter();
  const { colors, shape } = useAppTheme();
  const [line] = describeDayLines(day);
  const date = formatLongDate(day.date);
  const join = (words: string | undefined) =>
    words === undefined ? date : `${date}, ${words.charAt(0).toLowerCase()}${words.slice(1)}`;
  return (
    <Touchable
      accessibilityLabel={join(line?.spoken)}
      accessibilityHint="Ouvre le calendrier."
      onPress={() => router.navigate('/calendrier')}
      style={styles.date}
    >
      {/* Sans largeur au plus, le point de couleur pousse un texte de deux lignes hors de la marge. */}
      <View
        style={[
          styles.pill,
          { maxWidth: resolveHeroColumn(shape), backgroundColor: colors.rim + ALPHA.pill },
        ]}
      >
        {line !== undefined && <ColorDot color={line.color} allowed={line.allowedColor} size={PILL_DOT} />}
        <AppText
          type="small"
          family={FONT.text}
          numerals="lining"
          style={[styles.shrink, { color: ground.onGround }]}
        >
          {join(line?.written)}
        </AppText>
      </View>
    </Touchable>
  );
}

/** Titre latin du jour ; un titre absent s'affiche absent. */
function DayTitle({ title, color }: { readonly title: string; readonly color: string }) {
  const { shape } = useAppTheme();
  const { scale: density } = useWindowDimensions();
  const isMissing = title === '';
  const shown = isMissing ? MISSING_TITLE_TEXT : title;
  const columnWidth = resolveHeroColumn(shape);
  const size = resolveTitleSize('day', shape, { title: shown, density, columnWidth });
  return (
    <AppText type="day" heading language={isMissing ? 'fr' : 'la'} style={[size, { color }]}>
      {shown}
    </AppText>
  );
}

/** Nom français du jour, si la bibliothèque le donne. */
function FrenchTitle({ date, color }: { readonly date: string; readonly color: string }) {
  const title = nameDay(useDayWords(), date);
  if (title === null) return null;
  return (
    <AppText type="ui" family={FONT.text} style={{ color }}>
      {title}
    </AppText>
  );
}

/** La prière du moment, et la messe du jour. */
function FirstButtons({ today: { day, celebration }, ground }: OnGroundProps) {
  const router = useRouter();
  const { label, address } = selectFirstPrayer(usePhoneHour(), useHourLink(), useAngelus());
  const plain = {
    ground: 'transparent',
    ink: ground.onGround,
    border: ground.onGround + ALPHA.border,
  } as const;
  return (
    <View style={styles.buttons}>
      <PillButton label={label} paint={ground.pill} onPress={() => router.navigate(address)} />
      <PillButton
        label={formatCelebrationLink(celebration)}
        paint={plain}
        onPress={() => router.navigate({ pathname: '/messe', params: { date: day.date } })}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  topLine: {
    position: 'absolute',
    left: SPACE[4],
    right: SPACE[3],
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE[2],
  },
  greeting: { flex: 1, alignItems: 'flex-start' },
  greetingPill: {
    minHeight: TARGET.minimum,
    justifyContent: 'center',
    paddingHorizontal: SPACE[4],
    borderRadius: RADIUS.round,
  },
  words: { gap: SPACE[3], paddingHorizontal: HERO_PADDING, paddingBottom: SPACE[6] },
  risen: { marginTop: -TITLE_RISE },
  // La touche dépasse la pastille en haut et en bas : la page garde ses distances.
  date: { alignSelf: 'flex-start', marginVertical: -SPACE[2] },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE[2],
    paddingVertical: SPACE[1],
    paddingLeft: SPACE[3],
    paddingRight: SPACE[4],
    borderRadius: RADIUS.card,
  },
  shrink: { flexShrink: 1 },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACE[3], marginTop: SPACE[1] },
});
