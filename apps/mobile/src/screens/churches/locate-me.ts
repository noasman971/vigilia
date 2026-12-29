import { measureDistance } from '../../churches/church-geometry';
import type { Place } from '../../churches/church-types';
import { changeDiary } from '../../companion/use-diary';
import { findPosition, type PositionAnswer } from '../../device/position-port';
import { say } from '../../ui/brief-notice';
import { isOwnPosition, OWN_POSITION } from './place-words';

const SEARCH_MS = 20_000;
const ANSWER_MS = 4000;
/** Moins loin, la carte ouverte n'a pas à bouger. En km. */
const MOVED = 0.5;
/** Trois décimales : une centaine de mètres. L'app ne garde pas de position plus fine. */
const round = (degrees: number): number => Math.round(degrees * 1000) / 1000;

type Found = Extract<PositionAnswer, { readonly status: 'found' }>;
const describeOwnPosition = ({ lat, lon }: Found): Place => ({
  name: OWN_POSITION,
  lat: round(lat),
  lon: round(lon),
});

/**
 * « Autour de moi » : le lieu d'où l'on cherche devient celui du téléphone, ou l'app dit pourquoi non.
 * @returns Ce lieu, ou `null`.
 */
export async function locateMe(): Promise<Place | null> {
  say('Recherche de votre position…', SEARCH_MS);
  const answer = await findPosition();
  if (answer.status !== 'found') {
    const reason = answer.status === 'refused' ? 'n’est pas permise ici' : 'n’est pas disponible';
    say(`La position ${reason}. Tapez votre ville.`, ANSWER_MS);
    return null;
  }
  const own = describeOwnPosition(answer);
  changeDiary((diary) => ({ ...diary, place: own }));
  say('');
  return own;
}

/** À l'ouverture de l'écran, sans rien annoncer. Une ville choisie pendant la recherche l'emporte. */
export async function locateOnOpening(): Promise<PositionAnswer['status']> {
  const answer = await findPosition();
  if (answer.status !== 'found') return answer.status;
  const own = describeOwnPosition(answer);
  changeDiary((diary) => {
    const { place } = diary;
    const isKept = place !== null && (!isOwnPosition(place) || measureDistance(place, own) < MOVED);
    return isKept ? diary : { ...diary, place: own };
  });
  return 'found';
}
