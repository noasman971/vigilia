// Heure entière du moteur face à l'oracle des heures (lot L8) : ordre, étiquettes, lignes d'avant l'affichage (clé
// `script`), puis ce que Divinum Officium (DO) affiche. L'office vient de l'oracle (`hour-office.ts`).
//
// Les parties que les lots L9 à L14 n'ont pas encore écrites se comparent de deux façons, à ne pas confondre :
// - avec les fournisseurs du registre : elles sont « pas assemblées », et comptées comme telles, jamais comme égales ;
// - avec `createOracleProviders` : leurs lignes sont celles de l'oracle. Cela ne prouve rien de ces lignes, mais tout
//   le reste : ordre, étiquettes, lignes fixes, omissions, développement des appels, « Allelúja ».
// Import par le chemin, le temps de la piste : ces fonctions passent dans l'index du moteur à la fusion.
import { composeHour } from '../../../../packages/liturgy-engine/src/office/compose-hour.ts';
import {
  createOmittedPart,
  createPart,
  HOUR_SECTION_TITLES,
  type HourProviders,
  type HourSectionProvider,
  type ProvidedSectionTitle,
} from '../../../../packages/liturgy-engine/src/office/hour-provider.ts';
import {
  listScriptSections,
  listSectionPartKeys,
} from '../../../../packages/liturgy-engine/src/office/hour-script-section.ts';
import { buildHourScript } from '../../../../packages/liturgy-engine/src/office/hour-script.ts';
import type {
  ComposedHour,
  HourContext,
} from '../../../../packages/liturgy-engine/src/office/office-types.ts';
import { compareHourValues } from '../../src/liturgy/hours-comparison.ts';
import { describeHourId } from '../../src/liturgy/hours-keys.ts';
import type { OracleHour } from '../../src/liturgy/hours-line.ts';
import { formatHourSection } from '../../src/liturgy/hours-script.ts';
import { displayItem, removeLayout } from './psalm-comparison.ts';

/** Lignes que l'assembleur ajoute lui-même après la partie d'un fournisseur. */
const FIXED_ENDING = /\s*^\$(?:rubrica Matutinum|Pretiosa)\s*$/mu;

/**
 * Fournisseurs qui rendent les lignes de l'oracle, titre par titre.
 * @param oracle Heure de l'oracle.
 */
export function createOracleProviders(oracle: OracleHour): HourProviders {
  const provide: HourSectionProvider = (_context, { title }) => {
    const [key] = listSectionPartKeys(title);
    const section = oracle.sections.find(({ label }) => label === title || label.startsWith(`${title} B`));
    // Heure « Special » : seul le martyrologe de Prime, le 2 novembre, vient d'un fournisseur.
    const script = section?.script ?? (title === 'Martyrologium' ? oracle.content.martyrology : null);
    if (script === null) return { parts: [createOmittedPart(key, 'class')] };
    const text = script.replace(FIXED_ENDING, '');
    const progress = title === 'Preces Feriales' ? { hasPreces: true } : {};
    return { parts: [createPart(key, [{ kind: 'script', text, sources: [] }])], progress };
  };
  const titles: readonly ProvidedSectionTitle[] = [...HOUR_SECTION_TITLES, 'Litaniæ'];
  return { [describeHourId(oracle.hour)]: Object.fromEntries(titles.map((title) => [title, provide])) };
}

/** Résultat d'une section : `not-assembled`, ou le statut d'une unité comparée. */
export type SectionStatus = ReturnType<typeof compareHourValues> | 'not-assembled';

/** Script d'une heure face à l'oracle. */
export type HourScriptComparison = {
  readonly labels: { readonly reference: readonly string[]; readonly engine: readonly string[] };
  /** Par section, quand les étiquettes sont les mêmes ; vide sinon. */
  readonly sections: readonly {
    readonly label: string;
    readonly status: SectionStatus;
    readonly reference: string;
    readonly engine: string | null;
  }[];
};

/**
 * Compare le script d'une heure, section par section. L'oracle perd les lignes vides que DO pousse seules (`split` de
 * Perl sur une chaîne vide) : le statut `identicalModuloBlankLines` y est donc attendu.
 * @param oracle Heure de l'oracle.
 * @param context Contexte de l'heure, neuf.
 * @param providers Fournisseurs ; ceux du registre par défaut.
 */
export function compareHourScript(
  oracle: OracleHour,
  context: HourContext,
  providers?: HourProviders,
): HourScriptComparison {
  const sections = listScriptSections(buildHourScript(context, providers).sections);
  const labels = {
    reference: oracle.sections.map(({ label }) => label),
    engine: sections.map(({ label }) => label),
  };
  if (labels.reference.join('|') !== labels.engine.join('|')) return { labels, sections: [] };
  return {
    labels,
    sections: sections.map(({ label, text }, index) => {
      const lines = oracle.sections[index]!.script ?? '';
      const engine = text === null ? null : formatHourSection(label, text);
      const reference = formatHourSection(label, lines);
      if (engine === null) return { label, status: 'not-assembled', reference, engine };
      const isEmpty = lines === '' && text!.trim() === '';
      return {
        label,
        status: isEmpty ? 'bothEmpty' : compareHourValues(reference, engine),
        reference,
        engine,
      };
    }),
  };
}

/** Renseignement de DO au bout d'une étiquette (« {anticipatur} »), que le moteur ne rend pas. */
const LABEL_COMMENT = /<<\{[^{}]*\}>>/gu;

/** Heure composée, telle que DO l'affiche, sans mise en page. Les étiquettes du gabarit se comparent à part. */
function displayHour({ parts }: ComposedHour, hasOwnTitles: boolean): string {
  const lines = parts.flatMap(({ title, blocks }) => [
    ...(hasOwnTitles && title !== null ? [title] : []),
    ...blocks.flatMap((block) => [
      ...(block.title === null ? [] : [block.title]),
      ...block.items.map(displayItem),
    ]),
  ]);
  return removeLayout(lines.join('\n'));
}

/**
 * Texte d'une heure entière, côté DO et côté moteur, sans mise en page (`removeLayout`).
 * @param oracle Heure de l'oracle.
 * @param context Contexte de l'heure, neuf.
 * @param providers Fournisseurs ; ceux du registre par défaut.
 */
export function compareHourText(oracle: OracleHour, context: HourContext, providers?: HourProviders) {
  const displays = oracle.sections.map(({ label, display }) =>
    label === '' ? (display ?? '') : (display ?? '').replace(/^.*\n?/u, ''),
  );
  return {
    reference: removeLayout(displays.join('\n').replace(LABEL_COMMENT, '')),
    engine: displayHour(composeHour(context, providers), oracle.isSpecial),
  };
}
