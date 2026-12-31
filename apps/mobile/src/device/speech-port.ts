/**
 * Voix du téléphone. Seul fichier qui touche `expo-speech`. Le texte va au service de lecture du téléphone, qui le dit ;
 * l'app n'envoie rien ailleurs, et ne fait aucun fichier de son.
 */
import * as Speech from 'expo-speech';
import { Platform } from 'react-native';
import type { PhoneVoice, SpokenLanguage } from '../listening/voices';

export type SpokenWords = {
  readonly text: string;
  readonly voice: string;
  readonly language: SpokenLanguage;
  /** 1 : la vitesse ordinaire du téléphone. */
  readonly rate: number;
};

export type SpeechEvents = {
  readonly onStart: () => void;
  readonly onDone: () => void;
  readonly onFailed: () => void;
};

export type SpeechPort = {
  /** Faux sur Android : la voix s'arrête, et la phrase se redit. */
  readonly canPause: boolean;
  readonly listVoices: () => Promise<readonly PhoneVoice[]>;
  /** Dit une phrase. Ce qui se disait doit être arrêté avant. */
  readonly speak: (words: SpokenWords, events: SpeechEvents) => void;
  readonly pause: () => void;
  readonly resume: () => void;
  readonly stop: () => void;
};

const warn = (error: unknown) => console.warn('Voix du téléphone.', error);

/** Fin du dernier arrêt : une phrase demandée avant elle s'arrêterait avec l'ancienne. */
let ending: Promise<void> = Promise.resolve();
/** Change à chaque arrêt : une phrase qui attendait ne se dit plus. */
let turn = 0;

export const speechPort: SpeechPort = {
  canPause: Platform.OS === 'ios',
  listVoices: async () => {
    try {
      const voices = await Speech.getAvailableVoicesAsync();
      return voices.map(({ identifier, name, quality, language }) => ({
        ...{ id: identifier, name, language },
        isEnhanced: quality === Speech.VoiceQuality.Enhanced,
      }));
    } catch (error) {
      warn(error);
      return [];
    }
  },
  speak: ({ text, voice, language, rate }, { onStart, onDone, onFailed }) => {
    const asked = turn;
    void ending.then(() => {
      if (asked !== turn) return;
      // La session du système, pas celle de l'app : iOS arrête et rend lui-même le son aux autres.
      Speech.speak(text, {
        ...{ voice, language, rate, onStart, onDone, useApplicationAudioSession: false },
        onError: (error) => {
          warn(error);
          onFailed();
        },
      });
    });
  },
  pause: () => void Speech.pause().catch(warn),
  resume: () => void Speech.resume().catch(warn),
  stop: () => {
    turn += 1;
    ending = Speech.stop().catch(warn);
  },
};
