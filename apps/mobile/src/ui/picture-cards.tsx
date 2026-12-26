/** Cartes à gravure de la maquette : bandeau, carte double, tuile, ligne. Dans « Église », les mots restent seuls. */
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Engraving } from '../gravures/engraving';
import type { GravureName } from '../gravures/gravure-names';
import type { FramePoint } from '../gravures/place-in-frame';
import { useAppTheme } from '../theme/app-theme';
import type { Ground } from '../theme/day-palette';
import { RADIUS, SPACE } from '../theme/tokens';
import { FONT } from '../theme/typography';
import { AppText } from './app-text';
import { Touchable } from './touchable';

type PictureProps = {
  readonly gravure: GravureName;
  readonly focus?: FramePoint;
  /** Couleurs du bandeau et de l'encre (`useDayGround`, `useSectionGround`). */
  readonly ground: Ground;
  readonly title: string;
  readonly titleLanguage?: 'fr' | 'la';
  readonly text?: string;
  readonly textLanguage?: 'fr' | 'la';
  readonly onPress: () => void;
};

type CardWordsProps = Pick<PictureProps, 'title' | 'titleLanguage' | 'text' | 'textLanguage'> & {
  readonly color?: string;
};

function CardWords({ title, titleLanguage, text, textLanguage, color }: CardWordsProps) {
  const { colors } = useAppTheme();
  return (
    <>
      <AppText type="label" language={titleLanguage} style={{ color: color ?? colors.ink }}>
        {title}
      </AppText>
      {text !== undefined && text !== '' && (
        <AppText
          type="small"
          family={FONT.text}
          language={textLanguage}
          style={{ color: color ?? colors.inkSoft }}
        >
          {text}
        </AppText>
      )}
    </>
  );
}

const BAND_RATIO = 143 / 138;

/** Grand bandeau : la gravure à gauche, les mots sur la couleur. */
export function PictureBand({ gravure, focus, ground, onPress, ...words }: PictureProps) {
  return (
    <Touchable onPress={onPress} style={[styles.band, { backgroundColor: ground.ground }]}>
      <Engraving
        name={gravure}
        ink={ground.ink}
        ratio={BAND_RATIO}
        focus={focus}
        style={styles.bandPicture}
      />
      <View style={styles.bandWords}>
        <CardWords {...words} color={ground.onGround} />
      </View>
    </Touchable>
  );
}

/** Deux cartes côte à côte ; l'une sous l'autre si le texte est grand. */
export function PicturePair({ children }: { readonly children: ReactNode }) {
  const { shape } = useAppTheme();
  return <View style={[styles.pair, shape.isNarrow && styles.stacked]}>{children}</View>;
}

const CARD_RATIO = 173 / 126;

/** Carte d'une paire : la gravure, et les mots dessous. */
export function PictureCard({ gravure, focus, ground, onPress, ...words }: PictureProps) {
  const { colors, shape } = useAppTheme();
  return (
    <Touchable
      onPress={onPress}
      style={[styles.card, !shape.isNarrow && styles.half, { backgroundColor: colors.block }]}
    >
      <Engraving name={gravure} ink={ground.ink} ratio={CARD_RATIO} focus={focus} />
      <View style={styles.cardWords}>
        <CardWords {...words} />
      </View>
    </Touchable>
  );
}

const TILE_RATIO = { half: 173 / 130, wide: 358 / 186 } as const;

/** Tuile de Découvrir : la gravure, et le nom sur la couleur. `isWide` : toute la largeur. */
export function PictureTile({
  gravure,
  focus,
  ground,
  onPress,
  isWide = false,
  ...words
}: PictureProps & { readonly isWide?: boolean }) {
  const { shape } = useAppTheme();
  const isHalf = !isWide && !shape.isNarrow;
  return (
    <Touchable
      onPress={onPress}
      style={[styles.card, isHalf ? styles.half : styles.whole, { backgroundColor: ground.ground }]}
    >
      <Engraving
        name={gravure}
        ink={ground.ink}
        ratio={isHalf ? TILE_RATIO.half : TILE_RATIO.wide}
        focus={focus}
      />
      <View style={styles.tileWords}>
        <CardWords {...words} color={ground.onGround} />
      </View>
    </Touchable>
  );
}

/** Ligne à petite gravure, sans carte autour. */
export function PictureRow({ gravure, ground, onPress, ...words }: PictureProps) {
  return (
    <Touchable onPress={onPress} style={styles.row}>
      <Engraving name={gravure} ink={ground.ink} style={styles.rowPicture} />
      <View style={styles.rowWords}>
        <CardWords {...words} />
      </View>
    </Touchable>
  );
}

/** Gravure en tête d'une prière, aux coins ronds. */
export function PictureFigure({
  gravure,
  focus,
  ink,
  ratio = 358 / 250,
}: {
  readonly gravure: GravureName;
  readonly focus?: FramePoint;
  readonly ink: string;
  readonly ratio?: number;
}) {
  return (
    <View style={styles.figureFrame}>
      <Engraving name={gravure} ink={ink} ratio={ratio} focus={focus} style={styles.figure} />
    </View>
  );
}

const styles = StyleSheet.create({
  band: {
    flexDirection: 'row',
    alignItems: 'stretch',
    justifyContent: 'flex-start',
    marginHorizontal: SPACE[4],
    borderRadius: RADIUS.card,
    overflow: 'hidden',
  },
  bandPicture: { width: '40%' },
  bandWords: { flex: 1, justifyContent: 'center', gap: SPACE[1], padding: SPACE[4] },
  pair: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACE[3],
    paddingHorizontal: SPACE[4],
    paddingTop: SPACE[3],
  },
  stacked: { flexDirection: 'column' },
  card: { justifyContent: 'flex-start', borderRadius: RADIUS.card, overflow: 'hidden' },
  half: { flexBasis: '45%', flexGrow: 1 },
  whole: { flexBasis: '100%' },
  cardWords: { paddingHorizontal: SPACE[3], paddingVertical: SPACE[3], gap: 2 },
  tileWords: { paddingHorizontal: SPACE[4], paddingVertical: SPACE[3], gap: 2 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: SPACE[4],
    minHeight: 72,
    paddingVertical: SPACE[2],
    paddingHorizontal: SPACE[5],
  },
  rowPicture: { width: 62, height: 62, borderRadius: RADIUS.medium },
  rowWords: { flex: 1, gap: 2 },
  // Les marges sont au cadre : sur la gravure, son rapport les compterait dans sa largeur.
  figureFrame: { paddingHorizontal: SPACE[4], paddingBottom: SPACE[4] },
  figure: { borderRadius: RADIUS.card },
});
