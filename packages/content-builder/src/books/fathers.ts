/** Pères de l'Église dont un livre se lit dans l'app. Dates et sièges : sources dans `docs/livres.md`, « Les Pères de l'Église ». */
import type { ChurchFather } from '@vigilia/content-schema';

export const JUSTIN_MARTYR: ChurchFather = {
  name: 'Saint Justin',
  see: 'Philosophe',
  dates: 'mort martyr à Rome, vers 165',
  death: 165,
};

export const CYPRIAN_OF_CARTHAGE: ChurchFather = {
  name: 'Saint Cyprien',
  see: 'Évêque de Carthage',
  dates: 'mort martyr le 14 septembre 258',
  death: 258,
};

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
