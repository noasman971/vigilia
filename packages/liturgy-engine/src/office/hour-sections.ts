// Sections d'une heure, d'après specials.pl (`specials` l. 45-409) de Divinum Officium (licence MIT, Copyright (c) 2026
// Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Une section du gabarit, du titre au titre suivant (phase 5, lot L8 ; `docs/office.md`, 2.1, 6.4 et 11.3). Trois
 * sortes : omise ou remplacée ; faite des seules lignes fixes, ou d'une section de l'office que l'assembleur lit
 * lui-même (prélude, conclusion propre) ; demandée au fournisseur de son lot (`hour-parts.ts`).
 *
 * « Ave only » n'a pas d'effet en 1960 : il ôte *Pater* et *Credo* du début de l'heure (`sp` l. 130-150), et aucun gabarit
 * n'en a plus là. Les branches d'autres versions (Dominicains, Cisterciens, avant 1955) ne sont pas portées.
 */
import { noteRuleOnce } from '../explanation/note-rule-once.ts';
import {
  createOmittedPart,
  createPart,
  createScriptItem,
  type HourProgress,
  type HourProviders,
  type ProvidedSectionTitle,
} from './hour-provider.ts';
import {
  checkProvidedParts,
  createFixedBlock,
  createTitledSection,
  listSectionPartKeys,
  markAssembled,
  readLabel,
  type AssembledScriptPart,
  type HourScriptSection,
} from './hour-script-section.ts';
import type { TemplateSection } from './hour-template.ts';
import { isLitanySaid } from './litany-days.ts';
import { omitsSection } from './office-rule.ts';
import type { ChapterReplacement, HourContext, HourPartKey, HourTextSource } from './office-types.ts';
import { DIVINUM_OFFICIUM_HOURS } from './texts/office-day.ts';
import { readFileText, readOfficeText } from './texts/office-texts.ts';

/** Ce que les sections déjà faites changent aux suivantes. */
export type AssemblyProgress = HourProgress & {
  /** Conclusion propre dite (`$specialflag`) : plus d'antienne de la Vierge. */
  readonly hasOwnConclusion: boolean;
};

/** Au début d'une heure. */
export const INITIAL_PROGRESS: AssemblyProgress = {
  hasPreces: false,
  hasLitany: false,
  hasOwnConclusion: false,
};

/** De quoi faire une section. */
export type SectionRequest = {
  readonly context: HourContext;
  readonly providers: HourProviders;
  readonly template: TemplateSection;
  /** Sources des lignes fixes : le gabarit. */
  readonly sources: readonly HourTextSource[];
  readonly progress: AssemblyProgress;
};

/** Sections faites, et ce qu'elles changent à la suite. */
export type SectionResult = {
  readonly sections: readonly HourScriptSection[];
  readonly progress?: Partial<AssemblyProgress>;
};

type SectionBuilder = (request: SectionRequest) => SectionResult;

/** Rubriques communes à Complies (`[Lectio Completorium]`). */
const COMPLINE_LESSON_FILE = 'Psalterium/Special/Minor Special';

/**
 * Numéros du Code qui disent l'omission de chaque partie (à vérifier). Absente : aucun numéro ne la nomme. Le n. 173 ne
 * vaut que pour le triduum, la vigile de Noël et les défunts ; le n. 205 dit seul où le verset se dit au triduum, dans
 * l'octave de Pâques et aux défunts.
 */
const OMISSION_NUMBERS: Readonly<Partial<Record<HourPartKey, string>>> = {
  opening: '180',
  invitatory: '182',
  hymn: '185',
  chapter: '240',
  'short-responsory': '243',
  versicle: '205',
  preces: '260',
  martyrology: '173',
  'chapter-office': '173',
  'short-lesson': '173',
  conclusion: '180',
  'marian-antiphon': '181',
};

/** Parties omises d'une section, chacune avec son numéro du Code. */
function omitParts(keys: readonly HourPartKey[], reason: 'rule' | 'replaced'): AssembledScriptPart[] {
  return keys.map((key) => {
    const number = OMISSION_NUMBERS[key];
    return markAssembled(createOmittedPart(key, reason, number === undefined ? [] : [number]));
  });
}

/** Parties dites, puis les lignes fixes : dans le dernier paragraphe dit, ou à part s'il n'y en a pas. */
function appendLines(
  { sources, template }: Pick<SectionRequest, 'sources' | 'template'>,
  parts: readonly AssembledScriptPart[],
  key: HourPartKey,
): readonly AssembledScriptPart[] {
  const block = createFixedBlock(template.lines, sources);
  if (block === null) return parts;
  const last = parts.at(-1);
  if (last === undefined || !last.isAssembled || last.omission !== null) {
    return [...parts, markAssembled({ key, blocks: [block], omission: null })];
  }
  return [...parts.slice(0, -1), { ...last, blocks: [...last.blocks, block] }];
}

