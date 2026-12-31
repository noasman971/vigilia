// Le lecteur, avec une voix et une horloge que le test fait avancer.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SpeechEvents, SpeechPort, SpokenWords } from '../../src/device/speech-port.ts';
import {
  ListeningPlayer,
  NEXT_CHAPTER_DELAY,
  SCREEN_READER_DELAY,
  type ListenedText,
} from '../../src/listening/player.ts';
import { measurePatience } from '../../src/listening/sentence-voice.ts';
import type { PhoneVoice } from '../../src/listening/voices.ts';

const FRENCH: PhoneVoice = { id: 'fr', name: 'fr', language: 'fr-FR', isEnhanced: false };
const createText = (
  id: string,
  words: readonly string[],
  more: Partial<ListenedText> = {},
): ListenedText => ({
  ...{ id, language: 'fr' },
  units: words.map((text, index) => ({ key: `${id}.${index}`, text })),
  ...more,
});

let voices: readonly PhoneVoice[];
let canPause: boolean;
let spoken: { readonly words: SpokenWords; readonly events: SpeechEvents }[];
let orders: string[];
let player: ListeningPlayer;

const port: SpeechPort = {
  get canPause() {
    return canPause;
  },
  listVoices: () => Promise.resolve(voices),
  speak: (words, events) => {
    spoken.push({ words, events });
    orders.push(words.text);
  },
  pause: () => void orders.push('<pause>'),
  resume: () => void orders.push('<reprise>'),
  stop: () => void orders.push('<arrêt>'),
};
const last = () => {
  const found = spoken.at(-1);
  if (found === undefined) throw new Error('Rien n’a été dit.');
  return found;
};
const said = () => spoken.map(({ words }) => words.text);
const finish = () => last().events.onDone();
const BOAT = createText('bateau', ['Un.', 'Deux.', 'Trois.']);

beforeEach(() => {
  vi.useFakeTimers();
  ({ voices, canPause, spoken, orders } = { voices: [FRENCH], canPause: true, spoken: [], orders: [] });
  player = new ListeningPlayer(port, {
    wait: (run, ms) => setTimeout(run, ms),
    cancel: (timer) => clearTimeout(timer as ReturnType<typeof setTimeout>),
  });
});

const configure = (options: Partial<Parameters<typeof player.configure>[0]>) =>
  player.configure({ rate: 1, stopsAtChapterEnd: false, hasScreenReader: false, ...options });

describe('lire', () => {
  it('dit une phrase après l’autre, puis se tait', async () => {
    await player.start(BOAT);
    expect(player.getState()).toMatchObject({ status: 'playing', textId: 'bateau', readKey: 'bateau.0' });
    expect(last().words).toEqual({ text: 'Un.', voice: 'fr', language: 'fr', rate: 1 });
    finish();
    finish();
    expect(player.getState().readKey).toBe('bateau.2');
    finish();
    expect(said()).toEqual(['Un.', 'Deux.', 'Trois.']);
    expect(player.getState()).toMatchObject({ status: 'idle', textId: null, readKey: null });
  });

  it('commence à la phrase demandée ; inconnue, au début', async () => {
    await player.start(BOAT, 'bateau.1');
    await player.start(BOAT, 'autre.9');
    expect(said()).toEqual(['Deux.', 'Un.']);
  });

  it('un autre texte remplace le premier, qui ne revient pas', async () => {
    await player.start(BOAT);
    const former = last().events;
    await player.start(createText('port', ['Quai.', 'Grue.']));
    former.onDone();
    expect(said()).toEqual(['Un.', 'Quai.']);
    expect(player.getState().textId).toBe('port');
  });

  it('la page quittée avant la réponse du téléphone ne se lit pas', async () => {
    const starting = player.start(BOAT);
    player.stop('bateau');
    await starting;
    expect(said()).toEqual([]);
    expect(player.getState().status).toBe('idle');
  });

  it('sans voix, ou si la voix échoue, le dit', async () => {
    voices = [];
    await player.start(BOAT);
    expect(player.getState()).toMatchObject({
      status: 'idle',
      problem: { textId: 'bateau', kind: 'no-voice' },
    });
    voices = [FRENCH];
    await player.start(BOAT);
    expect(player.getState().problem).toBeNull();
    last().events.onFailed();
    expect(player.getState()).toMatchObject({
      status: 'idle',
      problem: { textId: 'bateau', kind: 'failed' },
    });
    player.forgetProblem();
    expect(player.getState().problem).toBeNull();
  });

  it('du latin ne prend jamais une voix française', async () => {
    await player.start({ ...BOAT, language: 'la' });
    expect(said()).toEqual([]);
    expect(player.getState().problem?.kind).toBe('no-voice');
  });
});

