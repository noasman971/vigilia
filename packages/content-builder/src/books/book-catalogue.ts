/** Livres que `npm run contenu:livres` va chercher. En ajouter un : sa fiche, sa ligne dans `library-sources.ts`, son plan ici. */
import type { BookRecipe } from './build-book.ts';
import { IMITATION } from './imitation.ts';

export const BOOKS: readonly BookRecipe[] = [IMITATION];
