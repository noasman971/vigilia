import type { FontFamily } from '../theme/typography';

/** Fichier de chaque police. Le type oblige à en donner un par famille déclarée. */
export const FONT_FILES: Readonly<Record<FontFamily, number>> = {
  NotoSans_500Medium: require('../../assets/fonts/NotoSans_500Medium.ttf'),
  NotoSans_600SemiBold: require('../../assets/fonts/NotoSans_600SemiBold.ttf'),
  NotoSans_700Bold: require('../../assets/fonts/NotoSans_700Bold.ttf'),
  EBGaramond_400Regular: require('../../assets/fonts/EBGaramond_400Regular.ttf'),
  EBGaramond_400Regular_Italic: require('../../assets/fonts/EBGaramond_400Regular_Italic.ttf'),
  EBGaramond_500Medium: require('../../assets/fonts/EBGaramond_500Medium.ttf'),
  EBGaramond_600SemiBold: require('../../assets/fonts/EBGaramond_600SemiBold.ttf'),
  Cormorant_500Medium: require('../../assets/fonts/Cormorant_500Medium.ttf'),
  Cormorant_500Medium_Italic: require('../../assets/fonts/Cormorant_500Medium_Italic.ttf'),
  NotoSans_400Regular: require('../../assets/fonts/NotoSans_400Regular.ttf'),
  NotoSans_400Regular_Italic: require('../../assets/fonts/NotoSans_400Regular_Italic.ttf'),
  'VigiliaSignes-Regular': require('../../assets/fonts/VigiliaSignes-Regular.ttf'),
};
