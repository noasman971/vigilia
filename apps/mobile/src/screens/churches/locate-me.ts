import { changeDiary } from '../../companion/use-diary';
import { findPosition } from '../../device/position-port';
import { say } from '../../ui/brief-notice';

const SEARCH_MS = 20_000;
const ANSWER_MS = 4000;
/** Trois décimales : une centaine de mètres. L'app ne garde pas de position plus fine. */
const round = (degrees: number): number => Math.round(degrees * 1000) / 1000;

/** « Autour de moi » : le lieu d'où l'on cherche devient celui du téléphone, ou l'app dit pourquoi non. */
export async function locateMe(): Promise<void> {
  say('Recherche de votre position…', SEARCH_MS);
  const answer = await findPosition();
  if (answer.status !== 'found') {
    const reason = answer.status === 'refused' ? 'n’est pas permise ici' : 'n’est pas disponible';
    say(`La position ${reason}. Tapez votre ville.`, ANSWER_MS);
    return;
  }
  const place = { name: 'ma position', lat: round(answer.lat), lon: round(answer.lon) };
  changeDiary((diary) => ({ ...diary, place }));
  say('');
}
