// Voix d'un téléphone simulé : elle ne dit rien, et le test décide quand une phrase finit.
import type { SpeechEvents, SpeechPort, SpokenWords } from '../../src/device/speech-port';
import type { PhoneVoice } from '../../src/listening/voices';

export const FRENCH_VOICE: PhoneVoice = {
  ...{ id: 'voix-fr', name: 'Voix', language: 'fr-FR', isEnhanced: false },
};
export const LATIN_VOICE: PhoneVoice = { ...FRENCH_VOICE, id: 'voix-la', language: 'la' };

/** Ce que le téléphone a, et ce qu'on lui a demandé. */
export const phoneVoice = {
  voices: [FRENCH_VOICE] as readonly PhoneVoice[],
  said: [] as SpokenWords[],
  /** Arrêts, pauses et reprises, dans l'ordre. */
  orders: [] as string[],
  current: null as SpeechEvents | null,
};

export function takeSilentPhone(): void {
  Object.assign(phoneVoice, { voices: [FRENCH_VOICE], said: [], orders: [], current: null });
}

/** La phrase en cours finit : la suivante se demande. */
export function finishSentence(): void {
  const ended = phoneVoice.current;
  phoneVoice.current = null;
  ended?.onDone();
}

export const listSaid = (): readonly string[] => phoneVoice.said.map(({ text }) => text);

export const speechPort: SpeechPort = {
  canPause: true,
  listVoices: () => Promise.resolve(phoneVoice.voices),
  speak: (words, events) => {
    phoneVoice.said.push(words);
    phoneVoice.current = events;
    events.onStart();
  },
  pause: () => void phoneVoice.orders.push('pause'),
  resume: () => void phoneVoice.orders.push('resume'),
  stop: () => {
    phoneVoice.orders.push('stop');
    phoneVoice.current = null;
  },
};
