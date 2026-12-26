// Vibrations du chapelet : le bon motif pour chaque prière, sur les deux systèmes. Quel pas fait sentir quelle prière :
// `rosary.test.tsx`.
import { impactAsync, notificationAsync } from 'expo-haptics';
import { Platform, Vibration } from 'react-native';
import { vibrateForPrayer } from '../src/device/haptics';

jest.mock('expo-haptics', () => ({
  ...jest.requireActual('expo-haptics'),
  impactAsync: jest.fn(async () => undefined),
  notificationAsync: jest.fn(async () => undefined),
}));
const vibrate = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => undefined);

/** Une dizaine, en court. */
const DECADE = ['pater', 'ave', 'ave', 'ave', 'gloria-patri'] as const;

afterEach(() => jest.restoreAllMocks());

it('Android : deux coups, des coups brefs, un coup long', () => {
  for (const prayer of DECADE) vibrateForPrayer(prayer);
  expect(vibrate.mock.calls).toEqual([[[0, 40, 90, 40]], [30], [30], [30], [220]]);
  expect(impactAsync).not.toHaveBeenCalled();
  expect(notificationAsync).not.toHaveBeenCalled();
});

describe('iOS', () => {
  beforeEach(() => void jest.replaceProperty(Platform, 'OS', 'ios'));

  it('trois effets différents, et jamais les durées d’Android', () => {
    const android = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => undefined);
    for (const prayer of DECADE) vibrateForPrayer(prayer);
    expect(jest.mocked(notificationAsync).mock.calls).toEqual([['success'], ['error']]);
    expect(jest.mocked(impactAsync).mock.calls).toEqual([['medium'], ['medium'], ['medium']]);
    expect(android).not.toHaveBeenCalled();
  });

  it('un effet refusé se note, sans arrêter le chapelet ni nommer la prière', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    jest.mocked(notificationAsync).mockRejectedValueOnce(new Error('indisponible'));
    vibrateForPrayer('pater');
    await Promise.resolve();
    await Promise.resolve();
    expect(warn.mock.calls).toEqual([['Vibration impossible.', expect.any(Error)]]);
  });
});
