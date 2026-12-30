/** Pères de l'Église dont un livre se lit dans l'app. Dates et sièges : sources dans `docs/livres.md`, « Les Pères de l'Église ». */
import type { ChurchFather } from '@vigilia/content-schema';

export const IGNATIUS_OF_ANTIOCH: ChurchFather = {
  name: 'Saint Ignace d’Antioche',
  see: 'Évêque d’Antioche',
  dates: 'mort martyr à Rome, vers 107 ou 113',
  death: 107,
};

export const CLEMENT_OF_ROME: ChurchFather = {
  name: 'Saint Clément de Rome',
  see: 'Évêque de Rome',
  dates: 'mort vers 99',
  death: 99,
};
