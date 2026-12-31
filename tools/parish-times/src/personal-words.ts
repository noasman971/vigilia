/** Ni courriel, ni téléphone, ni nom de prêtre ne se garde. Automatique, donc imparfait : rien de ces textes ne sort dans l'export. */

const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/gu;
const PHONE = /(?:\+?\d{1,3}[ .-]?)?\(?\d{2,4}\)?(?:[ .-]\d{2,4}){2,4}(?:\s?(?:poste|ext\.?|#)\s?\d+)?/gu;
/** « 16.30-17.30 » n'est pas un numéro. */
const HOURS = /^\d{1,2}[.:][0-5]\d ?- ?\d{1,2}[.:][0-5]\d$/u;
const PERSON =
  /\b(l'abbé|abbé|père|frère|monsieur|mgr|fr\.|father|padre|pe\.|don|pfarrer|pater|p\.|ks\.|pastoor|mossèn)\s+(?:\p{Lu}[\p{L}'’.-]+\s*){1,4}/giu;

export const removePersonalWords = (text: string): string =>
  text
    .replace(/(\d[.:]\d\d)\s?[-–—]\s?(?=\d{1,2}[.:]\d\d)/gu, '$1 - ')
    .replace(EMAIL, '[courriel]')
    .replace(PHONE, (match) => (HOURS.test(match) ? match : '[téléphone]'))
    .replace(PERSON, (match, title: string) => (/\s\p{Lu}/u.test(match) ? `${title} [nom] ` : match))
    .replace(/ +/gu, ' ')
    .trim();