/** Parties que rend le fournisseur du titre ; sans fournisseur, une partie « pas assemblée » pour chacune. */
function provideParts(
  { context, providers, progress }: SectionRequest,
  title: ProvidedSectionTitle,
): { readonly parts: readonly AssembledScriptPart[]; readonly progress: Partial<HourProgress> } {
  const provider = providers[context.office.hour]?.[title];
  if (provider !== undefined) {
    const content = provider(context, { title, progress });
    checkProvidedParts(content.parts, `« ${title} » (${context.office.hour})`);
    return { parts: content.parts.map(markAssembled), progress: content.progress ?? {} };
  }
  const missing = { blocks: [], omission: null, isAssembled: false } as const;
  return { parts: listSectionPartKeys(title).map((key) => ({ key, ...missing })), progress: {} };
}

/** Section d'un fournisseur, puis les lignes fixes. */
const buildProvidedSection: SectionBuilder = (request) => {
  const { title } = request.template;
  const { parts, progress } = provideParts(request, title);
  const all = appendLines(request, parts, listSectionPartKeys(title)[0]);
  return { sections: [createTitledSection(request.context.texts, title, all)], progress };
};

/** Section faite des seules lignes fixes. */
const buildFixedSection: SectionBuilder = (request) => {
  const { title } = request.template;
  const parts = appendLines(request, [], listSectionPartKeys(title)[0]);
  return { sections: [createTitledSection(request.context.texts, title, parts)] };
};

/** `[Prelude <Heure>]` de l'office, sans étiquette ; rien s'il n'en a pas (l. 124-129). */
const buildPrelude: SectionBuilder = ({ context: { texts, office, reader } }) => {
  const section = `Prelude ${DIVINUM_OFFICIUM_HOURS[office.hour]}`;
  const found = readOfficeText(texts, texts.winner, section);
  if (found === null) return { sections: [] };
  noteRuleOnce(reader.decisions.recorder, 'specialday.prelude');
  const part = markAssembled(createPart('prelude', [createScriptItem(found, office.file, section)]));
  return { sections: [{ title: 'Prelude', label: null, parts: [part] }] };
};

/** Leçon brève de Complies (l. 201-205) ; les lignes fixes qui la suivent ouvrent l'office lui-même. */
const buildShortLesson: SectionBuilder = (request) => {
  const { context } = request;
  if (context.office.hour !== 'compline') return buildProvidedSection(request);
  const section = 'Lectio Completorium';
  const found = readFileText(context.texts, COMPLINE_LESSON_FILE, section);
  const lesson = createPart('short-lesson', [createScriptItem(found, COMPLINE_LESSON_FILE, section)]);
  const opening = appendLines(request, [], 'opening');
  const parts = [markAssembled(lesson), ...opening];
  return { sections: [createTitledSection(context.texts, 'Lectio brevis', parts)] };
};

/**
 * Oraison (l. 254-280). À Prime et à Complies, celle du gabarit (CR n. 248), sauf si la règle la limite (« Limit …
 * Oratio », triduum) : alors celle de l'office, et aucune ligne fixe.
 */
const buildOration: SectionBuilder = (request) => {
  const { context, template } = request;
  const { hour } = context.office;
  if (hour !== 'prime' && hour !== 'compline') return buildProvidedSection(request);
  if (!context.rules.office.oration.isLimited) return buildFixedSection(request);
  noteRuleOnce(context.reader.decisions.recorder, 'hour.own-oration');
  return buildProvidedSection({ ...request, template: { ...template, lines: [] } });
};

/** Martyrologe, puis « Pretiósa », sauf aux défunts (l. 298-304). */
const buildMartyrology: SectionBuilder = (request) => {
  const { context, template } = request;
  if (context.rules.office.omitsPretiosa) return buildProvidedSection(request);
  const lines = ['', '$Pretiosa', ...template.lines];
  return buildProvidedSection({ ...request, template: { ...template, lines } });
};

/** Laudes des litanies (l. 356-377) : conclusion courte, puis les litanies, sous leur propre étiquette. */
function buildLitanyConclusion(request: SectionRequest): SectionResult {
  const { texts } = request.context;
  const lines = ['$Domine exaudi', '&Benedicamus_Domino', ''];
  const opening = appendLines({ sources: [], template: { title: 'Conclusio', lines } }, [], 'conclusion');
  const litany = provideParts(request, 'Litaniæ');
  return {
    sections: [
      createTitledSection(texts, 'Conclusio', opening),
      { title: 'Litaniæ', label: 'Litaniæ', parts: litany.parts },
    ],
    progress: { ...litany.progress, hasLitany: true },
  };
}

