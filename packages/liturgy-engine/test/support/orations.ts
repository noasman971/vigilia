// Oraison et mémoires sans base (phase 5, lot L11) : lues par la table que lit `composeHour`, jamais par leurs fonctions.
// Noms de sections et appels de Divinum Officium ; textes de remplissage.
import { parseRuleLines } from '../../src/data/rule-lines.ts';
import { listRecordedSteps } from '../../src/explanation/explanation-step.ts';
import { HOUR_PROVIDERS } from '../../src/office/hour-parts.ts';
import type { HourScriptPart, ProvidedSectionTitle } from '../../src/office/hour-provider.ts';
import type { HourCommemoration, HourContext, HourPartKey } from '../../src/office/office-types.ts';
import { createTestHourContext, type TestHour } from './hour-context.ts';
import { officeSections } from './office-texts.ts';

/** Mots que l'oraison et les mémoires lisent dans `Translate`. */
const ORATION_WORDS = officeSections('Psalterium/Common/Translate', {
  Oremus: 'Precemur fictum.',
  Commemoratio: 'Memoria ficta',
});

/** Heure de test, avec les mots de l'oraison. */
export const createOrationContext = (given: TestHour = {}): HourContext =>
  createTestHourContext({ ...given, texts: [...ORATION_WORDS, ...(given.texts ?? [])] });

/** Mémoire de Laudes d'un office du jour, à compléter. */
export function createCommemoration(
  file: string,
  { rule = '', ...given }: Partial<Omit<HourCommemoration, 'ruleLines'>> & { readonly rule?: string } = {},
): HourCommemoration {
  const base = { id: file, file, origin: 'day', side: 2, key: '7001' } as const;
  return { ...base, ...given, ruleLines: parseRuleLines(rule) };
}

/** Paragraphes, sans les lignes vides qui finissent chaque morceau : la comparaison avec DO les juge. */
function describeBlocks({ blocks }: HourScriptPart): readonly string[] {
  return blocks.map(({ items }) =>
    items
      .map((item) => {
        if (item.kind === 'script') return item.text.replace(/\n+$/u, '');
        if (item.kind === 'call') return item.token;
        return item.kind === 'absence' ? `<${item.file} [${item.section}]>` : `<${item.reason}>`;
      })
      .join('\n'),
  );
}

/** Section demandée, et si des prières la précèdent. */
type TestSection = { readonly title?: ProvidedSectionTitle; readonly hasPreces?: boolean };

/** Parties que rend le fournisseur d'une section. */
function provideParts(
  context: HourContext,
  { title = 'Oratio', hasPreces = false }: TestSection,
): readonly HourScriptPart[] {
  const provide = HOUR_PROVIDERS[context.office.hour]?.[title];
  if (provide === undefined) throw new Error(`Titre sans fournisseur : « ${title} ».`);
  return provide(context, { title, progress: { hasPreces, hasLitany: false } }).parts;
}

/** Parties d'une section, chacune avec ses paragraphes. */
export const readParts = (
  context: HourContext,
  section: TestSection = {},
): Readonly<Partial<Record<HourPartKey, readonly string[]>>> =>
  Object.fromEntries(provideParts(context, section).map((part) => [part.key, describeBlocks(part)]));

/** Sources de chaque morceau (« Sancti/07-06 [Oratio] »), par partie et par paragraphe ; `null` : une absence. */
export const listSources = (
  context: HourContext,
  section: TestSection = {},
): Readonly<Partial<Record<HourPartKey, readonly (readonly (readonly string[] | null)[])[]>>> =>
  Object.fromEntries(
    provideParts(context, section).map(({ key, blocks }) => [
      key,
      blocks.map(({ items }) =>
        items.map((item) =>
          item.kind === 'script' ? item.sources.map(({ file, section: name }) => `${file} [${name}]`) : null,
        ),
      ),
    ]),
  );

/** Oraison seule, sans ce qui la précède. */
export const readCollect = (given: TestHour): string =>
  (readParts(createOrationContext(given)).oration?.[0] ?? '').replace(
    '&Dominus_vobiscum\nv. Precemur fictum.\n',
    '',
  );

/** Règles `oration.` notées, avec leurs paramètres. */
export const listOrationRules = (context: HourContext) =>
  listRecordedSteps(context.reader.decisions.recorder)
    .filter(({ ruleId }) => ruleId.startsWith('oration.'))
    .map(({ ruleId, parameters }) => [ruleId.replace('oration.', ''), ...Object.values(parameters)]);
