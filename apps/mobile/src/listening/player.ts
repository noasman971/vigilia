/**
 * Lecture à voix haute : une seule à la fois dans toute l'app. Une phrase après l'autre, en avant, en arrière, en pause, puis le
 * chapitre suivant. Pur : la voix et l'horloge arrivent en argument.
 */
import type { SpeechPort } from '../device/speech-port.ts';
import { createSentenceVoice, type Clock, type SentenceVoice } from './sentence-voice.ts';
import type { SpokenUnit } from './spoken-text.ts';
import { chooseVoice, type SpokenLanguage } from './voices.ts';

export type ListenedText = {
  readonly id: string;
  readonly language: SpokenLanguage;
  /** Ses phrases. Celles d'un long chapitre ne se cherchent qu'à la première écoute. */
  readonly units: readonly SpokenUnit[];
  /** Vrai s'il a de quoi lire, sans chercher toutes ses phrases ; sans lui, `units` le dit. */
  readonly hasUnits?: boolean;
  /** Chapitre d'après : la page l'ouvre, et le propose à son tour (`offer`). */
  readonly next?: { readonly id: string; readonly open: () => void } | null;
};

/** `no-voice` : aucune voix installée dans cette langue ; `failed` : le téléphone n'a pas pu lire. */
export type ListeningProblem = { readonly textId: string; readonly kind: 'no-voice' | 'failed' };

export type ListeningState = {
  readonly status: 'idle' | 'playing' | 'paused';
  readonly textId: string | null;
  /** Phrase lue ; `null` : aucune, ou le chapitre s'ouvre. */
  readonly readKey: string | null;
  /** Change à chaque commande de la personne : la page revient alors à la phrase lue. */
  readonly commands: number;
  readonly problem: ListeningProblem | null;
};

export type ListeningOptions = {
  readonly rate: number;
  readonly stopsAtChapterEnd: boolean;
  /** Vrai : la voix attend que le lecteur d'écran ait dit le bouton touché. */
  readonly hasScreenReader: boolean;
};

/** Le temps qu'un lecteur d'écran dise un bouton. */
export const SCREEN_READER_DELAY = 1200;
/** Au-delà, la page du chapitre suivant ne s'est pas ouverte. */
export const NEXT_CHAPTER_DELAY = 8000;

const IDLE: ListeningState = { status: 'idle', textId: null, readKey: null, commands: 0, problem: null };

/** Rang d'une phrase ; le début, si elle n'y est pas. */
const findUnit = ({ units }: ListenedText, key: string | null): number =>
  Math.max(
    0,
    units.findIndex((unit) => unit.key === key),
  );

export class ListeningPlayer {
  readonly #port: SpeechPort;
  readonly #clock: Clock;
  readonly #sentence: SentenceVoice;
  readonly #listeners = new Set<() => void>();
  #state = IDLE;
  #options: ListeningOptions = { rate: 1, stopsAtChapterEnd: false, hasScreenReader: false };
  /** Texte lu ; `null` : aucun, ou la page du chapitre suivant s'ouvre. */
  #text: ListenedText | null = null;
  /** Voix choisie ; `null` : le téléphone n'a pas encore dit les siennes. */
  #voice: string | null = null;
  #index = 0;
  #nextChapterTimer: unknown = null;

  constructor(port: SpeechPort, clock: Clock) {
    this.#port = port;
    this.#clock = clock;
    this.#sentence = createSentenceVoice(port, clock);
  }

