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
  /** Vrai : le titre d'un grand bandeau. */
  readonly isLarge?: boolean;
};

function CardWords({ title, titleLanguage, text, textLanguage, color, isLarge = false }: CardWordsProps) {
  const { colors } = useAppTheme();
  return (
    <>
      <AppText
        type={isLarge ? 'ui' : 'label'}
        family={FONT.touchStrong}
        language={titleLanguage}
        style={{ color: color ?? colors.ink }}
      >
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
const TILE_RATIO = { half: 173 / 150, wide: 358 / 186 } as const;

/** Grand bandeau : la gravure à gauche, les mots sur la couleur ; la gravure au-dessus si le texte est grand. */
export function PictureBand({ gravure, focus, ground, onPress, ...words }: PictureProps) {
  const { isNarrow } = useAppTheme().shape;
  return (
    <Touchable
      onPress={onPress}
      style={[styles.band, isNarrow && styles.stacked, { backgroundColor: ground.ground }]}
    >
      <Engraving
        name={gravure}
        ink={ground.ink}
        ratio={isNarrow ? TILE_RATIO.wide : BAND_RATIO}
        focus={focus}
        style={!isNarrow && styles.bandPicture}
      />
      <View style={[styles.bandWords, !isNarrow && styles.besidePicture]}>
        <CardWords {...words} color={ground.onGround} isLarge />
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
/** Le cadre rouge, dit au lecteur d'écran : le même mot que sous l'heure du moment (`hour-sizes.ts`). */
const NOW_WORD = 'maintenant';

/** Carte d'une paire : la gravure, et les mots dessous. */
export function PictureCard({
  gravure,
  focus,
  ground,
  onPress,
  isNow = false,
  ...words
}: PictureProps & {
  /** Vrai : un cadre rouge, c'est le moment de cette prière. */
  readonly isNow?: boolean;
}) {
  const { colors, shape } = useAppTheme();
  return (
    <Touchable
      onPress={onPress}
      accessibilityLabel={
        isNow ? [words.title, words.text, NOW_WORD].filter((word) => Boolean(word)).join(', ') : undefined
      }
      style={[
        styles.card,
        !shape.isNarrow && styles.half,
        { backgroundColor: colors.block },
        isNow && { boxShadow: `0 0 0 2px ${colors.rubric}` },
      ]}
    >
      <Engraving name={gravure} ink={ground.ink} ratio={CARD_RATIO} focus={focus} />
      <View style={styles.cardWords}>
        <CardWords {...words} />
      </View>
    </Touchable>
  );
}

const CAPTION_RATIO = { half: 173 / 112, wide: 358 / 200 } as const;

/** Tuile de Découvrir : la gravure, et le nom sur la couleur. `isWide` : toute la largeur. */
export function PictureTile({
  gravure,
  focus,
  ground,
  onPress,
  isWide = false,
  isCaption = false,
  ...words
}: PictureProps & {
  readonly isWide?: boolean;
  /** Vrai : le nom en petit, à gauche, sous une gravure plus basse. */
  readonly isCaption?: boolean;
}) {
  const { name, shape } = useAppTheme();
  const isHalf = !isWide && !shape.isNarrow;
  return (
    <Touchable
      onPress={onPress}
      style={[styles.card, isHalf ? styles.half : styles.whole, { backgroundColor: ground.ground }]}
    >
      <Engraving
        name={gravure}
        ink={ground.ink}
        ratio={(isCaption ? CAPTION_RATIO : TILE_RATIO)[isHalf ? 'half' : 'wide']}
        focus={focus}
      />
      <View
        style={[
          isCaption ? styles.caption : styles.tileWords,
          // Sans gravure, les mots gardent de l'air.
          name === 'church' && !isCaption && styles.bareWords,
        ]}
      >
        {words.text !== undefined && words.text !== '' && (
          <AppText
            type="small"
            family={FONT.text}
            language={words.textLanguage}
            style={[styles.centered, { color: ground.onGround }]}
          >
            {words.text}
          </AppText>
        )}
        <AppText
          type={isCaption ? 'tab' : isWide ? 'block' : 'ui'}
          family={FONT.touchStrong}
          language={words.titleLanguage}
          style={[!isCaption && styles.centered, { color: ground.onGround }]}
        >
          {words.title}
        </AppText>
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
    minHeight: 138,
    borderRadius: RADIUS.card,
    overflow: 'hidden',
  },
  bandPicture: { width: '40%' },
  bandWords: { justifyContent: 'center', gap: SPACE[1], padding: SPACE[4] },
  besidePicture: { flex: 1 },
  pair: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACE[3],
    paddingHorizontal: SPACE[4],
    paddingTop: SPACE[3],
  },
  // En colonne, « wrap » ôterait aux cartes leur pleine largeur.
  stacked: { flexDirection: 'column', flexWrap: 'nowrap' },
  card: { justifyContent: 'flex-start', borderRadius: RADIUS.card, overflow: 'hidden' },
  // Une carte seule sur sa rangée garde la largeur des autres.
  half: { flexBasis: '45%', flexGrow: 1, maxWidth: '48.5%' },
  whole: { flexBasis: '100%' },
  cardWords: { paddingHorizontal: SPACE[3], paddingVertical: SPACE[3], gap: 2 },
  centered: { textAlign: 'center' },
  bareWords: { paddingHorizontal: 14, paddingVertical: 20 },
  caption: { paddingHorizontal: SPACE[3], paddingTop: 9, paddingBottom: 11 },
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
