/**
 * Oraison, mémoires, conclusion commune et litanies telles que l'oracle des heures les donne (`content`,
 * `commemorations`), lues par le moteur (phase 5, lot L11). Clés : `collect`, `commemorationTexts`, `commonConclusion` et
 * `litany`.
 *
 * Tout est lu par la table que lit `composeHour` (`HOUR_PROVIDERS`). Ce que l'assemblage décide avant d'appeler une partie
 * est refait ici : une heure écrite en entier (« Special ») n'appelle rien ; à Prime et à Complies, l'oraison du gabarit
 * ne demande aucun fournisseur, sauf si la [Rule] limite l'oraison. Le jour des litanies vient de l'appelant : il est
 * calculé et prouvé avec l'assemblage (lot L8).
 */
import {
  HOUR_PROVIDERS,
  type HourContext,
  type HourPartKey,
  type HourScriptItem,
  type HourScriptPart,
  type ProvidedSectionTitle,
} from '@vigilia/liturgy-engine';

/** Ce que ce lot rend pour une heure, avant `normalizeHourText` ; `null` : la partie ne se dit pas. */
export type OrationContent = {
  readonly collect: string | null;
  /** Mémoires, dans l'ordre, chacune sans sa conclusion ; `null` : ni oraison, ni mémoire à cette heure. */
  readonly commemorationTexts: readonly string[] | null;
  readonly commonConclusion: string | null;
  readonly litany: string | null;
};

const NOTHING: OrationContent = {
  collect: null,
  commemorationTexts: null,
  commonConclusion: null,
  litany: null,
};

/** Une absence s'écrit dans le texte comparé : elle ne peut pas passer pour une partie qui ne se dit pas. */
function describeItem(item: HourScriptItem): string {
  if (item.kind === 'absence') return `<absence : ${item.file} [${item.section}]>`;
  return item.kind === 'omission' ? `<omission : ${item.part}>` : item.text;
}

/** Paragraphes d'une partie. */
const describeBlocks = ({ blocks }: HourScriptPart): readonly string[] =>
  blocks.map(({ items }) => items.map(describeItem).join('\n'));

/** Parties que rend le fournisseur d'un titre. */
function readParts(
  context: HourContext,
  title: ProvidedSectionTitle,
  hasPreces: boolean,
): ReadonlyMap<HourPartKey, readonly string[]> {
  const { hour } = context.office;
  const provide = HOUR_PROVIDERS[hour]?.[title];
  if (provide === undefined) throw new Error(`Titre sans fournisseur : « ${title} » (${hour}).`);
  const { parts } = provide(context, { title, progress: { hasPreces, hasLitany: false } });
  return new Map(parts.map((part) => [part.key, describeBlocks(part)]));
}

/** Ligne « _ » qui sépare une mémoire de ce qui la précède : l'oracle ne la garde pas. */
const LEADING_SEPARATOR = /^_\n/u;

/** Mémoires, puis la conclusion qui les suit : un paragraphe de plus que de mémoires. */
function splitCommemorations(
  blocks: readonly string[],
  count: number,
): Pick<OrationContent, 'commemorationTexts' | 'commonConclusion'> {
  return {
    commemorationTexts: blocks.slice(0, count).map((block) => block.replace(LEADING_SEPARATOR, '')),
    commonConclusion: blocks[count] ?? null,
  };
}

/** Ce que l'heure a de particulier, et que ses oraisons ne calculent pas. */
export type OrationCircumstances = {
  /** Heure écrite en entier (« Special … »). */
  readonly isSpecial: boolean;
  /** Prières fériales dites juste avant l'oraison. */
  readonly hasPreces: boolean;
  /** Litanies des saints à la fin de Laudes. */
  readonly hasLitany: boolean;
};

/**
 * Oraison, mémoires et litanies d'une heure, dans la forme de l'oracle avant `normalizeHourText`.
 * @param context Contexte de l'heure.
 * @param circumstances Ce que l'heure a de particulier.
 */
export function readOrationContent(
  context: HourContext,
  { isSpecial, hasPreces, hasLitany }: OrationCircumstances,
): OrationContent {
  if (isSpecial) return NOTHING;
  const { office, rules } = context;
  const isFromTemplate = office.hour === 'prime' || office.hour === 'compline';
  if (isFromTemplate && !rules.office.oration.isLimited) return NOTHING;
  const parts = readParts(context, 'Oratio', hasPreces);
  const isMajorHour = office.hour === 'lauds' || office.hour === 'vespers';
  const count = office.kind === 'day' ? office.commemorations.length : 0;
  return {
    ...NOTHING,
    collect: parts.get('oration')?.join('\n') ?? null,
    ...(isMajorHour ? splitCommemorations(parts.get('commemorations') ?? [], count) : {}),
    ...(hasLitany ? { litany: readParts(context, 'Litaniæ', false).get('litany')?.join('\n') ?? null } : {}),
  };
}
