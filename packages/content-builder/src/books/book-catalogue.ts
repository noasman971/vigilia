/** Livres que `npm run contenu:livres` va chercher. En ajouter un : sa fiche, sa ligne dans `library-sources.ts`, son plan ici. */
import { ATHANASIUS_ON_ANTONY } from './athanase-antoine.ts';
import { AUGUSTINE_CITY } from './augustin-cite.ts';
import { AUGUSTINE_CONFESSIONS } from './augustin-confessions.ts';
import { AUGUSTINE_TRINITY } from './augustin-trinite.ts';
import { BASIL_ON_SIX_DAYS } from './basile-hexaemeron.ts';
import type { BookRecipe } from './build-book.ts';
import { CHRYSOSTOM_MATTHEW } from './chrysostome-matthieu.ts';
import { CHRYSOSTOM_PRIESTHOOD } from './chrysostome-sacerdoce.ts';
import { CLEMENT_TO_CORINTH } from './clement-corinthiens.ts';
import { CYPRIAN_ON_UNITY } from './cyprien-unite.ts';
import { CYRIL_CATECHESES } from './cyrille-catecheses.ts';
import { DIDACHE } from './didache.ts';
import { GREGORY_DIALOGUES } from './gregoire-dialogues.ts';
import { IGNATIUS_LETTERS } from './ignace-lettres.ts';
import { IMITATION } from './imitation.ts';
import { IRENAEUS_HERESIES } from './irenee-heresies.ts';
import { JUSTIN_APOLOGIES } from './justin-apologies.ts';
import { JUSTIN_TRYPHO } from './justin-tryphon.ts';

export const BOOKS: readonly BookRecipe[] = [
  IMITATION,
  CLEMENT_TO_CORINTH,
  IGNATIUS_LETTERS,
  CYPRIAN_ON_UNITY,
  JUSTIN_APOLOGIES,
  JUSTIN_TRYPHO,
  ATHANASIUS_ON_ANTONY,
  BASIL_ON_SIX_DAYS,
  AUGUSTINE_CONFESSIONS,
  IRENAEUS_HERESIES,
  AUGUSTINE_CITY,
  CHRYSOSTOM_PRIESTHOOD,
  DIDACHE,
  AUGUSTINE_TRINITY,
  CHRYSOSTOM_MATTHEW,
  // Texte relu sur le poste : en dernier, pour qu'un fichier absent n'arrête pas les autres livres.
  GREGORY_DIALOGUES,
  CYRIL_CATECHESES,
];

/** Livres nommés sur la ligne de commande ; tous, si elle n'en nomme aucun. @throws Livre inconnu. */
export function chooseBooks(ids: readonly string[]): readonly BookRecipe[] {
  if (ids.length === 0) return BOOKS;
  return ids.map((id) => {
    const recipe = BOOKS.find((book) => book.id === id);
    if (recipe !== undefined) return recipe;
    throw new Error(`Livre inconnu : ${id}. Livres connus : ${BOOKS.map((book) => book.id).join(', ')}.`);
  });
}
