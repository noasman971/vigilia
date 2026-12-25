/**
 * Heure composée (phase 5, lot L8) : le script de l'heure (`buildHourScript`), ses appels développés à leur place
 * (`splitHourTexts`), et les « Allelúja » du temps ajoutés ou ôtés en dernier (`settleAlleluias`), comme Divinum
 * Officium à l'affichage. Aucun texte n'est écrit ici.
 */
import { BLANK_LINE_PATTERN } from '../conditions.ts';
import { listAppliedDecisions, listRecordedSteps } from '../explanation/explanation-step.ts';
import { HOUR_PROVIDERS } from './hour-parts.ts';
import {
  createOmittedPart,
  createPart,
  type HourProviders,
  type HourScriptBlock,
  type HourScriptCall,
  type HourScriptItem,
  type HourScriptText,
  type HourSectionTitle,
} from './hour-provider.ts';
import {
  listSectionPartKeys,
  markAssembled,
  type AssembledScriptPart,
  type HourScriptSection,
} from './hour-script-section.ts';
import { buildHourScript, type HourScript } from './hour-script.ts';
import { buildTemplateSection, INITIAL_PROGRESS } from './hour-sections.ts';
import type { ComposedHour, HourBlock, HourContext, HourItem, HourPart } from './office-types.ts';
import { splitHourTexts, type HourTextToExpand } from './prayers/expand-prayer.ts';
import type { PrayerCircumstances } from './prayers/prayer-calls.ts';
import { settleAlleluias } from './prayers/seasonal-alleluia.ts';
import { expandWholeHourSection } from './whole-hour.ts';

/** Texte à développer ; ses lignes n'ont pas encore d'appel qui les donne. */
const describeText = ({ text, parentheses = 'rubric', sources }: HourScriptText): HourTextToExpand => ({
  text,
  origin: { token: null, parentheses, sources },
});

/** « Allelúja » du temps, sur un morceau rendu. */
function settleItem(context: HourContext, item: HourItem): HourItem {
  if (item.kind !== 'text' && item.kind !== 'psalm') return item;
  return { ...item, text: settleAlleluias(context, item.text) };
}

/** Morceaux d'un paragraphe : les textes qui se suivent sont développés ensemble. */
function composeItems(
  context: HourContext,
  items: readonly Exclude<HourScriptItem, HourScriptCall>[],
  circumstances: PrayerCircumstances,
): readonly HourItem[] {
  const composed: HourItem[] = [];
  let texts: HourTextToExpand[] = [];
  const flush = (): void => {
    const expanded = splitHourTexts(context, texts, circumstances);
    composed.push(...expanded.map((item) => settleItem(context, item)));
    texts = [];
  };
  for (const item of items) {
    if (item.kind === 'script') {
      texts.push(describeText(item));
      continue;
    }
    flush();
    composed.push(item);
  }
  flush();
  return composed;
}

/**
 * Paragraphe rendu ; il est coupé à chaque appel qui a ses propres paragraphes. Sans titre ni morceau (il ne restait que des
 * lignes vides, après une leçon de Matines par exemple), il n'est pas rendu.
 */
function composeBlock(
  context: HourContext,
  { title, items }: HourScriptBlock,
  circumstances: PrayerCircumstances,
): readonly HourBlock[] {
  const at = items.findIndex(({ kind }) => kind === 'call');
  const call = items[at];
  if (call?.kind !== 'call') {
    const texts = items.filter((item) => item.kind !== 'call');
    const composed = composeItems(context, texts, circumstances);
    return title === null && composed.length === 0 ? [] : [{ title, items: composed }];
  }
  const compose = (block: HourScriptBlock): readonly HourBlock[] =>
    composeBlock(context, block, circumstances);
  return [
    ...compose({ title, items: items.slice(0, at) }),
    ...(call.blocks ?? []).flatMap(compose),
    ...compose({ title: null, items: items.slice(at + 1) }),
  ];
}

