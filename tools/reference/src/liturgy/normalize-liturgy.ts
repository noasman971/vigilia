/**
 * Normalisation des valeurs avant la comparaison liturgique (ADR 0008, section 8.5). Les noms, classes
 * et couleurs de Divinum Officium passent par ici ; le côté Vigilia les produit directement dans cette
 * forme. Les textes des propres passent par `normalizeProperText`, des deux côtés.
 *
 * Dans un texte, seuls changent les espaces de fin de ligne, les suites de lignes vides et, dans les
 * oraisons, la forme développée de `$Oremus` (ramenée au jeton) ; jetons `$…` et `&…`, marques `<<…>>`
 * et `⟦manquant …⟧` restent tels quels. Aucune ligne n'est ôtée, sauf des lignes vides.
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

/** Jeton de l'invitation « Orémus » (`Ordo/Prayers.txt`, section `[Oremus]`). */
export const OREMUS_TOKEN = '$Oremus';

/**
 * Forme développée de `$Oremus` en latin : `prayer('Oremus')` (`LanguageTextTools.pm` l. 152) rend la
 * section `[Oremus]` de `missa/Latin/Ordo/Prayers.txt` (l. 199-200). `oratio` de `missa/propers.pl`
 * la met en tête de l'oraison et de la postcommunion (l. 242), et avant la première commémoraison,
 * après « _ » (`$oremusflag`, l. 263). À l'affichage, le jeton se développe de la même façon
 * (`expand`, `horas/webdia.pl` l. 1094-1135).
 */
export const EXPANDED_OREMUS_LINE = 'v. Orémus.';

/**
 * Vrai pour une section d'oraison (Oratio, Secreta, Postcommunio).
 * @param section Nom de la section des propres.
 */
export function isOrationSection(section: string): boolean {
  return (ORATION_SECTIONS as readonly string[]).includes(section);
}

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
 * Texte d'une section des propres dans la forme comparée, pour les deux côtés : `normalizeLiturgyText`,
 * puis, dans une oraison, chaque ligne `v. Orémus.` ramenée au jeton `$Oremus`. Divinum Officium
 * développe l'invitation qu'il ajoute lui-même et garde le jeton venu des données (leçons des
 * Quatre-Temps, `LectionesTemporum`) ; le moteur garde les jetons (ADR 0008, section 6.4). Aucune
 * ligne n'est ôtée : un `$Oremus` présent d'un seul côté reste un écart. « _ » et « V. Orémus. » (texte
 * des données, autre affichage) restent tels quels.
 * @param section Nom de la section des propres.
 * @param text Texte d'avant l'affichage.
 */
export function normalizeProperText(section: string, text: string): string {
  const normalized = normalizeLiturgyText(text);
  if (!isOrationSection(section)) return normalized;
  return normalized
    .split('\n')
    .map((line) => (line === EXPANDED_OREMUS_LINE ? OREMUS_TOKEN : line))
    .join('\n');
}

/**
 * Forme « aux lignes vides près » d'un texte déjà normalisé : sans aucune ligne vide (Divinum
 * Officium avale des lignes vides autour d'un renvoi, `$InclusionRegex`). Aucune autre ligne n'est ôtée.
 * @param normalizedText Texte rendu par `normalizeProperText` (ou `normalizeLiturgyText`).
 */
export function removeBlankLines(normalizedText: string): string {
  const lines = normalizedText.split('\n').filter((line) => line !== '');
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
