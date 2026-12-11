// Jours de l'octave de Noël (`nooctnat`, horascommon.pl l. 2293-2297), conversion et tri des clés à la
// façon de Perl (`getcc`, missa/propers.pl l. 435-443 ; `oratio`, orationes.pl l. 598, 607), d'après
// Divinum Officium (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence :
// THIRD_PARTY_LICENSES.md. Les identifiants sont écrits pour Vigilia.
/**
 * Commémoraisons dites (lot P11 ; ADR 0008, sections 6.2 et 8.4 ; `docs/calendrier.md`,
 * « Commémoraisons (lot P11) ») : identifiants normalisés, construits comme ceux que la comparaison
 * tire de l'oracle (`tools/reference/src/liturgy/commemoration-key.ts`), et clés de tri de DO.
 *
 * Identifiant : le fichier commémoré (`Sancti/09-01`), sans suffixe de messe (`m2`) ; un dimanche repris
 * à la messe (`Tempora/PentEpi4-0`) s'écrit comme à l'office (`Tempora/Epi4-0`). Texte inclus dans un
 * office : `<fichier>#Commemoratio`, sauf l'octave de Noël (le jour du temporal, comme l'office), les
 * grandes litanies (`litaniae-majores`) et la Propagation de la foi (`pro-fidei-propagatione`). Vigile :
 * `<fichier>#Vigilia`.
 */
import type { FileId } from '@vigilia/content-schema';
import { normalizeFileId } from '../data/domain-fallback.ts';

/** Grandes litanies (texte inclus de `Sancti/04-25` à la messe ; CR n. 80-81). */
export const LITANIAE_MAJORES_ID = 'litaniae-majores';

/** Propagation de la foi (`Tempora/10-DUP` inclus, ou `Commune/Propaganda`). */
export const PROPAGATION_ID = 'pro-fidei-propagatione';

/** Grammaire d'un identifiant (ADR 0008, section 8.4). */
export const COMMEMORATION_ID_PATTERN =
  /^(?:litaniae-majores|pro-fidei-propagatione|[A-Z][A-Za-z]*\/[^\s#/]+(?:#Commemoratio|#Vigilia)?)$/u;

/** Origine d'une commémoraison dans le code de DO. */
export type CommemorationOrigin =
  /** Fichier de la liste (`getcommemoratio` ; messe : `setcc` code 2). */
  | 'commemorated-office'
  /** Texte inclus dans un office (`[Commemoratio…]` ; messe : code 10 ou 22). */
  | 'embedded'
  /** Vigile (`vigilia_commemoratio`). */
  | 'vigil'
  /** Grandes litanies ajoutées par l'option `privileged` de `rogationsGreaterLitanies`. */
  | 'greater-litanies';

/** Une commémoraison dite. */
export type Commemoration = {
  /** Identifiant normalisé. */
  readonly id: string;
  /** Fichier commémoré, ou fichier qui contient le texte inclus. */
  readonly file: FileId;
  readonly origin: CommemorationOrigin;
  /** Clé de tri de DO (`%cc`), en chaîne ; `null` pour une mémoire que DO n'insère pas. */
  readonly key: string | null;
};

/** Textes inclus de la messe qui ont un identifiant propre (fichier normalisé, suffixe ôté). */
const EMBEDDED_ALIASES: Readonly<Record<string, string>> = {
  'Sancti/12-26': 'Tempora/Nat26',
  'Sancti/12-27': 'Tempora/Nat27',
  'Sancti/12-28': 'Tempora/Nat28',
  'Sancti/12-28r': 'Tempora/Nat28',
  'Sancti/04-25': LITANIAE_MAJORES_ID,
  'Tempora/10-DUP': PROPAGATION_ID,
};

/** Fichiers commémorés qui ont un identifiant propre. */
const FILE_ALIASES: Readonly<Record<string, string>> = { 'Commune/Propaganda': PROPAGATION_ID };

/**
 * Fichier commémoré normalisé : suffixe de formulaire de messe ôté (`…m2`, `…rm1`), dimanche repris de
 * la messe écrit comme à l'office.
 * @param file Fichier.
 */
export function normalizeCommemoratedFile(file: FileId): string {
  return file.replace(/m\d$/u, '').replace(/^Tempora\/PentEpi(?=\d)/u, 'Tempora/Epi');
}

/**
 * Identifiant d'un fichier commémoré (sans « dossier/../ » : `Sancti/../Commune/Propaganda` est la
 * Propagation de la foi).
 * @param file Fichier de la liste.
 */
export function identifyCommemoratedOffice(file: FileId): string {
  const normalized = normalizeCommemoratedFile(normalizeFileId(file));
  return FILE_ALIASES[normalized] ?? normalized;
}

/**
 * Identifiant d'un texte inclus dans un office.
 * @param file Fichier qui contient la section `[Commemoratio…]`.
 */
export function identifyEmbeddedCommemoration(file: FileId): string {
  const normalized = normalizeCommemoratedFile(file);
  return EMBEDDED_ALIASES[normalized] ?? `${normalized}#Commemoratio`;
}

/**
 * Identifiant d'une vigile commémorée.
 * @param file Fichier de la vigile.
 */
export function identifyVigil(file: FileId): string {
  return `${normalizeCommemoratedFile(file)}#Vigilia`;
}

/**
 * Nombre écrit comme Perl le convertit en chaîne (`%.15g`) : 0.1 + 0.2 donne « 0.3 », là où `String`
 * donne « 0.30000000000000004 ». Les clés de l'office (10000 − 1000 × rang + indice) sont exactes en
 * JavaScript pour tout rang de 0 à 8 au millième (balayage de la relecture de P11 ; seul rang au
 * millième de la copie : 2.999, `horas/Latin/Sancti/12-15`) : la conversion n'y change rien
 * aujourd'hui ; elle garde l'écriture de Perl si une clé inexacte apparaît.
 * @param value Nombre.
 */
export function formatPerlNumber(value: number): string {
  return String(Number(value.toPrecision(15)));
}

/**
 * Tri de Perl (`sort keys`) : comparaison des chaînes, unité par unité de code (les clés sont en ASCII).
 * @param left Clé.
 * @param right Clé.
 */
export function comparePerlStrings(left: string, right: string): number {
  if (left === right) return 0;
  return left < right ? -1 : 1;
}

/**
 * Vrai du 1er janvier au 24 décembre (`nooctnat`, `hc` l. 2295-2297) : l'omission des octaves et des
 * dimanches inclus joue alors, et, chez DO, la limite de 1960 à la messe (option `do` de
 * `massCommemorationLimitChoice`) ; pas dans l'octave de Noël.
 * @param date Jour.
 */
export function isOutsideChristmasOctave(date: { readonly month: number; readonly day: number }): boolean {
  return date.month < 12 || date.day < 25;
}
