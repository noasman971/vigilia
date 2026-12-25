/** L'heure de l'office dans Aujourd'hui : celle du moment, à une touche. */
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { usePhoneHour, useToday } from '../../liturgy/use-today';
import { preferences } from '../../preferences/store';
import { findResumableHour } from '../office/hour-place';
import { findTodayHour } from '../office/hour-request';
import { formatHourAddress, nameHour } from '../office/hours';

const readKeptHour = () => findResumableHour(preferences, new Date());

/** Nom, moment et adresse de cette heure. La date y est : la page montre bien le jour que dit Aujourd'hui. */
export function useHourLink() {
  const moment = { today: useToday(), phoneHour: usePhoneHour() };
  const [kept, setKept] = useState(readKeptHour);
  // Relue au retour de l'office.
  useFocusEffect(useCallback(() => setKept(readKeptHour()), []));
  const { date, hour, isNow } = findTodayHour(moment, kept);
  const params = { date, heure: formatHourAddress(hour) };
  return { name: nameHour(hour), isNow, address: { pathname: '/office', params } } as const;
}
