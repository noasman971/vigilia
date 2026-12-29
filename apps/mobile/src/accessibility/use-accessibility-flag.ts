import { useEffect, useState } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

type AccessibilityFlag = 'reduceMotionChanged' | 'screenReaderChanged' | 'accessibilityServiceChanged';

/** Lecture de départ de chaque réglage ; ensuite, l'événement du même nom le suit. */
const QUERIES: Readonly<Record<AccessibilityFlag, () => Promise<boolean>>> = {
  reduceMotionChanged: () => AccessibilityInfo.isReduceMotionEnabled(),
  screenReaderChanged: () => AccessibilityInfo.isScreenReaderEnabled(),
  // Android seulement : le contrôle par interrupteur n'est pas un lecteur d'écran.
  accessibilityServiceChanged: () =>
    Platform.OS === 'android' ? AccessibilityInfo.isAccessibilityServiceEnabled() : Promise.resolve(false),
};

/**
 * Réglage d'accessibilité du téléphone, suivi pendant que l'app tourne. `initial` vaut tant que la réponse
 * manque, et pour toujours si la lecture échoue : le choisir sans danger.
 */
export function useAccessibilityFlag(flag: AccessibilityFlag, initial: boolean): boolean {
  const [isOn, setIsOn] = useState(initial);
  useEffect(() => {
    let isActive = true;
    const update = (value: boolean) => {
      if (isActive) setIsOn(value);
    };
    QUERIES[flag]().then(update, () => undefined);
    const subscription = AccessibilityInfo.addEventListener(flag, update);
    return () => {
      isActive = false;
      subscription.remove();
    };
  }, [flag]);
  return isOn;
}