  readonly getState = (): ListeningState => this.#state;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => void this.#listeners.delete(listener);
  };

  /** Réglages en cours. Une vitesse nouvelle reprend la phrase au début. */
  readonly configure = (options: ListeningOptions): void => {
    const isNewRate = options.rate !== this.#options.rate;
    this.#options = options;
    if (!isNewRate || this.#text === null || this.#voice === null) return;
    if (this.#state.status === 'playing') this.#read(this.#index, true);
    else this.#sentence.silence();
  };

  /** @param from Première phrase à lire ; sans elle, le début. */
  readonly start = async (text: ListenedText, from: string | null = null): Promise<void> => {
    this.#reset();
    this.#text = text;
    this.#index = findUnit(text, from);
    this.#change({ status: 'playing', textId: text.id, readKey: null, problem: null });
    this.#noteCommand();
    const voice = chooseVoice(await this.#port.listVoices(), text.language);
    // La personne a quitté la page, ou lancé un autre texte, avant la réponse.
    if (this.#text !== text || this.#voice !== null) return;
    if (voice === null) return this.#goIdle({ textId: text.id, kind: 'no-voice' });
    this.#voice = voice.id;
    this.#read(this.#index, true);
  };

  /** La page montre ce texte : le lire, si c'est le chapitre attendu. */
  readonly offer = (text: ListenedText): void => {
    if (this.#state.textId !== text.id || this.#text !== null) return;
    this.#stopWaiting();
    this.#text = text;
    if (this.#state.status === 'playing') this.#read(0);
    else this.#change({ readKey: text.units[0]?.key ?? null });
  };

  readonly pause = (): void => {
    if (this.#state.status !== 'playing') return;
    // Avec un lecteur d'écran, la phrase se redira : la voix ne couvrira pas le nom du bouton.
    if (this.#options.hasScreenReader || !this.#sentence.hold()) return this.interrupt();
    this.#change({ status: 'paused' });
  };

  readonly resume = (): void => {
    if (this.#state.status !== 'paused') return;
    if (this.#text === null) return this.#goIdle();
    this.#noteCommand();
    if (this.#sentence.release()) this.#change({ status: 'playing' });
    else this.#read(this.#index, true);
  };

  /** -1 : la phrase d'avant ; 1 : celle d'après. */
  readonly skip = (step: -1 | 1): void => {
    if (this.#text === null || this.#voice === null) return;
    const { units } = this.#text;
    const place = Math.min(Math.max(0, this.#index + step), units.length - 1);
    this.#noteCommand();
    if (this.#state.status === 'playing') return this.#read(place, true);
    this.#sentence.silence();
    this.#index = place;
    this.#change({ readKey: units[place]?.key ?? null });
  };

  /** Tout se tait, et la place reste : appel, écran verrouillé, autre app. */
  readonly interrupt = (): void => {
    if (this.#state.status !== 'playing') return;
    if (this.#voice === null) return this.#goIdle();
    this.#sentence.silence();
    this.#change({ status: 'paused' });
  };

  /** @param textId Donné : seulement si c'est ce texte qui se lit. */
  readonly stop = (textId?: string): void => {
    if (this.#state.textId === null) return;
    if (textId === undefined || textId === this.#state.textId) this.#goIdle();
  };

  readonly forgetProblem = (): void => this.#change({ problem: null });

  #change(next: Partial<ListeningState>): void {
    this.#state = { ...this.#state, ...next };
    for (const listener of this.#listeners) listener();
  }

  #noteCommand(): void {
    this.#change({ commands: this.#state.commands + 1 });
  }

  #stopWaiting(): void {
    if (this.#nextChapterTimer !== null) this.#clock.cancel(this.#nextChapterTimer);
    this.#nextChapterTimer = null;
  }

  #reset(): void {
    this.#stopWaiting();
    this.#sentence.silence();
    this.#text = null;
    this.#voice = null;
    this.#index = 0;
  }

  #goIdle(problem: ListeningProblem | null = null): void {
    this.#reset();
    this.#change({ status: 'idle', textId: null, readKey: null, problem });
  }

  /** Lit cette phrase, puis les suivantes. @param isAsked Vrai : la personne vient de toucher un bouton. */
  #read(place: number, isAsked = false): void {
    const unit = this.#text?.units[place];
    if (this.#text === null || unit === undefined) return this.#finish();
    const { language } = this.#text;
    const { rate, hasScreenReader } = this.#options;
    this.#index = place;
    if (isAsked) this.#sentence.silence();
    this.#change({ status: 'playing', readKey: unit.key });
    const words = { text: unit.text, voice: this.#voice ?? '', language, rate };
    this.#sentence.say(words, isAsked && hasScreenReader ? SCREEN_READER_DELAY : 0, {
      onDone: () => this.#read(place + 1),
      onFailed: () => this.#goIdle({ textId: this.#state.textId ?? '', kind: 'failed' }),
      onLate: this.interrupt,
    });
  }

  /** Fin du texte : le chapitre suivant s'ouvre, sauf si la personne veut s'arrêter là. */
  #finish(): void {
    const next = this.#text?.next ?? null;
    if (next === null || this.#options.stopsAtChapterEnd) return this.#goIdle();
    this.#text = null;
    this.#index = 0;
    this.#change({ textId: next.id, readKey: null });
    this.#nextChapterTimer = this.#clock.wait(this.stop, NEXT_CHAPTER_DELAY);
    next.open();
  }
}
