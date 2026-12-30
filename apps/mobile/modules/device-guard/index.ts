/** Module natif local d'Android. Expo Go et iOS ne l'ont pas : ils doivent s'ouvrir quand même. */
import { requireOptionalNativeModule } from 'expo';
import type { DeviceGuard } from './contract';

export const findDeviceGuard = (): DeviceGuard | null =>
  requireOptionalNativeModule<DeviceGuard>('DeviceGuard');
