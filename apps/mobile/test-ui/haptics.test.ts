// Vibrations du chapelet : le bon motif pour chaque pas, sur les deux systèmes.
import { impactAsync, notificationAsync } from 'expo-haptics';
import { Platform, Vibration } from 'react-native';
import { vibrateForPrayer } from '../src/device/haptics';
import { DECADES_ONLY, listRosarySteps } from '../src/devotions/rosary-steps';

jest.mock('expo-haptics', () => ({
  ...jest.requireActual('expo-haptics'),
  impactAsync: jest.fn(async () => undefined),
  notificationAsync: jest.fn(async () => undefined),
}));
const vibrate = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => undefined);

/** Pas d'une dizaine : un *Pater*, dix *Ave*, un *Glória Patri*. */
const DECADE = listRosarySteps(DECADES_ONLY).slice(0, 12);
const AVES = Array.from({ length: 10 });

afterEach(() => jest.restoreAllMocks());

it('Android : deux coups, dix coups brefs, un coup long', () => {
  for (const { prayer } of DECADE) vibrateForPrayer(prayer);
  expect(vibrate.mock.calls).toEqual([[[0, 40, 90, 40]], ...AVES.map(() => [30]), [220]]);
  expect(impactAsync).not.toHaveBeenCalled();
  expect(notificationAsync).not.toHaveBeenCalled();
});

describe('iOS', () => {
  beforeEach(() => void jest.replaceProperty(Platform, 'OS', 'ios'));

  it('trois effets différents, et jamais les durées d’Android', () => {
    const android = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => undefined);
    for (const { prayer } of DECADE) vibrateForPrayer(prayer);
    expect(jest.mocked(notificationAsync).mock.calls).toEqual([['success'], ['error']]);
    expect(jest.mocked(impactAsync).mock.calls).toEqual(AVES.map(() => ['medium']));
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
