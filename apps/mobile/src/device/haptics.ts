/**
 * Vibrations du chapelet : une par prière, pour le suivre sans regarder (ADR 0012, lot D5). Seul fichier qui fait vibrer
 * le téléphone.
 */
import { impactAsync, ImpactFeedbackStyle, notificationAsync, NotificationFeedbackType } from 'expo-haptics';
import { Platform, Vibration } from 'react-native';
import type { PrayerId } from '../devotions/prayer-catalogue';

type BeadVibration = {
  /** Durée en ms ; ou attente, coup, attente, coup. */
  readonly android: number | number[];
  /** iOS ne laisse pas choisir une durée : l'effet du système le plus proche. À essayer en main. */
  readonly ios: () => Promise<void>;
};

/** Un coup bref : l'*Ave*, et toute prière d'avant ou d'après les dizaines. */
const SHORT: BeadVibration = { android: 30, ios: () => impactAsync(ImpactFeedbackStyle.Medium) };

/** Durées de la maquette. Le *Pater* : deux coups. Le *Glória Patri* : un coup long. */
const VIBRATIONS: Partial<Record<PrayerId, BeadVibration>> = {
  pater: { android: [0, 40, 90, 40], ios: () => notificationAsync(NotificationFeedbackType.Success) },
  'gloria-patri': { android: 220, ios: () => notificationAsync(NotificationFeedbackType.Error) },
};

/** Fait sentir la prière qui commence. Un téléphone qui ne peut pas vibrer n'arrête pas le chapelet. */
export function vibrateForPrayer(prayer: PrayerId): void {
  const { android, ios } = VIBRATIONS[prayer] ?? SHORT;
  if (Platform.OS === 'ios') ios().catch(noteFailure);
  else Vibration.vibrate(android);
}

function noteFailure(error: unknown): void {
  console.warn('Vibration impossible.', error);
}
