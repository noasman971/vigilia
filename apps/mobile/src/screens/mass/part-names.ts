/**
 * Noms français des parties de la messe, repris de la maquette C. Le moteur ne donne que le titre latin de
 * l'Ordo, ou rien pour le dernier Évangile et les parties ajoutées.
 */
import { computeDayOfWeek, type CivilDate, type MassPart, type MassPartKey } from '@vigilia/liturgy-engine';
import { nameCelebration } from '../../liturgy/celebration-name.ts';

const PART_NAMES: Readonly<Record<MassPartKey, string>> = {
  prelude: 'Avant la messe',
  'foot-of-the-altar': 'Prières au bas de l’autel',
  incensation: 'Encensement',
  introit: 'Introït',
  kyrie: 'Kyrie',
  gloria: 'Gloria',
  collect: 'Collecte',
  epistle: 'Lecture',
  gradual: 'Graduel',
  gospel: 'Évangile',
  creed: 'Credo',
  offertory: 'Offertoire',
  secret: 'Secrète',
  preface: 'Préface',
  canon: 'Canon',
  'communion-preparation': 'Préparation à la communion',
  communion: 'Communion',
  postcommunion: 'Postcommunion',
  conclusion: 'Conclusion',
  'last-gospel': 'Dernier Évangile',
  'leonine-prayers': 'Prières après la messe basse',
  'post-missam': 'Après la messe',
};

/** Titres d'une partie : le nom français, et le latin de l'Ordo s'il dit autre chose. */
export type PartNames = { readonly title: string; readonly latinTitle: string | null };

/** Nom d'une partie. Au temps pascal, l'Ordo intitule le graduel « Allelúja. » : le nom français suit. */
export function nameMassPart({ key, title }: Pick<MassPart, 'key' | 'title'>): PartNames {
  const isAlleluia = key === 'gradual' && title !== null && /^Allel/.test(title);
  const name = isAlleluia ? 'Alléluia' : PART_NAMES[key];
  return { title: name, latinTitle: title === name ? null : title };
}

/** Nom du texte continu qui tient lieu de messe, les Vendredi et Samedi saints seuls. */
export const nameFullText = (date: CivilDate): PartNames => ({
  title: nameCelebration({ isFullText: true }, computeDayOfWeek(date)),
  latinTitle: null,
});
