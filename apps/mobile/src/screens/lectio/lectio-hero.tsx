import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Engraving } from '../../gravures/engraving';
import type { GravureName } from '../../gravures/gravure-names';
import type { FramePoint } from '../../gravures/place-in-frame';
import { useAppTheme } from '../../theme/app-theme';
import { RADIUS, SPACE } from '../../theme/tokens';
import { FONT } from '../../theme/typography';
import { useSectionGround } from '../../theme/use-ground';
import { AppText } from '../../ui/app-text';
import { Fade } from '../../ui/fade';
import { useGoBack } from '../../ui/page';
import { PillButton, RoundButton } from '../../ui/pills';

/** Le titre remonte sur le pied de la gravure. */
const RISE = 92;
const FADE = { from: 0.58, to: 0.9 } as const;
const PILL_ALPHA = 'a8';

type LectioHeroProps = {
  readonly gravure: GravureName;
  /** Largeur sur hauteur du cadre de la gravure. */
  readonly ratio: number;
  readonly focus?: FramePoint;
  /** Pastille au-dessus du titre. */
  readonly pill: string;
  readonly title: string;
  /** Sous le titre ; vide : rien. */
  readonly text: string;
  readonly button: string;
  readonly onPress: () => void;
  /** À côté du bouton. */
  readonly aside?: string;
};

/** Haut d'une page de lectio : la gravure, le titre posé sur son pied, et le bouton qui commence. */
export function LectioHero(props: LectioHeroProps): ReactNode {
  const { gravure, ratio, focus, pill, title, text, button, onPress, aside } = props;
  const goBack = useGoBack();
  const { top } = useSafeAreaInsets();
  const { name } = useAppTheme();
  const ground = useSectionGround('brown');
  const isChurch = name === 'church';
  const color = { color: ground.onGround };
  return (
    <View style={{ backgroundColor: ground.ground }}>
      {!isChurch && (
        <View>
          <Engraving name={gravure} ink={ground.ink} ratio={ratio} focus={focus} />
          <Fade color={ground.ground} from={FADE.from} to={FADE.to} />
        </View>
      )}
      <View style={[styles.hero, isChurch ? { paddingTop: top + SPACE[18] } : styles.risen]}>
        <View style={[styles.pill, { backgroundColor: `#1c1813${PILL_ALPHA}` }]}>
          <AppText type="small" family={FONT.text} numerals="lining" style={color}>
            {pill}
          </AppText>
        </View>
        <AppText type="day" heading style={color}>
          {title}
        </AppText>
        {text !== '' && (
          <AppText type="ui" family={FONT.text} style={color}>
            {text}
          </AppText>
        )}
        <View style={styles.start}>
          <PillButton label={button} paint={ground.pill} onPress={onPress} />
          {aside !== undefined && (
            <AppText type="ui" family={FONT.text} style={[color, styles.aside]}>
              {aside}
            </AppText>
          )}
        </View>
      </View>
      <View style={[styles.back, { top: top + SPACE[2] }]}>
        <RoundButton icon="arrowLeft" label="Retour" isOnPicture onPress={goBack} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { gap: SPACE[1], paddingHorizontal: SPACE[5], paddingBottom: SPACE[6] },
  risen: { marginTop: -RISE },
  pill: {
    alignSelf: 'flex-start',
    marginBottom: SPACE[2],
    paddingHorizontal: SPACE[4],
    paddingVertical: SPACE[1],
    borderRadius: RADIUS.round,
  },
  start: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: SPACE[4],
    paddingTop: SPACE[3],
  },
  aside: { flexShrink: 1 },
  back: { position: 'absolute', left: SPACE[3] },
});
