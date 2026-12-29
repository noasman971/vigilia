/**
 * Section d'un script d'heure (phase 5, lot L8) : l'étiquette que Divinum Officium (DO) imprime, et ses parties, avant
 * que les appels soient développés. `listScriptSections` en donne le texte, comme DO le tient : la clé `script`.
 */
import { describeMissingTarget } from '../text/kept-references.ts';
import type {
  HourScriptBlock,
  HourScriptItem,
  HourScriptPart,
  HourSectionTitle,
  ProvidedSectionTitle,
} from './hour-provider.ts';
import { readTitleLine } from './hour-template.ts';
import type { HourPartKey, HourTextSource } from './office-types.ts';
import { readFileText, type TextAccess } from './texts/office-texts.ts';

/** Partie d'une section. Faux : aucun fournisseur ne la compose encore (`HourPart.isAssembled`). */
export type AssembledScriptPart = HourScriptPart & { readonly isAssembled: boolean };

/** Section d'un script. */
export type HourScriptSection = {
  /** Titre du gabarit, « Litaniæ », ou `null` : heure que l'office écrit en entier. */
  readonly title: ProvidedSectionTitle | null;
  /** Étiquette, telle que la base l'écrit, sans « # ». `null` : aucune (prélude, partie que DO saute sans la nommer). */
  readonly label: string | null;
  /** Vide : rien à dire sous cette étiquette ; `composeHour` en fait une partie omise, qui garde l'étiquette. */
  readonly parts: readonly AssembledScriptPart[];
};

/** Texte d'une section, comme DO le tient avant l'affichage. */
export type ScriptSectionText = {
  /** Étiquette, ou chaîne vide avant la première. */
  readonly label: string;
  /** Lignes jointes ; `null` : une partie n'est pas encore assemblée. */
  readonly text: string | null;
};

/** Étiquettes de l'office : « #Incipit », « Versus in loco »… */
const LABELS_FILE = 'Psalterium/Common/Translate';

/** Parties que chaque section peut avoir, la principale d'abord. */
const SECTION_PARTS: Readonly<
  Record<ProvidedSectionTitle, readonly [HourPartKey, ...(readonly HourPartKey[])]>
> = {
  Prelude: ['prelude'],
  Incipit: ['opening'],
  Invitatorium: ['invitatory'],
  Hymnus: ['hymn'],
  Psalmi: ['psalmody'],
  'Psalmi cum lectionibus': ['nocturns'],
  'Capitulum Hymnus Versus': ['chapter', 'hymn', 'versicle'],
  'Capitulum Responsorium Versus': ['chapter', 'short-responsory', 'versicle'],
  'Canticum: Benedictus': ['gospel-canticle'],
  'Canticum: Magnificat': ['gospel-canticle'],
  'Canticum: Nunc dimittis': ['gospel-canticle'],
  'Preces Feriales': ['preces'],
  Oratio: ['oration'],
  Martyrologium: ['martyrology'],
  'De Officio Capituli': ['chapter-office'],
  'Lectio brevis': ['short-lesson'],
  Conclusio: ['conclusion'],
  'Antiphona finalis': ['marian-antiphon'],
  Litaniæ: ['litany'],
};

/**
 * Parties qu'une section peut avoir, la principale d'abord.
 * @param title Titre.
 */
export function listSectionPartKeys(
  title: ProvidedSectionTitle,
): readonly [HourPartKey, ...(readonly HourPartKey[])] {
  return SECTION_PARTS[title];
}

/**
 * Étiquette telle que la base l'écrit (`translate`), ou le nom demandé si elle n'en dit rien, comme DO.
 * @param access Lecteur de l'heure.
 * @param name Nom de la section de `Translate` (« #Hymnus », « Versus in loco »).
 */
