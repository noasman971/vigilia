import { findPrayer } from '../../companion/texts';
import { useDevotions } from '../../companion/use-texts';
import { useToday } from '../../liturgy/use-today';
import { selectAngelus, type AngelusName } from './day-moment';

/** « Angélus » ou « Regina cæli », selon le jour ; `null` si l'app n'en a pas le texte. */
export function useAngelus(): AngelusName | null {
  const hasAngelusText = findPrayer(useDevotions(), 'angelus') !== null;
  return selectAngelus(useToday(), hasAngelusText);
}
