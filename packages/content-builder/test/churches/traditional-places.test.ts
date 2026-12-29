import { describe, expect, it } from 'vitest';
import { readTraditionalPlace, type PlaceTags } from '../../src/churches/traditional-places.ts';

const CATHOLIC = { amenity: 'place_of_worship', religion: 'christian', denomination: 'roman_catholic' };
const read = (tags: PlaceTags) => readTraditionalPlace({ ...CATHOLIC, ...tags });

describe('communauté nommée', () => {
  it.each([
    ['FSSP', { operator: 'FSSP' }],
    ['FSSP', { operator: 'Fraternité Sacerdotale Saint-Pierre' }],
    ['FSSP', { description: 'Priestly Fraternity of St. Peter parish' }],
    ['FSSP', { website: 'https://www.fssp.example/' }],
    ['ICRSP', { operator: 'Institut du Christ-Roi Souverain Prêtre' }],
    ['ICRSP', { operator: 'Institute of Christ the King Sovereign Priest' }],
    ['ICRSP', { 'contact:website': 'icrsp-exemple.fr/messes' }],
    ['IBP', { operator: 'Institut du Bon Pasteur' }],
    ['FSSPX', { operator: 'Fraternité Sacerdotale Saint-Pie X' }],
    ['FSSPX', { operator: 'Society of Saint Pius X', 'operator:short': 'FSSPX' }],
    ['FSSPX', { denomination: 'sspx' }],
    ['FSSPX', { operator: 'Bractwo Świętego Piusa X' }],
    ['FSSPX', { 'operator:wikidata': 'Q868160' }],
    ['FSSPX', { website: 'https://laportelatine.org/lieux/exemple' }],
    [
      'amis-FSSPX',
      { operator: 'Capucins', description: 'Amis FSSPX', website: 'https://laportelatine.org/x' },
    ],
  ] as const)('%s : %o', (community, tags) => {
    expect(read(tags)).toEqual({ community });
  });

  it('une paroisse dont le patron est saint Pie X n’est pas à la FSSPX', () => {
    expect(read({ name: 'Église Saint-Pie X' })).toBeNull();
    expect(read({ name: 'St. Pius X', operator: 'Saint Pius X Parish' })).toBeNull();
    expect(read({ name: 'Église Saint-Pierre', operator: 'Paroisse Saint-Pierre' })).toBeNull();
  });
});

describe('messe traditionnelle, sans communauté nommée', () => {
  it.each<PlaceTags>([
    { description: 'Messe selon le missel de 1962 chaque dimanche' },
    { description: 'Traditional Roman Catholic Latin Mass' },
    { description: 'Mis in de buitengewone vorm, Tridentijnse ritus' },
    { service_times: 'Su 09:45 "Roman Rite - Ordinary form"; Su 11:00 "Roman Rite - Extraordinary form"' },
    { denomination: 'Catholic_-_Tridentin' },
    { denomination: 'traditionalist_catholic' },
    { name: 'Our Lady Traditional Catholic Church', denomination: '' },
  ])('%o', (tags) => {
    expect(read(tags)).toEqual({ community: null });
  });

  it.each<PlaceTags>([
    { description: 'Église construite en 1962' },
    { description: 'kapel in neo-traditionele stijl' },
    { description: 'Selon la tradition, saint Martin y a prié' },
    { description: 'Uno de los templos más extraordinarios de la provincia' },
    { description: 'Église de tradition gothique' },
    { name: 'Saint Mary', rite: 'latin' },
  ])('rien : %o', (tags) => {
    expect(read(tags)).toBeNull();
  });
});

describe('ce qui n’est pas catholique romain', () => {
  it.each<PlaceTags>([
    { denomination: 'old_catholic', operator: 'Institut du Bon Pasteur' },
    { name: 'Église vieille-catholique', description: 'messe tridentine' },
    { denomination: 'romanian_orthodox', operator: 'FSSPX' },
    {
      name: 'Église orthodoxe',
      denomination: '',
      description: 'liturgie traditionnelle, messe traditionnelle',
    },
    { denomination: 'anglican', description: 'traditional Latin Mass' },
    { denomination: 'lutheran', service_times: 'Su 10:00 "traditional mass"' },
    { denomination: 'traditionalist_catholic', name: 'Catedral de El Palmar de Troya' },
    { denomination: 'traditionalist_catholic', operator: 'Society of Saint Pius V' },
    { denomination: 'traditionalist_catholic', operator: 'CMRI' },
    { denomination: '', name: 'Traditional Christian Church' },
    { denomination: '', description: 'traditional Latin mass' },
    { denomination: '', 'not:denomination': 'roman_catholic', name: 'Traditional Catholic Church' },
    { denomination: '', 'not:denomination': 'roman_catholic;orthodox', operator: 'FSSP' },
  ])('%o', (tags) => {
    expect(read(tags)).toBeNull();
  });

  it('seulement un lieu de culte : ni école, ni maison', () => {
    expect(read({ amenity: 'school', operator: 'FSSPX' })).toBeNull();
  });
});
