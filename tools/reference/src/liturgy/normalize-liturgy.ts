/**
 * Normalisation des valeurs de Divinum Officium avant la comparaison liturgique (ADR 0008,
 * section 8.5). Le côté Vigilia produit directement ces formes ; seules les valeurs de l'oracle
 * passent par ici.
 *
 * Rien n'est réécrit dans un texte : les espaces de fin de ligne et les suites de lignes vides sont
 * seules touchées ; jetons `$…` et `&…`, marques `<<…>>` et `⟦manquant …⟧` restent tels quels.
 */
import { createHash } from 'node:crypto';

/** Couleurs liturgiques du moteur (ADR 0008, section 3.5, `ColorResult`). */
export const LITURGICAL_COLORS = ['white', 'red', 'green', 'violet', 'rose', 'black'] as const;

/** Couleur liturgique. */
export type LiturgicalColor = (typeof LITURGICAL_COLORS)[number];

/**
 * Correspondance des couleurs de Divinum Officium (`liturgical_color`, `Main.pm` l. 26-58 : couleur
 * d'affichage tirée du titre) avec les couleurs liturgiques (ADR 0008, section 6.5,
 * `documented-choice`). `black` et `blue` valent blanc ; `grey` vaut noir.
 */
const DIVINUM_OFFICIUM_COLORS: Readonly<Record<string, LiturgicalColor>> = {
  black: 'white',
  blue: 'white',
  grey: 'black',
  deeppink: 'rose',
  purple: 'violet',
  red: 'red',
  green: 'green',
};

/** Classe de 1960 au bout du libellé de `rankname` : « I. classis », « Dies Octavæ I. classis »… */
const CLASS_LABEL_PATTERN = /(?:^|\s)(I|II|III|IV)\. classis$/u;
const CLASS_NUMBERS: Readonly<Record<string, number>> = { I: 1, II: 2, III: 3, IV: 4 };

/** Dossier de langue en tête d'un nom de fichier (l'oracle ne lit que le latin). */
const LANGUAGE_FOLDER_PATTERN = /^Latin\//u;

/** Sections des propres qui portent des oraisons (avec leurs commémoraisons). */
export const ORATION_SECTIONS = ['Oratio', 'Secreta', 'Postcommunio'] as const;

/** Lignes séparatrices d'une oraison : `_` seul (avant une commémoraison) et le jeton `$Oremus`. */
const ORATION_SEPARATOR_LINES: ReadonlySet<string> = new Set(['_', '$Oremus']);

/**
 * Nom de fichier normalisé : « .txt » et dossier de langue ôtés, « Dossier/../ » résolu
 * (`Sancti/../Commune/Propaganda.txt` devient `Commune/Propaganda`).
 * @param raw Nom rendu par Divinum Officium.
 */
export function normalizeFileName(raw: string): string {
  let name = raw.replace(/\.txt$/u, '').replace(LANGUAGE_FOLDER_PATTERN, '');
  let previous = '';
  while (previous !== name) {
    previous = name;
    name = name.replace(/(?:^|\/)[^/.][^/]*\/\.\.\//u, (match) => (match.startsWith('/') ? '/' : ''));
  }
  return name;
}

/**
 * Couleur liturgique d'une couleur de Divinum Officium.
 * @param raw Couleur rendue par `liturgical_color`.
 * @throws Error pour une couleur inconnue (l'oracle a changé : la correspondance est à revoir).
 */
export function mapDivinumOfficiumColor(raw: string): LiturgicalColor {
  const color = DIVINUM_OFFICIUM_COLORS[raw];
  if (color === undefined) throw new Error(`Couleur de Divinum Officium inconnue : « ${raw} ».`);
  return color;
}

/**
 * Numéro de la classe (1 à 4) d'après le libellé de Divinum Officium, gardé tel quel par ailleurs.
 * @param label Libellé (`classLabel` de l'oracle), ou `null`.
 * @returns Le numéro, ou `null` si le libellé n'en porte pas.
 */
export function readClassNumber(label: string | null): number | null {
  const match = label === null ? null : CLASS_LABEL_PATTERN.exec(label);
  return match === null ? null : (CLASS_NUMBERS[match[1]!] ?? null);
}

/**
 * Texte normalisé (ADR 0008, section 8.5) : fins de ligne `\n`, espaces de fin de ligne ôtés, suites
 * de lignes vides réduites à une, aucune ligne vide à la fin, un seul saut de ligne final. Un texte
 * fait de lignes vides seulement devient la chaîne vide.
 * @param text Texte d'avant l'affichage.
 */
export function normalizeLiturgyText(text: string): string {
  const lines = text
    .replace(/\r\n?/gu, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/u, ''));
  const kept = lines.filter((line, index) => line !== '' || (index > 0 && lines[index - 1] !== ''));
  while (kept.length > 0 && kept[kept.length - 1] === '') kept.pop();
  return kept.length === 0 ? '' : `${kept.join('\n')}\n`;
}

/**
 * Forme « aux lignes vides près » d'un texte déjà normalisé : sans aucune ligne vide (Divinum
 * Officium avale des lignes vides autour d'un renvoi, `$InclusionRegex`). Pour une oraison, les
 * lignes séparatrices `_` et `$Oremus` sont ôtées aussi (section 8.5).
 * @param normalizedText Texte rendu par `normalizeLiturgyText`.
 * @param isOration Vrai pour Oratio, Secreta et Postcommunio.
 */
export function removeBlankLines(normalizedText: string, isOration: boolean): string {
  const lines = normalizedText
    .split('\n')
    .filter((line) => line !== '' && !(isOration && ORATION_SEPARATOR_LINES.has(line.trim())));
  return lines.length === 0 ? '' : `${lines.join('\n')}\n`;
}

/**
 * Empreinte d'un texte normalisé, « sha256:<hex> » : forme sous laquelle un texte entre dans un
 * classement ou un rapport sans texte.
 * @param normalizedText Texte déjà normalisé.
 */
export function computeTextFingerprint(normalizedText: string): string {
  return `sha256:${createHash('sha256').update(normalizedText, 'utf8').digest('hex')}`;
}
