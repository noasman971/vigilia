import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useAppTheme } from '../theme/app-theme';
import { GRAVURE_FILES } from './gravure-files';
import { GRAVURE_RATIOS, type GravureName } from './gravure-names';
import { placeInFrame, type FramePoint } from './place-in-frame';

export type EngravingProps = {
  readonly name: GravureName;
  /** Couleur de l'encre : celle du jour, ou de la partie de l'app. */
  readonly ink: string;
  /** Largeur sur hauteur du cadre ; sans elle, `style` donne au cadre sa taille, et la gravure le remplit par son centre. */
  readonly ratio?: number;
  /** Point de la gravure à garder au même point du cadre, en pour cent. Demande `ratio`. */
  readonly focus?: FramePoint;
  readonly style?: StyleProp<ViewStyle>;
};

const CENTER: FramePoint = [50, 50];

/**
 * Gravure ancienne à l'encre d'une couleur, sur le papier du thème. Un dessin : le lecteur d'écran ne la voit pas. Rien
 * dans le thème « Église », ni quand le lecteur a coupé les dessins de la page (l'écran ne la monte alors pas).
 */
export function Engraving({ name, ink, ratio, focus = CENTER, style }: EngravingProps) {
  const { name: themeName, colors } = useAppTheme();
  if (themeName === 'church') return null;
  const place = ratio === undefined ? styles.fill : placeInFrame(GRAVURE_RATIOS[name], ratio, focus);
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.frame,
        { backgroundColor: colors.paper },
        ratio !== undefined && { aspectRatio: ratio },
        style,
      ]}
    >
      <Image
        source={GRAVURE_FILES[name]}
        tintColor={ink}
        resizeMode="cover"
        fadeDuration={0}
        style={[styles.image, place]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { overflow: 'hidden' },
  image: { position: 'absolute' },
  fill: { left: 0, top: 0, width: '100%', height: '100%' },
});
