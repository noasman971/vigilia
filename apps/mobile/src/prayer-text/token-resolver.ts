/** Appel « $Nom » : la prière commune de ce nom, dans le fichier de prières du texte qui l'appelle. */
import type { FileId, TextDomain, TextLookup } from '@vigilia/content-reader';
import type { TokenResolver } from '@vigilia/text-markup';

/**
 * Fichier des prières communes. La messe et l'office ont chacun le leur, et la ponctuation n'y est pas toujours
 * la même : un appel se lit dans le domaine du texte qui le porte.
 */
export type CommonPrayersFile = { readonly domain: TextDomain; readonly file: FileId };

/**
 * Texte d'une prière commune, si la base n'en a qu'un et qu'il ne dépend pas du jour ; `null` sinon.
 * @param texts Textes de la base.
 * @param prayers Fichier où chercher.
 * @param section Nom de la prière : « Per Dominum ».
 */
export function findCommonPrayer(
  texts: TextLookup,
  { domain, file }: CommonPrayersFile,
  section: string,
): string | null {
  const [variant, ...others] = texts.findVariants(domain, file, section, 'la');
  return variant === undefined || variant.isDayDependent || others.length > 0 ? null : variant.text;
}

/** Lecteur des appels « $Nom ». Les autres appels dépendent du jour ou de l'heure : ils restent sans réponse. */
export const createCommonPrayerResolver =
  (texts: TextLookup, prayers: CommonPrayersFile): TokenResolver =>
  ({ sigil, name }) =>
    sigil === '$' ? findCommonPrayer(texts, prayers, name) : null;
