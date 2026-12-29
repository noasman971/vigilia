// Villes témoins face aux vraies limites. Elles viennent de « npm run contenu:dioceses », que ni la CI ni un clone n'ont lancé : sans
// elles, ces tests se sautent.
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { DioceseLimits } from '@vigilia/content-schema';
import { describe, expect, test } from 'vitest';
import { findDiocese } from '../../src/dioceses/find-diocese.ts';

const LIMITS_PATH = fileURLToPath(
  new URL('../../../../content/private/bibliotheque/dioceses-openstreetmap/limites.json', import.meta.url),
);
const limits: DioceseLimits | null = existsSync(LIMITS_PATH)
  ? (JSON.parse(readFileSync(LIMITS_PATH, 'utf8')) as { documents: { 'dioceses/limits': DioceseLimits } })
      .documents['dioceses/limits']
  : null;

type Town = readonly [name: string, lat: number, lon: number, diocese: string | null];

/** Limites qui ne suivent pas le département, villes voisines de deux diocèses. */
const TOWNS: readonly Town[] = [
  ['Paris', 48.853, 2.3499, 'paris'],
  ['Cergy', 49.0364, 2.0761, 'pontoise'],
  ['Versailles', 48.8049, 2.1204, 'versailles'],
  ['Marseille', 43.2965, 5.3698, 'marseille'],
  ['Aubagne', 43.2927, 5.5708, 'marseille'],
  ['Aix-en-Provence', 43.5297, 5.4474, 'aix'],
  ['Lyon', 45.764, 4.8357, 'lyon'],
  ['Roanne', 46.0367, 4.0689, 'lyon'],
  ['Saint-Étienne', 45.4397, 4.3872, 'saint-etienne'],
  ['Lille', 50.6292, 3.0573, 'lille'],
  ['Dunkerque', 51.0343, 2.3768, 'lille'],
  ['Douai', 50.3704, 3.0798, 'cambrai'],
  ['Le Havre', 49.4944, 0.1079, 'le-havre'],
  ['Rouen', 49.4432, 1.0993, 'rouen'],
  ['Dieppe', 49.9229, 1.0775, 'rouen'],
  ['Reims', 49.2583, 4.0317, 'reims'],
  ['Charleville-Mézières', 49.7735, 4.7206, 'reims'],
  ['Châlons-en-Champagne', 48.9567, 4.3631, 'chalons'],
  ['Montbéliard', 47.5103, 6.8017, 'belfort'],
  ['Besançon', 47.2378, 6.0241, 'besancon'],
  ['Vesoul', 47.6235, 6.1558, 'besancon'],
  ['Annecy', 45.8992, 6.1294, 'annecy'],
  ['Albertville', 45.6755, 6.3927, 'chambery'],
  ['Châteauroux', 46.8103, 1.6913, 'bourges'],
  ['Évreux', 49.0241, 1.1508, 'evreux'],
  ['Honfleur', 49.4197, 0.2331, 'bayeux'],
];

/** Communes qu'OpenStreetMap met dans deux diocèses ou dans aucun (`limit-corrections.ts`), et leurs voisines. */
const CORRECTED: readonly Town[] = [
  ['Suré', 48.3685, 0.3975, 'seez'],
  ['Origny-le-Roux', 48.3446, 0.4196, 'seez'],
  ['Saint-Fulgent-des-Ormes', 48.319, 0.4475, 'seez'],
  ['Mamers', 48.349, 0.369, 'le-mans'],
  ['Arçonnay', 48.3968, 0.089, null],
  ['Saint-Paterne', 48.4163, 0.1119, null],
  ['Alençon', 48.4306, 0.0914, 'seez'],
  ['Les Aulneaux', 48.4364, 0.3339, 'le-mans'],
  ['Blèves', 48.4559, 0.3467, 'le-mans'],
  ['Pont-Farcy', 48.9368, -1.0368, 'coutances'],
  ['Pleines-Œuvres', 48.9411, -1.0052, 'coutances'],
  ['Ménil-Vin', 48.8497, -0.3189, 'seez'],
  ['Armentières-sur-Avre', 48.6836, 0.8069, 'evreux'],
  ['Chennebrun', 48.6798, 0.7833, 'evreux'],
  ['Saint-Christophe-sur-Avre', 48.7001, 0.8163, 'evreux'],
  ['Marolles', 49.1703, 3.1046, 'beauvais'],
  ['Courtieux', 49.385, 3.085, 'beauvais'],
  ['Ameuvelle', 47.949, 5.9521, 'besancon'],
  ['Solemont', 47.3461, 6.7048, 'belfort'],
  ['Tournon-Saint-Pierre', 46.744, 0.944, 'tours'],
  ['Tournon-Saint-Martin', 46.7322, 0.9544, 'bourges'],
  ['Orain', 47.6089, 5.4294, null],
  ['Barges, au bord de Voisey', 47.855, 5.8236, 'besancon'],
];

