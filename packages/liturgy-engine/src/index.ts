/**
 * Moteur liturgique de Vigilia.
 *
 * Portés depuis Divinum Officium : les conditions de rubriques, la lecture des renvois avec leurs
 * substitutions (phase 2, lot P03) et les dates (lot P07, `Date.pm` ; Pâques est écrite pour Vigilia).
 * Échappement « ~ » des lignes déjà traitées (lot P04). Registre des décisions de rubriques, politiques,
 * point de décision et explication (lot P08). Calendrier : candidats (lot P09), occurrence, préséance et
 * classe (lot P10). Commémoraisons (lot P11). Plan de la messe (lot P12). Couleur (lot P14). Textes : lot
 * P13. Temps liturgique (phase 4). Office divin (phase 5) : types (lot L1), [Rule] (L3), textes (L4),
 * psaumes et prières (L5), office et mémoires de chaque heure (L6, L7), assemblage d'une heure (L8), petites
 * heures et Complies (L9), Laudes et Vêpres (L10), oraison et mémoires dites (L11), Prime (L14). Sept heures se
 * composent en entier ; Matines, pas encore.
 */
export {
  BLANK_LINE_PATTERN,
  CONDITIONAL_PATTERN,
  DEFAULT_RUBRICS_VERSION,
  evaluateCondition,
  processConditionalLines,
} from './conditions.ts';
export type { ConditionContext, ConditionTruth } from './conditions.ts';
export {
  FIRST_SUPPORTED_YEAR,
  LAST_SUPPORTED_YEAR,
  assertSupportedCivilDate,
  assertSupportedYear,
  computeDayOfWeek,
  computeDayOfYear,
  convertDayOfYearToDate,
  countDaysInMonth,
  countDaysInYear,
  createCivilDate,
  formatCivilDate,
  isLeapYear,
  isSupportedCivilDate,
  parseCivilDate,
} from './dates/civil-date.ts';
export type { CivilDate, DayOfWeek } from './dates/civil-date.ts';
export { computeDominicalLetters, computeEasterDate, computeFirstAdventSunday } from './dates/computus.ts';
export type { DominicalLetter, DominicalLetters } from './dates/computus.ts';
export {
  computeLiturgicalWeek,
  computeTemporalKey,
  computeWeekNameAfterOccurrence,
  describeWeekDay,
} from './dates/liturgical-week.ts';
export type { LiturgicalWeek } from './dates/liturgical-week.ts';
export { computeLiturgicalSeason, describeLiturgicalSeason } from './dates/liturgical-season.ts';
export type { LiturgicalPeriodId, LiturgicalSeason, LiturgicalSeasonId } from './dates/liturgical-season.ts';
export { computeMonthWeek } from './dates/month-week.ts';
export type { MonthWeekReading } from './dates/month-week.ts';
export { LEAP_DAY_SANCTORAL_KEY, computeSanctoralKey } from './dates/sanctoral-day.ts';
export { escapeFixedLine, escapeFixedText, isAlteredByConditions, LINE_ESCAPE } from './text/escapes.ts';
export {
  applyInclusionSubstitutions,
  INCLUSION_PATTERN,
  parseInclusion,
  selectLines,
  substituteLikePerl,
  translatePerlPattern,
} from './text/perl-substitution.ts';
export type { Inclusion, InclusionSubstitutionResult } from './text/perl-substitution.ts';
export {
  DEFAULT_ENGINE_SETTINGS,
  isRubricPolicyId,
  listEngineSettingsProblems,
  parseEngineSettings,
  RUBRIC_POLICY_IDS,
} from './settings.ts';
export type { EngineSettings, EngineSettingsInput, RubricPolicyId } from './settings.ts';
export {
  findRubricDecision,
  getRubricDecision,
  isRubricDecisionId,
  listRubricDecisionOptions,
  RUBRIC_DECISION_IDS,
  RUBRIC_DECISIONS,
} from './rubric-decisions/decision-register.ts';
export type {
  RegisteredRubricDecision,
  RubricDecisionId,
  RubricDecisionOptionId,
} from './rubric-decisions/decision-register.ts';
export type {
  AppliedDecision,
  DaySet,
  DecisionExample,
  RubricDecision,
  RubricDecisionGroup,
  RubricDecisionKind,
  RubricDecisionOption,
  RubricDecisionPhase,
  RubricDecisionStatus,
} from './rubric-decisions/decision-types.ts';
export {
  DECISION_POINTS_OF_THE_HOURS,
  DECISION_POINTS_OUTSIDE_PHASE_2,
  DECISION_POINTS_PENDING,
  hasDecisionPoint,
  isDecisionOfTheHours,
} from './rubric-decisions/decision-points-pending.ts';
export {
  describeCurrentOption,
  selectDecisionOption,
  selectPolicyOption,
} from './rubric-decisions/policies.ts';
export type { SelectedDecisionOption } from './rubric-decisions/policies.ts';
export { applyDecision } from './rubric-decisions/apply-decision.ts';
export type { DecisionContext, DecisionOutcomes } from './rubric-decisions/apply-decision.ts';
export { formatDoSourceCitation, formatRubricCitation, RUBRIC_SOURCES } from './explanation/citations.ts';
export type { DoSourceCitation, RubricCitation, RubricSource } from './explanation/citations.ts';
// Carnet opaque. `recordAppliedDecision`, `describeStepDecisionProblem` et `countRecordedEntries`
// restent internes : une trace de décision ne vient que d'`applyDecision`.
export {
  createExplanationRecorder,
  findLastAppliedDecision,
  listAppliedDecisions,
  listRecordedSteps,
  recordStep,
} from './explanation/explanation-step.ts';
export type {
  ExplanationParameters,
  ExplanationRecorder,
  ExplanationStep,
} from './explanation/explanation-step.ts';
export { getRuleCatalogueEntry, isRuleId, RULE_CATALOGUE, RULE_IDS } from './explanation/rule-catalogue.ts';
export type { RuleCatalogueEntry, RuleId } from './explanation/rule-catalogue.ts';
// Calendrier (lot P09) : en-têtes, transferts, temporal, sanctoral, effets d'officestring.
export {
  createHeaderConditionContext,
  findFileHeaders,
  findHeaderReadingDomain,
  makeCalendarHeadersKey,
  readHeaderSection,
  readRankLine,
  selectVariant,
} from './data/office-header.ts';
export { appendToRankTitle, parseRankLine, readPerlNumber, replaceRankNumber } from './data/rank-line.ts';
export type { RankLine } from './data/rank-line.ts';
export { matchesRule, parseRuleLines } from './data/rule-lines.ts';
export type { RuleLines } from './data/rule-lines.ts';
export { findLatinFileDomain, isLatinFile, normalizeFileId } from './data/domain-fallback.ts';
export { REMOVAL_TRANSFER_VALUES, SPECIAL_FILES } from './calendar/special-files.ts';
export type { SpecialFile } from './calendar/special-files.ts';
export {
  computeTransferTable,
  describeTransferYear,
  describeTransferYearFromEaster,
  DIVINUM_OFFICIUM_TRANSFER_CHOICES,
} from './calendar/transfer-rules.ts';
export type {
  TransferChoices,
  TransferConfirmationId,
  TransferDecisionId,
  TransferEntry,
  TransferTable,
  TransferYear,
} from './calendar/transfer-rules.ts';
export {
  computeDayTransfer,
  findDayTransferDestination,
  findTransferDestination,
  isMissionSunday,
  listTransferFiles,
} from './calendar/day-transfers.ts';
export type {
  DayTransfer,
  DestinationTables,
  MissionSundayCollect,
  MissionSundayOutcome,
  TransferDestination,
} from './calendar/day-transfers.ts';
export { findTemporalSubstitution } from './calendar/temporal-substitutions.ts';
export {
  computeOfficeMonthWeek,
  describeMonthWeekTitle,
  readOfficeHeaders,
  readOfficeString,
} from './calendar/office-string.ts';
export type { OfficeHeaders, OfficeMoment, OfficeStringInput } from './calendar/office-string.ts';
export { computeTemporalCandidate } from './calendar/temporal.ts';
export type { TemporalCandidate } from './calendar/temporal.ts';
export { computeSanctoralCandidate } from './calendar/sanctoral.ts';
export type { SanctoralCandidate } from './calendar/sanctoral.ts';
export { computeCalendarCandidates } from './calendar/calendar-candidates.ts';
export type { CalendarCandidates } from './calendar/calendar-candidates.ts';
// Occurrence, préséance et classe (lot P10).
export { computeOccurrence } from './precedence/occurrence.ts';
export type { OccurrenceResult } from './precedence/occurrence.ts';
export {
  createOccurrenceSide,
  EMPTY_SIDE,
  readSideLine,
  readSideTitle,
} from './precedence/occurrence-state.ts';
export type { OccurrenceInput, OccurrenceSide, OccurrenceState } from './precedence/occurrence-state.ts';
export type { OccurrenceWinner, WinnerOrigin } from './precedence/winner.ts';
export { describeSaturdayCommune, SATURDAY_OFFICE_TITLE } from './precedence/saturday-of-our-lady.ts';
export { computePrecedence, readCommuneReference } from './precedence/precedence.ts';
export type {
  CommemorationRemovalRule,
  CommuneReference,
  PrecedenceResult,
} from './precedence/precedence.ts';
export { computeLiturgicalClass } from './precedence/liturgical-class.ts';
export type { ClassBranch, LiturgicalClass, LiturgicalClassNumber } from './precedence/liturgical-class.ts';
export {
  classifyOccurrenceSide,
  classifySanctoralPrecedence,
  classifyTemporalPrecedence,
  getPrecedenceTableEntry,
  PRECEDENCE_TABLE,
} from './precedence/precedence-table.ts';
export type {
  PrecedenceSlot,
  PrecedenceTableEntry,
  SanctoralPrecedenceInput,
} from './precedence/precedence-table.ts';
export { LATENT_INVERSIONS } from './precedence/latent-inversions.ts';
export type { LatentInversion, LatentInversionStatus } from './precedence/latent-inversions.ts';
export { computeDayInDomain, computeLiturgicalDay } from './compute-day.ts';
// Commémoraisons (lot P11).
export {
  COMMEMORATION_ID_PATTERN,
  identifyCommemoratedOffice,
  identifyEmbeddedCommemoration,
  identifyVigil,
  LITANIAE_MAJORES_ID,
  PROPAGATION_ID,
} from './commemorations/commemoration.ts';
export type { Commemoration, CommemorationOrigin } from './commemorations/commemoration.ts';
export { computeLaudesCommemorations } from './commemorations/laudes-commemorations.ts';
export { computeMassCommemorations } from './commemorations/mass-commemorations.ts';
export { findGreaterLitaniesDate } from './commemorations/greater-litanies.ts';
export { computeCommemorationLimit } from './precedence/commemoration-limit.ts';
export type { CommemorationLimit } from './precedence/commemoration-limit.ts';
export { createOccurrenceInput } from './precedence/occurrence-state.ts';
export type { DayInDomain, LiturgicalDay } from './compute-day.ts';
// Plan de la messe (lot P12).
export { planMass } from './mass/mass-plan.ts';
export type { MassExplanation, MassPlan, PlannedMass } from './mass/mass-plan.ts';
export {
  findMassFormularyFile,
  isFullTextMass,
  listMassChoices,
  readMassFormulary,
} from './mass/mass-formularies.ts';
export type { MassFormulary } from './mass/mass-formularies.ts';
export { createMassConditionContext, createMassInput } from './mass/mass-condition-context.ts';
export { hasPrefationesSection, PREFATIONES_FILE, selectPreface } from './mass/preface.ts';
export { selectCanonInserts, WINNER_COMMUNICANTES_KEY } from './mass/canon-inserts.ts';
export type { CanonInserts } from './mass/canon-inserts.ts';
export { ADDED_MASS_PARTS, listAddedParts } from './mass/added-parts.ts';
export type { AddedMassPart, ComposedPart } from './mass/added-parts.ts';
export { selectDismissal, selectLastGospel } from './mass/dismissal.ts';
export type { LastGospel, MassDismissal } from './mass/dismissal.ts';
export { isGloriaSaid } from './mass/gloria.ts';
export { isCredoSaid } from './mass/credo.ts';
export { selectCoronation } from './mass/coronation.ts';
export type { CoronationDay, MassCoronation } from './mass/coronation.ts';
export type { ForcedWinner } from './precedence/occurrence.ts';
export type { LatinNameForms, PapalCoronationSetting, PopeNameForms } from './settings.ts';
// Composition des propres (lot P13).
export { composeMass, PROPER_SECTIONS } from './mass/compose-mass.ts';
export type {
  ComposedMass,
  ComposedSection,
  ComposeMassOptions,
  ProperSection,
} from './mass/compose-mass.ts';
// Ordinaire de la messe, au fil (phase 3).
export { composeOrdinary, readOrdinaryCalls } from './mass/ordinary/compose-ordinary.ts';
export { ORDINARY_CALL_NAMES } from './mass/ordinary/ordinary-calls.ts';
export { ORDINARY_HOOK_NAMES } from './mass/ordinary/ordinary-hooks.ts';
export { PART_ANCHORS } from './mass/ordinary/ordinary-parts.ts';
export { assembleOrdinaryScript, readCallToken, readOrdoLines } from './mass/ordinary/ordinary-script.ts';
export type { OrdinaryScript, OrdinaryScriptLine } from './mass/ordinary/ordinary-script.ts';
export { MASS_PART_KEYS } from './mass/ordinary/ordinary-types.ts';
export type {
  ComposedOrdinary,
  MassBlock,
  MassOmission,
  MassPart,
  MassPartKey,
  MassTextNature,
  MassTextPiece,
  OmissionReason,
  OmittedItem,
  PieceSource,
} from './mass/ordinary/ordinary-types.ts';
// Office divin (phase 5, lot L1) : types.
export { OFFICE_HOURS } from './office/office-types.ts';
export type {
  ChapterReplacement,
  ComposedHour,
  ConcurrentOffice,
  FifthVespersPsalm,
  FirstLessonRule,
  HourAbsence,
  HourBlock,
  HourCommemoration,
  HourCommemorationOrigin,
  HourContext,
  HourExplanation,
  HourItem,
  HourOffice,
  HourOfficeBase,
  HourOmission,
  HourOmissionReason,
  HourPart,
  HourPartKey,
  HourPsalmPiece,
  HourRules,
  HourRuleSet,
  HourTextPiece,
  HourTextProvenance,
  HourTextSource,
  LaudsScheme,
  LittleOffice,
  MajorHourPsalms,
  MatinsRule,
  MinorHour,
  MinorHourAntiphons,
  MinorHourPsalms,
  NocturnLessonsSource,
  NocturnPsalmody,
  OfficeHour,
  OfficeRule,
  OfficeSide,
  OrationRule,
  PsalmAntiphon,
  PsalmAssignment,
  PsalmReference,
  PsalmVerseReference,
  RuleOmission,
} from './office/office-types.ts';
// Office d'une heure (lots L6 et L7) : lendemain, office vu à une heure, concurrence, mémoires, semaine du mois.
export { computeNextDay } from './calendar/next-day-week.ts';
export { computeHourOffice } from './concurrence/hour-office.ts';
export { viewOffice } from './concurrence/office-view.ts';
export type { OfficeView } from './concurrence/office-view.ts';
export type { ConcurrenceRuleId } from './concurrence/comparison.ts';
// [Rule] d'un office, en lecture fermée (lot L3).
export { findRuleWord, omitsSection, readOfficeRule, RULE_WORDS } from './office/office-rule.ts';
export type { RuleWord, RuleWordUse } from './office/office-rule.ts';
export { readHourRules } from './office/hour-rules.ts';
// Textes de l'office (lot L4).
export {
  createOfficeTexts,
  readCommuneText,
  readFileText,
  readOfficeText,
} from './office/texts/office-texts.ts';
export type { OfficeText, OfficeTexts } from './office/texts/office-texts.ts';
export { describeOfficeTextDay, resolveCommuneFile } from './office/texts/office-day.ts';
export type {
  CommemoratedOffice,
  OfficeCommune,
  OfficeTextDay,
  OfficeTextDetails,
} from './office/texts/office-day.ts';
export { findProperText } from './office/texts/proper-text.ts';
export { expandInsertedReferences } from './office/texts/inserted-references.ts';
// Psaumes et prières (lot L5).
export { listPsalmItems, readPsalm } from './office/psalms/read-psalm.ts';
export type { PsalmOptions, PsalmPiece, PsalmReading } from './office/psalms/read-psalm.ts';
export { cutPsalm, readPsalmFile } from './office/psalms/psalm-lines.ts';
export type { CanticleHeading } from './office/psalms/psalm-lines.ts';
export { parsePsalmCall, parsePsalmList, parsePsalmReference } from './office/psalms/psalm-reference.ts';
export type { PsalmCall } from './office/psalms/psalm-reference.ts';
export { ANTIPHON_RESUMPTION_MARK } from './office/psalms/antiphon-resumption.ts';
export { expandPrayer, splitHourText, splitHourTexts } from './office/prayers/expand-prayer.ts';
export type { HourTextOrigin, HourTextToExpand } from './office/prayers/expand-prayer.ts';
export { readPrayerCall } from './office/prayers/prayer-calls.ts';
export type { PrayerCircumstances, PrayerValue } from './office/prayers/prayer-calls.ts';
export type { PrayerContext, PrayerOffice } from './office/prayers/prayer-context.ts';
export type { PrayerItem, PrayerOmission } from './office/prayers/prayer-texts.ts';
export { finishShortResponsory, settleAlleluias } from './office/prayers/seasonal-alleluia.ts';
// Une heure de bout en bout : d'une date à l'heure composée.
export { computeHour, openHourContext } from './office/compute-hour.ts';
export { computeLittleOffice } from './office/little-office/little-office.ts';
export {
  computeLittleOfficeHour,
  openLittleOfficeContext,
} from './office/little-office/little-office-hour.ts';
export type { HourInput } from './office/compute-hour.ts';
// Assemblage d'une heure (lot L8) : contexte, script, heure composée, fournisseurs de chaque partie.
export { createHourContext } from './office/hour-context.ts';
export type { HourContextInput } from './office/hour-context.ts';
export { composeHour } from './office/compose-hour.ts';
export { buildHourScript } from './office/hour-script.ts';
export type { HourScript } from './office/hour-script.ts';
export { listScriptSections, listSectionPartKeys } from './office/hour-script-section.ts';
export type {
  AssembledScriptPart,
  HourScriptSection,
  ScriptSectionText,
} from './office/hour-script-section.ts';
export {
  createOmittedPart,
  createPart,
  createScriptItem,
  HOUR_SECTION_TITLES,
} from './office/hour-provider.ts';
export type {
  HourProgress,
  HourProviders,
  HourScriptBlock,
  HourScriptCall,
  HourScriptItem,
  HourScriptPart,
  HourScriptText,
  HourSectionContent,
  HourSectionProvider,
  HourSectionRequest,
  HourSectionTitle,
  ProvidedSectionTitle,
} from './office/hour-provider.ts';
export { HOUR_PROVIDERS, mergeHourProviders } from './office/hour-parts.ts';
export { isLitanySaid } from './office/litany-days.ts';
// Matines (lots L12 et L13) : plan (invitatoire, hymne, nocturnes, bénédictions), puis chaque leçon et son répons.
export type { MatinsContext } from './office/matins/matins-context.ts';
export { computeMatinsPlan, selectMatinsNocturns } from './office/matins/matins-plan.ts';
export type { MatinsNocturn, MatinsNocturns, MatinsPlan } from './office/matins/matins-plan.ts';
export { buildNocturnPsalmody } from './office/matins/providers.ts';
export { computeMatinsLesson } from './office/matins/lessons.ts';
export type { MatinsLesson } from './office/matins/lessons.ts';
export { getLastLesson } from './office/matins/te-deum.ts';
// Laudes et Vêpres (lot L10) : textes de chaque partie, sauf l'oraison et les mémoires (lot L11).
export type { MajorHour, MajorHourContext } from './office/lauds-vespers/major-hour-context.ts';
export { selectMajorHourPsalmody } from './office/lauds-vespers/major-hour-psalmody.ts';
export { buildMajorPsalmodyScript } from './office/lauds-vespers/psalmody-script.ts';
export { selectGospelCanticle } from './office/lauds-vespers/gospel-canticle.ts';
export { hasFerialPreces, readFerialPreces } from './office/lauds-vespers/ferial-preces.ts';
export {
  readMajorHourChapter,
  readMajorHourHymn,
  readMajorHourVersicle,
} from './office/lauds-vespers/major-hour-texts.ts';
// Petites heures et Complies (lot L9) : textes de chaque partie.
export type { MinorHourContext, PsalterHour } from './office/minor-hours/minor-hour-context.ts';
export { selectMinorHourPsalmody } from './office/minor-hours/minor-hour-psalmody.ts';
export { selectMinorHourPsalms, selectPsalterDay } from './office/minor-hours/minor-hour-psalms.ts';
export type { MinorHourPsalmList } from './office/minor-hours/minor-hour-psalms.ts';
export { selectMinorHourAntiphon } from './office/minor-hours/minor-hour-antiphon.ts';
export { readPsalmLine, readPsalterAntiphon, readTableLine } from './office/minor-hours/psalm-table.ts';
export {
  readMinorHourChapter,
  readMinorHourHymn,
  readMinorHourResponsory,
} from './office/minor-hours/minor-hour-texts.ts';
export type { ResponsoryAndVersicle } from './office/minor-hours/minor-hour-texts.ts';
export { buildPsalmodyScript, formatPsalmCall } from './office/minor-hours/script-parts.ts';
export {
  readComplineChapter,
  readComplineLesson,
  readComplineResponsory,
  selectComplineCanticle,
} from './office/compline/compline-texts.ts';
export type { ComplineCanticle } from './office/compline/compline-texts.ts';
export { readMarianAntiphon, selectMarianAntiphon } from './office/compline/marian-antiphon.ts';
export type { MarianAntiphon } from './office/compline/marian-antiphon.ts';
export {
  findTextReadingDomain,
  openOfficeFile,
  readOfficeSection,
  readSection,
} from './text/text-resolution.ts';
export type { OfficeFile, TextReader, TextSource } from './text/text-resolution.ts';
export {
  computeDayNameForCondition,
  computeTempusId,
  createTextConditionContext,
  evaluateTextCondition,
  selectTextVariant,
} from './text/text-conditions.ts';
export type { TextDay } from './text/text-conditions.ts';
export { describeMissingTarget, expandKeptReferences } from './text/kept-references.ts';
export type { ReferenceReader, ReferenceTarget } from './text/kept-references.ts';
// Couleur liturgique (lot P14).
export {
  collectDayColors,
  COLOR_PARTS,
  computeColor,
  computeMassColor,
  computeOfficeColor,
  describeColorAssignment,
  formatVestmentColor,
  LITURGICAL_COLORS,
} from './color/liturgical-color.ts';
export type {
  ColorAssignment,
  ColorPart,
  ColorPartId,
  ColorResult,
  ColorRuleId,
  ColorSubject,
  LiturgicalColor,
  MassColor,
  MassColorInput,
} from './color/liturgical-color.ts';
export { COLOR_EXCEPTIONS, readCommuneGenre } from './color/color-exceptions.ts';
export type { CommuneGenre, TableColor, TableColorRuleId } from './color/color-exceptions.ts';
