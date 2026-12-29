import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import type { Novena, NovenaFeast } from '../../devotions/novena';
import { saveNovenas, takeCurrentNovenas } from '../../devotions/stored-novenas';
import { useContentState } from '../../content/content-context';
import { todayInPhoneTimeZone } from '../../liturgy/day-view';
import { useEngine } from '../../liturgy/engine-context';
import { preferences } from '../../preferences/store';
import { syncPrayerReminders } from '../../reminders/phone-reminders';
import { readFeastTitle } from './novena-feasts';

const readCurrentNovenas = () => takeCurrentNovenas(preferences, todayInPhoneTimeZone(new Date()));

/**
 * Neuvaines gardées, relues à chaque retour sur l'écran : un autre écran a pu les changer. Une neuvaine finie s'efface à
 * ce moment-là seulement, jamais sous les yeux de qui prie à minuit.
 */
export function useNovenas() {
  const [novenas, setNovenas] = useState(readCurrentNovenas);
  useFocusEffect(useCallback(() => setNovenas(readCurrentNovenas()), []));
  return {
    novenas,
    /**
     * Garde ces neuvaines, puis refait leurs rappels sur le téléphone.
     * @returns Faux si le téléphone a refusé : rien ne change à l'écran non plus, et `SaveFailure` doit le dire.
     */
    save(next: readonly Novena[]): boolean {
      const isSaved = saveNovenas(preferences, next);
      if (!isSaved) return false;
      setNovenas(next);
      void syncPrayerReminders();
      return true;
    },
  };
}

/** Lit le titre latin d'une fête gardée. */
export function useFeastTitles(): (feast: NovenaFeast | null) => string | null {
  const engine = useEngine();
  const { state } = useContentState();
  if (state.status !== 'ready') throw new Error('Neuvaine : la base de contenu n’est pas prête.');
  const { data } = state.content;
  return (feast) => (feast === null ? null : readFeastTitle(engine, data, feast));
}
