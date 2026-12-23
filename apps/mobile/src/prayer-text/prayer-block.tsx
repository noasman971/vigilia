import type { ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';

type PrayerBlockProps = {
  /** Phrase entière à dire : signes nommés, premier mot recollé à sa lettrine. */
  readonly spoken: string;
  /** Langue de la phrase. iOS la suit ; React Native ne la transmet pas à Android. */
  readonly language: 'fr' | 'la';
  /** Vrai : le lecteur d'écran s'y arrête de titre en titre. */
  readonly isHeading?: boolean;
  readonly style?: ViewStyle;
  readonly children: ReactNode;
};

/** Un geste du lecteur d'écran par bloc : ce qui se voit est découpé en lignes, ce qui se dit ne l'est pas. */
export function PrayerBlock({ spoken, language, isHeading = false, style, children }: PrayerBlockProps) {
  return (
    <View
      accessible
      accessibilityLabel={spoken}
      accessibilityLanguage={language}
      {...(isHeading ? { accessibilityRole: 'header' } : {})}
      style={style}
    >
      <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {children}
      </View>
    </View>
  );
}
