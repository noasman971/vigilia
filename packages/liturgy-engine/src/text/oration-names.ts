// Noms dans les oraisons, d'après Divinum Officium : missa/propers.pl (`replaceNdot` l. 793-812,
// `replaceNpb` l. 814-834 ; filtre de [Name], l. 188-193 et 535-540) et horas/horascommon.pl
// (`papal_rule` l. 2350-2354, `papal_prayer` l. 2361-2392) (licence MIT, Copyright (c) 2026 Divinum
// Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Noms dans les oraisons (lot P13 ; `docs/messe.md`, « Composition des propres », règle 5). Écrit pour la messe,
 * sorti de `src/mass/` au lot L4 de la phase 5, sans changement :
 *
 * - `replaceNdot` : « N. » (ou « N. … N. ») remplacé par le nom de [Name] (ligne `<type>=` si [Name] en
 *   a), à défaut par le [Name] du formulaire, puis de la mémoire retenue ; sans nom, « N. » reste ;
 * - `papal_prayer` : oraison du commun des souverains pontifes (`Commune/C4b`, lu dans l'office), nom
 *   de la règle `OPapa<C|M|D>=Nom;` ; hors des martyrs, le passage entre parenthèses est ôté ;
 * - `replaceNpb` : « N.p » de l'oraison du couronnement remplacé par l'accusatif du nom du pape donné
 *   par le réglage (mis tel quel, jamais décliné ; relecture de P13), ou par « N. ».
 */
import { readSection, type OfficeFile, type TextReader } from './text-resolution.ts';

/**
 * Où se cherche un nom que le texte ne donne pas : le lecteur, l'office qui gagne (`%winner`) et la mémoire
 * retenue (`%commemoratio`). La messe passe ses textes (`MassTexts`), l'office les siens (`OfficeTexts`).
 */
export type NameSources = {
  readonly reader: TextReader;
  readonly winner: OfficeFile | null;
  readonly retained: OfficeFile | null;
};

/** Section d'un fichier lue pour la composition (`setupstring`), ou chaîne vide. */
function readText(texts: NameSources, file: string | null, section: string): string {
  return file === null ? '' : (readSection(texts.reader, file, section) ?? '');
}

/**
 * Nom à mettre pour « N. » (`oratio` l. 188-193, `getcommemoratio` l. 535-540) : ligne `<type>=` de
 * [Name] si [Name] en a une, sinon sa première ligne ; texte après le premier « = ».
 * @param nameSection Section [Name] (vide si absente).
 * @param type Oraison (`Oratio`, `Secreta`, `Postcommunio`).
 */
export function selectNameLine(nameSection: string, type: string): string {
  let lines = nameSection.split('\n');
  if (nameSection.includes(`${type}=`)) lines = lines.filter((line) => line.includes(`${type}=`));
  return (lines[0] ?? '').replace(/^.*?=/u, '');
}

/**
 * `replaceNdot` : « N. » remplacé par le nom (celui donné, sinon le [Name] du formulaire, sinon celui
 * de la mémoire retenue).
 * @param texts Composition.
 * @param text Oraison.
 * @param name Nom tiré du [Name] du fichier de l'oraison, ou chaîne vide.
 */
export function replaceNameDot(texts: NameSources, text: string, name: string): string {
  if (!/N\./u.test(text)) return text;
  let chosen = name;
  if (chosen === '') chosen = readText(texts, texts.winner?.file ?? null, 'Name');
  if (chosen === '') chosen = readText(texts, texts.retained?.file ?? null, 'Name');
  if (chosen === '') return text;
  const flat = chosen.replace(/[\r\n]/gu, '');
  return text.replace(/N\. .*? N\./u, () => flat).replace(/N\./u, () => flat);
}

/** Règle du commun des souverains pontifes : `OPapa[e]<C|M|D>=Nom;`. */
export type PapalRule = { readonly isPlural: boolean; readonly kind: string; readonly name: string };

/**
 * `papal_rule` (oraison, pas mémoire) : `null` si la règle n'en a pas.
 * @param rule Règle du fichier de l'oraison.
 */
export function readPapalRule(rule: string): PapalRule | null {
  const match = /OPapa(e)?([CMD])=(.*?);/iu.exec(rule);
  return match === null ? null : { isPlural: match[1] !== undefined, kind: match[2]!, name: match[3]! };
}

/**
 * `papal_prayer` à la messe : section `<type>` (`Oratio91` au pluriel pour la collecte) de
 * `Commune/C4b`, nom mis, parenthèses traitées selon le genre (martyr ou non).
 * @param texts Composition.
 * @param papal Règle lue.
 * @param type Oraison.
 */
export function composePapalPrayer(texts: NameSources, papal: PapalRule, type: string): string {
  const section = papal.isPlural && type === 'Oratio' ? 'Oratio91' : type;
  let prayer = readText(texts, 'Commune/C4b', section);
  prayer = prayer.replace(/ N\.([a-z ]+N\.)*/u, () => ` ${papal.name}`);
  if (!/M/iu.test(papal.kind)) return prayer.replace(/\s*\((.|~[\s\n\r]*)*?\)/u, '');
  return prayer.replace(/[()]/gu, '');
}

/**
 * `replaceNpb(…, 'p', 'um')` : « N.p » remplacé par l'accusatif du nom du pape, tel que le réglage le
 * donne (« Leonem », « Ioannem Paulum »), ou par « N. » sans réglage. DO déduit l'accusatif de l'ablatif
 * par la dernière lettre (« -e » en « -em », « -o » en « -um ») ; le moteur ne décline rien (décision
 * technique, relecture de P13 : la règle de DO échoue sur un nom composé).
 * @param text Oraison du couronnement.
 * @param accusative Accusatif du réglage, ou `null`.
 */
export function replacePopeName(text: string, accusative: string | null): string {
  return text.replace(/N\.p/gu, () => accusative ?? 'N.');
}
