/** Une phrase dite par le téléphone : la dire, la tenir en pause, la reprendre, la faire taire. Pur : voix et horloge en argument. */
import type { SpeechPort, SpokenWords } from '../device/speech-port.ts';

export type Clock = {
  readonly wait: (run: () => void, ms: number) => unknown;
  readonly cancel: (timer: unknown) => void;
};

export type SentenceEvents = {
  readonly onDone: () => void;
  readonly onFailed: () => void;
  /** La voix s'est tue sans le dire : un appel, une autre app. */
  readonly onLate: () => void;
};

export type SentenceVoice = {
  /** @param delay Attente avant de parler, en ms. */
  readonly say: (words: SpokenWords, delay: number, events: SentenceEvents) => void;
  /** @returns Faux si rien ne peut être tenu : il faudra redire la phrase. */
  readonly hold: () => boolean;
  /** @returns Faux si rien n'était tenu. */
  readonly release: () => boolean;
  readonly silence: () => void;
};

/** Bien plus que le temps de dire la phrase. */
const LATE = { base: 8000, perLetter: 220 } as const;

export const measurePatience = ({ text, rate }: Pick<SpokenWords, 'text' | 'rate'>): number =>
  LATE.base + (text.length * LATE.perLetter) / rate;

export function createSentenceVoice(port: SpeechPort, clock: Clock): SentenceVoice {
  /** Phrase demandée. Une autre, ou un silence, la remplace : ce que le téléphone dit d'elle ensuite ne compte plus. */
  let current: { readonly words: SpokenWords; readonly events: SentenceEvents; isHeard: boolean } | null =
    null;
  let isHeld = false;
  let timer: unknown = null;

  const wait = (run: () => void, ms: number) => {
    if (timer !== null) clock.cancel(timer);
    timer = clock.wait(run, ms);
  };
  const forget = () => {
    if (timer !== null) clock.cancel(timer);
    timer = null;
    current = null;
    isHeld = false;
  };
  const speak = (sentence: NonNullable<typeof current>) => {
    const end = (tell: () => void) => () => {
      if (current !== sentence) return;
      forget();
      tell();
    };
    const { words, events } = sentence;
    wait(end(events.onLate), measurePatience(words));
    port.speak(words, {
      onStart: () => void (sentence.isHeard = true),
      onDone: end(events.onDone),
      onFailed: end(events.onFailed),
    });
  };
  return {
    say: (words, delay, events) => {
      const sentence = { words, events, isHeard: false };
      current = sentence;
      if (delay === 0) speak(sentence);
      else wait(() => speak(sentence), delay);
    },
    hold: () => {
      if (current === null || !current.isHeard || !port.canPause) return false;
      if (timer !== null) clock.cancel(timer);
      timer = null;
      isHeld = true;
      port.pause();
      return true;
    },
    release: () => {
      if (current === null || !isHeld) return false;
      isHeld = false;
      const { words, events } = current;
      wait(() => {
        forget();
        events.onLate();
      }, measurePatience(words));
      port.resume();
      return true;
    },
    silence: () => {
      forget();
      port.stop();
    },
  };
}
