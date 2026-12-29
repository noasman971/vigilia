import { AccessibilityInfo, Platform } from 'react-native';

/** Vrai sur Android : il relit de lui-même une zone `accessibilityLiveRegion` qui change. iOS n'en a pas. */
export const HAS_LIVE_REGIONS = Platform.OS === 'android';

/** Fait dire une phrase au lecteur d'écran, après ce qu'il dit déjà ; sans effet s'il est éteint. */
export function announce(sentence: string): void {
  AccessibilityInfo.announceForAccessibilityWithOptions(sentence, { queue: true });
}
