/**
 * Nom d'une partie de la messe pour une section de la base. Les noms français sont ceux de la page de la
 * messe ; une section sans nom d'usage garde son nom latin, dit comme tel. Un nom technique (« Ant 1_ »)
 * n'est jamais montré. Pur.
 */
import type { SearchResult } from '../../search/types.ts';

export type SectionName = { readonly text: string; readonly language: 'fr' | 'la' };

/** Début du nom de section, et nom de la partie. L'ordre compte : le premier qui convient l'emporte. */
const FRENCH_NAMES: readonly (readonly [pattern: RegExp, name: string])[] = [
  [/^Introitus/, 'Introït'],
  [/^OratioL/, 'Oraison'],
  [/^Oratio/, 'Collecte'],
  [/^Lectio/, 'Lecture'],
  [/^Proph_/, 'Prophétie'],
  [/^Graduale/, 'Graduel'],
  [/^Tractus/, 'Trait'],
  [/^Sequentia/, 'Séquence'],
  [/^Evangelium/, 'Évangile'],
  [/^Ultima Evangelium/, 'Dernier Évangile'],
  [/^Offertorium/, 'Offertoire'],
  [/^Secreta/, 'Secrète'],
  [/^Communio(?:P|$)/, 'Communion'],
  [/^Postcommunio/, 'Postcommunion'],
  [/^Super populum/, 'Oraison sur le peuple'],
  // Chandeleur, Cendres, Rameaux, messe chrismale, Vendredi et Samedi saints : un nom vrai pour tous.
  [/^Prelude/, 'Cérémonie du jour'],
  [/^Post Missam/, 'Après la messe'],
  [/^Præfatio/, 'Préface'],
  // Jeudi saint : la base l'intitule « De lotione pedum ».
  [/^Maundi/, 'Lavement des pieds'],
  // Quelques fichiers de la messe portent aussi des textes de l'office.
  [/^Ant /, 'Antienne'],
  [/^Hymnus/, 'Hymne'],
  [/^Responsory/, 'Répons'],
  [/^(?:Nocturn \d )?Versum/, 'Verset'],
  [/^Capitulum/, 'Capitule'],
  [/^Invit/, 'Invitatoire'],
];

/** Fichier des préfaces : ses sections portent le nom du temps, pas celui de la partie. */
export const PREFACE_FILE = 'Ordo/Prefationes';
const COMMEMORATION_PREFIX = /^Commemoratio(?: |$)/;
/** Nom latin en mots entiers : « Benedictio Fontis », pas « Gloria1 » ni « MLitany ». */
const LATIN_NAME_PATTERN = /^\p{Lu}\p{Ll}+(?: \p{L}\p{Ll}*)*$/u;

function namePreface(section: string): SectionName {
  if (section.startsWith('C-')) return { text: 'Communicantes', language: 'la' };
  if (section.startsWith('H-')) return { text: 'Hanc igitur', language: 'la' };
  return { text: 'Préface', language: 'fr' };
}

/** Nom de la partie où se trouve un texte ; `null` si la section n'a qu'un nom technique. */
export function nameSection({ file, section }: Pick<SearchResult, 'file' | 'section'>): SectionName | null {
  if (file === PREFACE_FILE) return namePreface(section);
  const part = section.replace(COMMEMORATION_PREFIX, '');
  const name = FRENCH_NAMES.find(([pattern]) => pattern.test(part))?.[1];
  if (name !== undefined) return { text: name, language: 'fr' };
  return LATIN_NAME_PATTERN.test(part) ? { text: part, language: 'la' } : null;
}

/** Vrai si le texte se dit en mémoire : par sa section, ou parce que tout son formulaire l'est ce jour-là. */
export function isSaidAsCommemoration({
  section,
  occurrence,
}: Pick<SearchResult, 'section' | 'occurrence'>): boolean {
  return occurrence?.role === 'commemoration' || COMMEMORATION_PREFIX.test(section);
}
