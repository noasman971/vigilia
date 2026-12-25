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
        return item.kind === 'absence' ? `<${item.file} [${item.section}]>` : `<${item.reason}>`;
      })
      .join('\n'),
  );
}

/** Parties d'une section, chacune avec ses paragraphes. */
export function readParts(
  context: HourContext,
  { title = 'Oratio', hasPreces = false }: { title?: ProvidedSectionTitle; hasPreces?: boolean } = {},
): Readonly<Partial<Record<HourPartKey, readonly string[]>>> {
  const provide = HOUR_PROVIDERS[context.office.hour]?.[title];
  if (provide === undefined) throw new Error(`Titre sans fournisseur : « ${title} ».`);
  const { parts } = provide(context, { title, progress: { hasPreces, hasLitany: false } });
  return Object.fromEntries(parts.map((part) => [part.key, describeBlocks(part)]));
}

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
