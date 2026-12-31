/** Mots de l'écoute. Pur. */
import type { ListeningProblem } from './player.ts';

/** « 1,2 ». */
const writeRate = (rate: number): string => String(rate).replace('.', ',');

export const formatRate = (rate: number): string => `× ${writeRate(rate)}`;
export const sayRate = (rate: number): string => `Vitesse : ${writeRate(rate)}. Réglages de l’écoute`;

const FIND_VOICE = {
  ios: 'Ouvrez les Réglages du téléphone, puis Accessibilité, puis Contenu énoncé. Touchez Voix, puis Français, et téléchargez une voix.',
  android:
    'Ouvrez les Réglages du téléphone et cherchez « synthèse vocale ». Dans les réglages du moteur, installez les données vocales du français.',
} as const;

export type PhoneKind = keyof typeof FIND_VOICE;

/** Pourquoi la voix ne lit pas, et quoi faire. */
export function describeProblem(kind: ListeningProblem['kind'], phone: PhoneKind): readonly string[] {
  const reason =
    kind === 'no-voice'
      ? 'Ce téléphone n’a pas de voix française installée.'
      : 'La voix du téléphone n’a pas pu lire ce texte. Elle est peut-être mal installée.';
  return [reason, FIND_VOICE[phone], 'Revenez ensuite ici, et touchez de nouveau Écouter.'];
}