describe('la pause', () => {
  it('tient la phrase et la reprend au milieu, sur iPhone', async () => {
    await player.start(BOAT);
    last().events.onStart();
    player.pause();
    expect(player.getState().status).toBe('paused');
    player.resume();
    expect(player.getState().status).toBe('playing');
    expect(orders.slice(-3)).toEqual(['Un.', '<pause>', '<reprise>']);
    finish();
    expect(said()).toEqual(['Un.', 'Deux.']);
  });

  it('redit la phrase depuis son début, sur Android', async () => {
    canPause = false;
    await player.start(BOAT);
    last().events.onStart();
    finish();
    last().events.onStart();
    player.pause();
    expect(orders).not.toContain('<pause>');
    expect(player.getState()).toMatchObject({ status: 'paused', readKey: 'bateau.1' });
    player.resume();
    expect(said()).toEqual(['Un.', 'Deux.', 'Deux.']);
  });

  it('un appel ou une autre app : tout se tait, la place reste', async () => {
    await player.start(BOAT);
    last().events.onStart();
    finish();
    const interrupted = last().events;
    player.interrupt();
    expect(orders.at(-1)).toBe('<arrêt>');
    interrupted.onDone();
    expect(player.getState()).toMatchObject({ status: 'paused', readKey: 'bateau.1' });
    player.resume();
    expect(last().words.text).toBe('Deux.');
  });

  it('une voix coupée sans le dire se met en pause', async () => {
    await player.start(BOAT);
    vi.advanceTimersByTime(measurePatience({ text: 'Un.', rate: 1 }) - 1);
    expect(player.getState().status).toBe('playing');
    vi.advanceTimersByTime(1);
    expect(player.getState()).toMatchObject({ status: 'paused', readKey: 'bateau.0' });
  });

  it('reprise après une pause, une voix coupée se met aussi en pause ; en pause, rien ne presse', async () => {
    await player.start(BOAT);
    last().events.onStart();
    player.pause();
    vi.advanceTimersByTime(3_600_000);
    expect(player.getState().status).toBe('paused');
    player.resume();
    vi.advanceTimersByTime(60_000);
    expect(player.getState().status).toBe('paused');
  });
});

describe('avancer, reculer, changer la vitesse', () => {
  it('passe d’une phrase à l’autre, sans sortir du texte', async () => {
    await player.start(BOAT);
    player.skip(-1);
    player.skip(1);
    player.skip(1);
    player.skip(1);
    expect(said()).toEqual(['Un.', 'Un.', 'Deux.', 'Trois.', 'Trois.']);
  });

  it('en pause, change la place sans parler', async () => {
    await player.start(BOAT);
    last().events.onStart();
    player.pause();
    player.skip(1);
    expect(said()).toEqual(['Un.']);
    expect(player.getState()).toMatchObject({ status: 'paused', readKey: 'bateau.1' });
    player.resume();
    expect(last().words.text).toBe('Deux.');
  });

  it('une vitesse nouvelle redit la phrase ; en pause, elle attend', async () => {
    configure({ rate: 1.2 });
    await player.start(BOAT);
    configure({ rate: 1.5 });
    expect(spoken.map(({ words }) => words.rate)).toEqual([1.2, 1.5]);
    last().events.onStart();
    player.pause();
    configure({ rate: 0.8 });
    expect(spoken).toHaveLength(2);
    player.resume();
    expect(last().words).toMatchObject({ text: 'Un.', rate: 0.8 });
  });

  it('chaque commande de la personne se compte, pas les phrases qui se suivent', async () => {
    await player.start(BOAT);
    const { commands } = player.getState();
    finish();
    expect(player.getState().commands).toBe(commands);
    player.skip(-1);
    expect(player.getState().commands).toBe(commands + 1);
  });
});

describe('le chapitre suivant', () => {
  const open = vi.fn();
  const first = createText('un', ['Fin.'], { next: { id: 'deux', open } });
  const second = createText('deux', ['Début.', 'Suite.']);
  beforeEach(() => void open.mockClear());

  it('s’ouvre et se lit ; la page quittée n’arrête rien', async () => {
    await player.start(first);
    finish();
    expect(open).toHaveBeenCalledTimes(1);
    player.stop('un');
    player.offer(second);
    expect(player.getState()).toMatchObject({ status: 'playing', readKey: 'deux.0' });
    expect(said()).toEqual(['Fin.', 'Début.']);
    // Redessinée, la page le propose encore : il ne recommence pas.
    finish();
    player.offer(second);
    expect(said()).toEqual(['Fin.', 'Début.', 'Suite.']);
  });

  it('ne s’ouvre pas si la personne veut s’arrêter à la fin du chapitre', async () => {
    configure({ stopsAtChapterEnd: true });
    await player.start(first);
    finish();
    expect(open).not.toHaveBeenCalled();
    expect(player.getState().status).toBe('idle');
  });

  it('jamais ouvert, la voix ne l’attend pas toujours', async () => {
    await player.start(first);
    finish();
    vi.advanceTimersByTime(NEXT_CHAPTER_DELAY);
    expect(player.getState().status).toBe('idle');
    player.offer(second);
    expect(said()).toEqual(['Fin.']);
  });

  it('un appel entre deux chapitres : le suivant s’ouvre en pause, à son début', async () => {
    await player.start(first);
    finish();
    player.interrupt();
    player.offer(second);
    expect(said()).toEqual(['Fin.']);
    expect(player.getState()).toMatchObject({ status: 'paused', textId: 'deux', readKey: 'deux.0' });
    player.resume();
    expect(last().words.text).toBe('Début.');
  });

  it('un texte que personne n’attend ne se lit pas', () => {
    player.offer(second);
    expect(said()).toEqual([]);
  });
});

describe('avec un lecteur d’écran', () => {
  beforeEach(() => configure({ hasScreenReader: true }));

  it('attend qu’il ait dit le bouton ; les phrases suivantes s’enchaînent', async () => {
    await player.start(BOAT);
    expect(said()).toEqual([]);
    vi.advanceTimersByTime(SCREEN_READER_DELAY);
    finish();
    expect(said()).toEqual(['Un.', 'Deux.']);
  });

  it('la pause arrête la phrase, qui se redit après le nom du bouton', async () => {
    await player.start(BOAT);
    vi.advanceTimersByTime(SCREEN_READER_DELAY);
    last().events.onStart();
    player.pause();
    player.resume();
    expect(said()).toEqual(['Un.']);
    vi.advanceTimersByTime(SCREEN_READER_DELAY);
    expect(said()).toEqual(['Un.', 'Un.']);
  });
});