export function readLabel(access: TextAccess, name: string): string {
  const found = readFileText(access, LABELS_FILE, name)?.text.trimEnd() ?? '';
  return (found === '' ? name : found).replace(/^#/, '');
}

/**
 * Section d'un titre du gabarit, avec son étiquette ordinaire.
 * @param access Lecteur de l'heure.
 * @param title Titre du gabarit.
 * @param parts Parties.
 */
export function createTitledSection(
  access: TextAccess,
  title: HourSectionTitle,
  parts: readonly AssembledScriptPart[],
): HourScriptSection {
  return { title, label: readLabel(access, `#${title}`), parts };
}

/**
 * Partie que l'assembleur connaît tout entière.
 * @param part Partie du script.
 */
export function markAssembled(part: HourScriptPart): AssembledScriptPart {
  return { ...part, isAssembled: true };
}

/**
 * Lignes fixes, à la suite les unes des autres.
 * @param lines Lignes ; celles qui sont vides comptent, comme chez DO.
 * @param sources D'où elles viennent.
 * @returns Le paragraphe, ou `null` si aucune ligne ne dit rien.
 */
export function createFixedBlock(
  lines: readonly string[],
  sources: readonly HourTextSource[],
): HourScriptBlock | null {
  if (lines.every((line) => line.trim() === '')) return null;
  return { title: null, items: [{ kind: 'script', text: lines.join('\n'), sources }] };
}

/** Lignes d'un morceau : une absence se voit, comme dans la base ; une omission n'a pas de ligne ; un appel reste. */
function listItemTexts(item: HourScriptItem): readonly string[] {
  if (item.kind === 'script') return [item.text];
  if (item.kind === 'call') return [item.token];
  return item.kind === 'absence' ? [describeMissingTarget(item)] : [];
}

/**
 * Texte d'une partie, avant l'affichage : ce que rend la fonction de DO qui la donne.
 * @param part Partie du script.
 */
export function formatScriptPart(part: Pick<HourScriptPart, 'blocks'>): string {
  return part.blocks
    .flatMap(({ title, items }) => [
      ...(title === null ? [] : [`!${title}`]),
      ...items.flatMap(listItemTexts),
    ])
    .join('\n');
}

/**
 * Contrôle ce qu'un fournisseur rend (`hour-provider.ts`, règles 2 et 3) : une section sans aucune partie serait un trou
 * que rien ne montre, et une ligne de titre se lirait dans le texte, sous l'étiquette que l'assembleur écrit déjà.
 * @param parts Parties rendues.
 * @param where Titre et heure, pour l'erreur.
 * @throws Error si une des deux règles n'est pas suivie.
 */
export function checkProvidedParts(parts: readonly HourScriptPart[], where: string): void {
  if (parts.length === 0) {
    throw new Error(`Aucune partie rendue pour ${where} : rendre une omission (createOmittedPart).`);
  }
  const lines = parts.flatMap((part) => formatScriptPart(part).split('\n'));
  const title = lines.find((line) => readTitleLine(line) !== null);
  if (title !== undefined) {
    throw new Error(`Ligne de titre « ${title} » rendue pour ${where} : l’assembleur écrit l’étiquette.`);
  }
}

/** Vrai si chaque partie de la section est assemblée. */
const isSectionAssembled = ({ parts }: HourScriptSection): boolean =>
  parts.every(({ isAssembled }) => isAssembled);

/**
 * Texte de chaque section, dans l'ordre. Une section sans étiquette ni texte n'existe pas pour DO : elle n'y est pas.
 * @param sections Sections du script.
 */
export function listScriptSections(sections: readonly HourScriptSection[]): readonly ScriptSectionText[] {
  return sections.flatMap((section) => {
    const text = isSectionAssembled(section)
      ? section.parts
          .filter(({ blocks }) => blocks.length > 0)
          .map(formatScriptPart)
          .join('\n')
      : null;
    if (section.label === null && text === '') return [];
    return [{ label: section.label ?? '', text }];
  });
}