/** Vrai si un appel du paragraphe attend encore le lot qui le compose. */
const hasPendingCall = ({ items }: HourScriptBlock): boolean =>
  items.some((item) => item.kind === 'call' && (item.blocks === null || item.blocks.some(hasPendingCall)));

/** Vrai si un paragraphe composé ne dit rien : sans titre, et au plus des lignes vides (« _ » seul compris). */
const isMuteBlock = ({ title, items }: HourBlock): boolean =>
  title === null &&
  items.every(
    (item) => item.kind === 'text' && item.text.split('\n').every((line) => BLANK_LINE_PATTERN.test(line)),
  );

/**
 * Partie composée, sans son étiquette. Une partie assemblée qui ne dit rien (texte que ses conditions vident) devient une
 * omission `empty-text` : jamais une partie muette. Un appel que son lot ne compose pas encore la laisse « pas
 * assemblée ».
 */
function composePart(
  context: HourContext,
  { key, blocks: scriptBlocks, omission, isAssembled }: AssembledScriptPart,
  circumstances: PrayerCircumstances,
): Omit<HourPart, 'title'> {
  const blocks = scriptBlocks.flatMap((block) => composeBlock(context, block, circumstances));
  const isComplete = isAssembled && !scriptBlocks.some(hasPendingCall);
  if (!isComplete || omission !== null || !blocks.every(isMuteBlock)) {
    return { key, blocks, omission, isAssembled: isComplete };
  }
  return { key, blocks: [], omission: createOmittedPart(key, 'empty-text').omission, isAssembled };
}

/** Parties d'une section ; son étiquette va à la première, et une section étiquetée en a toujours une. */
function composeSection(
  context: HourContext,
  { title, label, parts }: HourScriptSection,
  circumstances: PrayerCircumstances,
): readonly HourPart[] {
  const key = title === null ? 'special' : listSectionPartKeys(title)[0];
  const isBare = parts.length === 0 && label !== null;
  const said = isBare ? [markAssembled(createPart(key, []))] : parts;
  const composed = said
    .map((part) => composePart(context, part, circumstances))
    // Heure écrite en entier : des lignes vides entre deux appels, sans étiquette, ne sont pas une partie.
    .filter(({ omission }) => title !== null || label !== null || omission?.reason !== 'empty-text');
  return composed.map((part, index) => ({ ...part, title: index === 0 ? label : null }));
}

/** Sections à lire : celles d'une heure écrite en entier ont encore leurs appels « &special(…) ». */
function listReadSections(
  context: HourContext,
  providers: HourProviders,
  { sections, isWholeHour, progress }: HourScript,
): readonly HourScriptSection[] {
  if (!isWholeHour) return sections;
  const buildSection = (title: HourSectionTitle): readonly HourScriptSection[] => {
    const request = { context, providers, template: { title, lines: [] }, sources: [] };
    return buildTemplateSection({ ...request, progress: { ...INITIAL_PROGRESS, ...progress } }).sections;
  };
  return sections.flatMap((section) => expandWholeHourSection(context, section, buildSection));
}

/**
 * Compose une heure : ses parties dans l'ordre où elles se disent, ou la raison pour laquelle elles manquent.
 * @param context Contexte de l'heure (`createHourContext`), neuf : son carnet donne l'explication.
 * @param providers Fournisseurs des parties ; ceux du registre par défaut.
 * @throws Error si le gabarit manque ou a un titre inconnu.
 */
export function composeHour(context: HourContext, providers: HourProviders = HOUR_PROVIDERS): ComposedHour {
  const script = buildHourScript(context, providers);
  const { hasPreces, hasLitany } = script.progress;
  const circumstances = { isPriest: context.isPriest, followsPreces: hasPreces || hasLitany };
  const parts = listReadSections(context, providers, script).flatMap((section) =>
    composeSection(context, section, circumstances),
  );
  const { recorder } = context.reader.decisions;
  const explanation = { steps: listRecordedSteps(recorder), decisions: listAppliedDecisions(recorder) };
  return { office: context.office, parts, explanation };
}
