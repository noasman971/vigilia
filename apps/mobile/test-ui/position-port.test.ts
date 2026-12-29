// La position : elle reste sur le téléphone, et l'app ne propose pas la localisation de Google.
import {
  getCurrentPositionAsync,
  getLastKnownPositionAsync,
  hasServicesEnabledAsync,
  requestForegroundPermissionsAsync,
} from 'expo-location';

jest.unmock('../src/device/position-port');
jest.mock('expo-location', () => ({
  Accuracy: { Balanced: 3 },
  getCurrentPositionAsync: jest.fn(),
  getLastKnownPositionAsync: jest.fn(),
  hasServicesEnabledAsync: jest.fn(),
  requestForegroundPermissionsAsync: jest.fn(),
}));

const { findPosition } = jest.requireActual<typeof import('../src/device/position-port')>(
  '../src/device/position-port',
);
const answer = (fake: unknown, value: unknown) => (fake as jest.Mock).mockResolvedValue(value);

beforeEach(() => {
  // L'attente de neuf secondes ne doit pas retenir la suite.
  jest.useFakeTimers();
  jest.clearAllMocks();
  answer(requestForegroundPermissionsAsync, { granted: true });
  answer(hasServicesEnabledAsync, true);
  answer(getLastKnownPositionAsync, null);
  answer(getCurrentPositionAsync, { coords: { latitude: 48.85, longitude: 2.34 } });
});

afterEach(() => jest.useRealTimers());

it('se lit sans que le téléphone propose la localisation de Google', async () => {
  expect(await findPosition()).toEqual({ status: 'found', lat: 48.85, lon: 2.34 });
  expect(getCurrentPositionAsync).toHaveBeenCalledWith(
    expect.objectContaining({ mayShowUserSettingsDialog: false }),
  );
});

it('refusée ou éteinte, ne se cherche pas', async () => {
  answer(hasServicesEnabledAsync, false);
  expect(await findPosition()).toEqual({ status: 'unavailable' });
  answer(requestForegroundPermissionsAsync, { granted: false });
  expect(await findPosition()).toEqual({ status: 'refused' });
  expect(getCurrentPositionAsync).not.toHaveBeenCalled();
});
