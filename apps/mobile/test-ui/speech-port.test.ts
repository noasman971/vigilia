// Le vrai port de la voix, sur une fausse bibliothèque : ce qu'il demande au téléphone, et dans quel ordre.
import { Platform } from 'react-native';
import type { SpeechPort } from '../src/device/speech-port';

const mockSpeech = {
  getAvailableVoicesAsync: jest.fn(),
  speak: jest.fn(),
  stop: jest.fn(),
  pause: jest.fn(async () => undefined),
  resume: jest.fn(async () => undefined),
  VoiceQuality: { Default: 'Default', Enhanced: 'Enhanced' },
};
jest.mock('expo-speech', () => mockSpeech);

const { speechPort } = jest.requireActual<{ speechPort: SpeechPort }>('../src/device/speech-port');
const WORDS = { text: 'Le bateau part.', voice: 'voix-fr', language: 'fr', rate: 1.2 } as const;
const listen = () => ({ onStart: jest.fn(), onDone: jest.fn(), onFailed: jest.fn() });
const settle = async () => {
  for (let turn = 0; turn < 5; turn += 1) await Promise.resolve();
};

beforeEach(async () => {
  jest.clearAllMocks();
  mockSpeech.stop.mockResolvedValue(undefined);
  speechPort.stop();
  await settle();
  jest.clearAllMocks();
});

it('donne toujours la voix choisie, et laisse le son à la session du système', async () => {
  const events = listen();
  speechPort.speak(WORDS, events);
  await settle();
  const [text, options] = mockSpeech.speak.mock.calls[0];
  expect(text).toBe(WORDS.text);
  expect(options).toMatchObject({
    ...{ voice: 'voix-fr', language: 'fr', rate: 1.2 },
    useApplicationAudioSession: false,
  });
  options.onStart();
  options.onDone();
  expect(events.onStart).toHaveBeenCalledTimes(1);
  expect(events.onDone).toHaveBeenCalledTimes(1);
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  options.onError(new Error('panne'));
  expect(events.onFailed).toHaveBeenCalledTimes(1);
});

it('une phrase attend la fin de l’arrêt d’avant ; arrêtée à son tour, elle ne se dit pas', async () => {
  let end: () => void = () => undefined;
  mockSpeech.stop.mockReturnValue(new Promise<void>((resolve) => (end = resolve)));
  speechPort.stop();
  speechPort.speak(WORDS, listen());
  await settle();
  expect(mockSpeech.speak).not.toHaveBeenCalled();
  end();
  await settle();
  expect(mockSpeech.speak).toHaveBeenCalledTimes(1);

  mockSpeech.stop.mockResolvedValue(undefined);
  speechPort.stop();
  speechPort.speak(WORDS, listen());
  speechPort.stop();
  await settle();
  expect(mockSpeech.speak).toHaveBeenCalledTimes(1);
});

it('dit les voix du téléphone ; s’il ne répond pas, aucune', async () => {
  mockSpeech.getAvailableVoicesAsync.mockResolvedValue([
    { identifier: 'a', name: 'Aude', quality: 'Enhanced', language: 'fr-FR' },
  ]);
  await expect(speechPort.listVoices()).resolves.toEqual([
    { id: 'a', name: 'Aude', language: 'fr-FR', isEnhanced: true },
  ]);
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  mockSpeech.getAvailableVoicesAsync.mockRejectedValue(new Error('panne'));
  await expect(speechPort.listVoices()).resolves.toEqual([]);
});

it('ne tient une phrase en pause que sur iPhone', () => {
  expect(speechPort.canPause).toBe(Platform.OS === 'ios');
  speechPort.pause();
  speechPort.resume();
  expect(mockSpeech.pause).toHaveBeenCalledTimes(1);
  expect(mockSpeech.resume).toHaveBeenCalledTimes(1);
});
