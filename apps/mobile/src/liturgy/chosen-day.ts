import { useSyncExternalStore } from 'react';
import { useToday } from './use-today';

/** Jour choisi dans le calendrier de l'accueil : l'accueil et la messe le suivent. En mémoire seulement. */
type Choice = { readonly date: string; readonly today: string };

let choice: Choice | null = null;
const listeners = new Set<() => void>();

/** Choisit un jour ; aujourd'hui efface le choix. */
export function chooseDay(date: string, today: string): void {
  choice = date === today ? null : { date, today };
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Jour choisi, ou aujourd'hui. Un choix d'hier ne vaut plus : le lendemain, l'app revient au jour. */
export function useChosenDay(): string {
  const today = useToday();
  const chosen = useSyncExternalStore(subscribe, () => choice);
  return chosen !== null && chosen.today === today ? chosen.date : today;
}

let wantsCalendar = false;

/** Une fête touchée dans une liste : l'accueil s'ouvre à ce jour, sur son calendrier. */
export function showInCalendar(date: string, today: string): void {
  chooseDay(date, today);
  wantsCalendar = true;
}

/** Vrai une seule fois après `showInCalendar`. */
export function takeCalendarRequest(): boolean {
  const wanted = wantsCalendar;
  wantsCalendar = false;
  return wanted;
}
