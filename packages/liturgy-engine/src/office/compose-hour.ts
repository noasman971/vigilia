/**
 * Heure composée (phase 5, lot L8) : le script de l'heure (`buildHourScript`), ses appels développés à leur place
 * (`splitHourTexts`), et les « Allelúja » du temps ajoutés ou ôtés en dernier (`settleAlleluias`), comme Divinum
 * Officium à l'affichage. Aucun texte n'est écrit ici.
 */
import { listAppliedDecisions, listRecordedSteps } from '../explanation/explanation-step.ts';
import { HOUR_PROVIDERS } from './hour-parts.ts';
import type {
  HourProviders,
  HourScriptBlock,
  HourScriptItem,
  HourScriptText,
  HourSectionTitle,
} from './hour-provider.ts';
import type { HourScriptSection } from './hour-script-section.ts';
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
  items: readonly HourScriptItem[],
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

function composeBlock(
  context: HourContext,
  { title, items }: HourScriptBlock,
  circumstances: PrayerCircumstances,
): HourBlock {
  return { title, items: composeItems(context, items, circumstances) };
}

/** Parties d'une section ; son étiquette va à la première. */
function composeSection(
  context: HourContext,
  { label, parts }: HourScriptSection,
  circumstances: PrayerCircumstances,
): readonly HourPart[] {
  return parts.map(({ key, blocks, omission, isAssembled }, index) => ({
    key,
    title: index === 0 ? label : null,
    blocks: blocks.map((block) => composeBlock(context, block, circumstances)),
    omission,
    isAssembled,
  }));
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
