/** « Près de vous », « près d'Avignon », « près du Mans ». Pur. */
import type { Place } from '../../churches/church-types.ts';

/** Nom gardé d'un lieu qui vient du téléphone ; un lieu choisi porte celui de sa ville. */
export const OWN_POSITION = 'ma position';

export const isOwnPosition = (place: Place | null): boolean => place?.name === OWN_POSITION;

/** Le lieu d'où l'on cherche, après « près » : « de vous », « d'Avignon », « du Mans », « des Lilas ». */
export function writeNear(place: Place): string {
  if (isOwnPosition(place)) return 'de vous';
  const { name } = place;
  if (/^les? /iu.test(name))
    return name.replace(/^le(s?) /iu, (_words, many: string) => (many === '' ? 'du ' : 'des '));
  return /^[aeiouàâäéèêëîïôöùûüœæ]/iu.test(name) ? `d’${name}` : `de ${name}`;
}
