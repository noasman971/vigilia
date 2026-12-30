// La bibliothèque d'un test (Bibles, textes du chapelet) et ses livres à lire : aucune au départ, comme dans une app construite sans elle.
// Le résultat ne dépend donc pas de `assets/content/bibliotheque.db`, que chacun a ou n'a pas sur son poste.
import type { InstallPorts } from '../../src/content/install-content';
import type { Library, TextBase } from '../../src/library/library-types';
import { FakePhone, makeDatabaseFile } from '../../test/content/fake-phone';

/** Seuls son en-tête et son MD5 comptent. */
const DELIVERED = makeDatabaseFile(7);

const delivered = new Map<TextBase, Library>();

/**
 * Livre l'app avec cette bibliothèque, déjà installée. À appeler avant le premier `openApp` du fichier : l'app n'ouvre
 * sa bibliothèque qu'une fois. Seulement des textes de fantaisie (« verset 1 ») : le dépôt est public.
 */
export function deliverLibrary(library: Library): void {
  delivered.set('library', library);
}

/** Livre l'app avec ces livres à lire, déjà installés, dans leur base. */
export function deliverBooks(library: Library): void {
  delivered.set('books', library);
}

/** Remplace `src/library/device-library.ts` (`setup.ts`). */
export function createLibraryPorts(base: TextBase): InstallPorts<Library> {
  const library = delivered.get(base);
  if (library === undefined) throw new Error('App d’essai construite sans bibliothèque.');
  const { currentName } = new FakePhone({ embedded: DELIVERED });
  const { ports } = new FakePhone({ embedded: DELIVERED, files: { [currentName]: DELIVERED } });
  return { ...ports, open: () => library };
}
