import { useListening, type Listening } from '../listening/use-listening';
import { useSettings } from '../preferences/settings-context';
import type { CompanionPrayer } from './texts';
import { listPrayerUnits } from './tongues';

/** Écoute des prières d'une page. @param id Nom de la page. @param prayers Celles qu'elle montre ouvertes. */
export function usePrayerListening(id: string, prayers: readonly CompanionPrayer[]): Listening {
  const { language } = useSettings().settings;
  const places = prayers.map((prayer) => ({ ...prayer, place: prayer.id }));
  const { language: spoken, units } = listPrayerUnits(places, language);
  return useListening(units.length === 0 ? null : { id: `${id}/${spoken}`, language: spoken, units });
}
