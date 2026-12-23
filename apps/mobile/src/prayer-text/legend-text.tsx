import { StyleSheet, type TextStyle } from 'react-native';
import { useAppTheme } from '../theme/app-theme';
import { FONT, resolveTypeSize } from '../theme/typography';
import { AppText } from '../ui/app-text';
import { LEGEND_TRACKING_EM } from './sign-legend';

type LegendTextProps = { readonly text: string; readonly style?: TextStyle };

/** Légende des signes ou des voix : petite, au milieu, plus douce que le texte prié. */
export function LegendText({ text, style }: LegendTextProps) {
  const { shape } = useAppTheme();
  const { fontSize } = resolveTypeSize('small', shape.fontScale, shape.width);
  return (
    <AppText
      type="small"
      family={FONT.text}
      tone="inkSoft"
      textBreakStrategy="balanced"
      style={[styles.legend, { letterSpacing: fontSize * LEGEND_TRACKING_EM }, style]}
    >
      {text}
    </AppText>
  );
}

const styles = StyleSheet.create({ legend: { textAlign: 'center' } });