/** Un quai, une île, une cale : le trait simplifié ne doit pas les laisser en mer. */
const SHORES: readonly Town[] = [
  ['Vieux-Port de Marseille', 43.2951, 5.3735, 'marseille'],
  ['Saint-Malo, dans les murs', 48.6493, -2.0257, 'rennes'],
  ['Mont-Saint-Michel', 48.6361, -1.5115, 'coutances'],
  ['Mont-Saint-Michel, à la mairie', 48.635, -1.5107, 'coutances'],
  ['Bréhat', 48.846, -2.998, 'saint-brieuc'],
  ['Île de Sein', 48.037, -4.853, 'quimper'],
  ['Ouessant', 48.457, -5.096, 'quimper'],
  ['Port de l’île d’Yeu', 46.7277, -2.3476, 'lucon'],
  ['Le Palais, Belle-Île', 47.3478, -3.1535, 'vannes'],
  ['Porquerolles', 42.999, 6.203, 'frejus'],
  ['Porto-Vecchio', 41.5903, 9.288, 'ajaccio'],
  ['Hendaye', 43.3743, -1.7745, 'bayonne'],
  ['Calais', 50.9672, 1.8595, 'arras'],
];

const OVERSEAS: readonly Town[] = [
  ['Fort-de-France', 14.6161, -61.0588, 'fort-de-france'],
  ['Pointe-à-Pitre', 16.2411, -61.5331, 'basse-terre'],
  ['Saint-Barthélemy', 17.896, -62.852, 'basse-terre'],
  ['Saint-Martin', 18.067, -63.082, 'basse-terre'],
  ['Cayenne', 4.9224, -52.3135, 'cayenne'],
  ['Saint-Denis de La Réunion', -20.8789, 55.4481, 'la-reunion'],
  ['Nouméa', -22.2758, 166.458, 'noumea'],
  ['Papeete', -17.5516, -149.5585, 'papeete'],
  ['Nuku Hiva', -8.9111, -140.0997, 'taiohae'],
  ['Mata-Utu', -13.2825, -176.1764, 'wallis'],
  ['Saint-Pierre', 46.7811, -56.1764, 'la-rochelle'],
  ['Miquelon', 47.1003, -56.379, 'la-rochelle'],
  ['Lifou', -20.95, 167.25, 'noumea'],
  ['Bora-Bora', -16.5, -151.74, 'papeete'],
  ['Marie-Galante', 15.94, -61.27, 'basse-terre'],
  ['Futuna', -14.29, -178.13, 'wallis'],
];

/** À l'étranger, en mer, ou sans diocèse connu : l'app ne nomme personne. */
const NOWHERE: readonly Town[] = [
  ['Genève', 46.2044, 6.1432, null],
  ['Kehl', 48.5733, 7.8152, null],
  ['Londres', 51.5, -0.12, null],
  ['Monaco, cathédrale', 43.7303, 7.4226, null],
  ['Monaco, Saint-Charles', 43.7407, 7.4258, null],
  ['Monaco, Fontvieille', 43.7287, 7.4163, null],
  ['Monaco, au bord de Cap-d’Ail', 43.7308, 7.4112, null],
  ['Mamoudzou', -12.7806, 45.2278, null],
  ['Golfe de Gascogne', 45.5, -4, null],
];

describe.skipIf(limits === null)('villes témoins', () => {
  test.each([
    ['villes', TOWNS],
    ['communes corrigées', CORRECTED],
    ['bords de mer', SHORES],
    ['outre-mer', OVERSEAS],
    ['ailleurs', NOWHERE],
  ])('%s', (_, towns) => {
    if (limits === null) return;
    const found = towns.map(([name, lat, lon]) => [name, findDiocese(limits, { lat, lon })]);
    expect(found).toEqual(towns.map(([name, , , diocese]) => [name, diocese]));
  });

  test('à Beausoleil et à Cap-d’Ail, contre Monaco, c’est encore Nice', () => {
    if (limits === null) return;
    // À une cinquantaine de mètres de la frontière.
    expect(findDiocese(limits, { lat: 43.7402, lon: 7.4205 })).toBe('nice');
    expect(findDiocese(limits, { lat: 43.7416, lon: 7.4241 })).toBe('nice');
    expect(findDiocese(limits, { lat: 43.7427, lon: 7.4234 })).toBe('nice');
    expect(findDiocese(limits, { lat: 43.7205, lon: 7.4043 })).toBe('nice');
  });
});
