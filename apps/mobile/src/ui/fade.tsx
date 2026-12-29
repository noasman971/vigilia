import { useId } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

type FadeProps = {
  readonly color: string;
  /** Part de la hauteur où le fondu commence, puis où la couleur est pleine. */
  readonly from?: number;
  readonly to?: number;
  readonly style?: StyleProp<ViewStyle>;
};

/** Fondu du transparent vers une couleur, de haut en bas : le pied d'une gravure rejoint le fond. */
export function Fade({ color, from = 0, to = 1, style }: FadeProps) {
  const id = `fondu${useId().replace(/[^A-Za-z0-9]/g, '')}`;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset={from} stopColor={color} stopOpacity={0} />
            <Stop offset={to} stopColor={color} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}