/** Fin de l'heure : litanies, `[Conclusio]` de l'office (« Special Conclusio », l. 379-385), ou lignes du gabarit. */
const buildConclusion: SectionBuilder = (request) => {
  const { context } = request;
  const { texts, office, rules, reader } = context;
  if (isLitanySaid(context)) return buildLitanyConclusion(request);
  if (!rules.office.hasSpecialConclusion) return buildFixedSection(request);
  noteRuleOnce(reader.decisions.recorder, 'hour.own-conclusion');
  const found = readOfficeText(texts, texts.winner, 'Conclusio');
  const part = createPart('conclusion', [createScriptItem(found, office.file, 'Conclusio')]);
  return {
    sections: [createTitledSection(texts, 'Conclusio', [markAssembled(part)])],
    progress: { hasOwnConclusion: true },
  };
};

/** Antienne de la Vierge (l. 316-343) : sautée, sans étiquette, après une conclusion propre ou les litanies. */
const buildMarianAntiphon: SectionBuilder = (request) => {
  const { context, progress } = request;
  if (progress.hasLitany || progress.hasOwnConclusion) {
    const parts = omitParts(['marian-antiphon'], 'rule');
    return { sections: [{ title: 'Antiphona finalis', label: null, parts }] };
  }
  const { sections, ...rest } = buildProvidedSection(request);
  const label = readLabel(context.texts, 'Antiphona finalis BMV');
  return { ...rest, sections: sections.map((section) => ({ ...section, label })) };
};

/** Sections que l'assembleur fait lui-même, ou en partie ; les autres viennent d'un fournisseur. */
const BUILDERS: Readonly<Partial<Record<ProvidedSectionTitle, SectionBuilder>>> = {
  Prelude: buildPrelude,
  Incipit: buildFixedSection,
  Oratio: buildOration,
  Martyrologium: buildMartyrology,
  'De Officio Capituli': buildFixedSection,
  'Lectio brevis': buildShortLesson,
  Conclusio: buildConclusion,
  'Antiphona finalis': buildMarianAntiphon,
};

/** Vrai si un verset tient lieu du capitule à cette heure (l. 62-73). */
function isChapterReplaced(replacement: ChapterReplacement, hour: HourContext['office']['hour']): boolean {
  if (replacement === 'never' || replacement === 'all-hours') return replacement === 'all-hours';
  return hour === 'lauds' || (replacement === 'lauds-and-vespers' && hour === 'vespers');
}

/**
 * À la place du capitule et de ce qui le suit (l. 58-82) : `[Versum 2]` de l'office, sinon du commun. DO l'appelle
 * « Versus » ; à Pâques et dans son octave, c'est une antienne (« Ant. »). À Complies, rien, pas même une étiquette : DO dit
 * cette antienne après le cantique.
 */
const replaceChapter: SectionBuilder = ({ context, template: { title } }) => {
  const { texts, office, reader } = context;
  const { recorder } = reader.decisions;
  const keys = listSectionPartKeys(title);
  if (office.hour === 'compline') {
    noteRuleOnce(recorder, 'hour.compline-without-chapter');
    return { sections: [{ title, label: null, parts: omitParts(keys, 'rule') }] };
  }
  const found =
    readOfficeText(texts, texts.winner, 'Versum 2') ?? readOfficeText(texts, texts.commune, 'Versum 2');
  const said = found?.text.startsWith('Ant.') === true ? 'une antienne' : 'un verset';
  noteRuleOnce(recorder, 'hour.versicle-instead-of-chapter', { said });
  const versicle = createPart('versicle', [createScriptItem(found, office.file, 'Versum 2')]);
  const omitted = omitParts(
    keys.filter((key) => key !== 'versicle'),
    'replaced',
  );
  const label = readLabel(texts, 'Versus in loco');
  return { sections: [{ title, label, parts: [markAssembled(versicle), ...omitted] }] };
};

/** Section que la règle omet : son étiquette reste, ses lignes fixes aussi sont ôtées (l. 84-122). */
const omitWholeSection: SectionBuilder = ({ context, template: { title } }) => {
  noteRuleOnce(context.reader.decisions.recorder, 'hour.section-omitted', { title });
  const parts = omitParts(listSectionPartKeys(title), 'rule');
  return { sections: [createTitledSection(context.texts, title, parts)] };
};

/**
 * Fait une section du gabarit. L'ordre des questions est celui de DO : verset à la place du capitule, omission, section.
 * @param request Contexte, fournisseurs, section du gabarit, ce qui précède.
 */
export function buildTemplateSection(request: SectionRequest): SectionResult {
  const { title } = request.template;
  const { office, rules } = request.context;
  const isChapter = title.startsWith('Capitulum');
  if (isChapter && isChapterReplaced(rules.office.chapterReplacement, office.hour))
    return replaceChapter(request);
  if (omitsSection(rules.office, title.split(' ')[0]!, office.hour)) return omitWholeSection(request);
  return (BUILDERS[title] ?? buildProvidedSection)(request);
}
