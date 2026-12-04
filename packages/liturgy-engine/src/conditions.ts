// Conditions des fichiers Divinum Officium, d'après SetupString.pl (licence MIT,
// Copyright (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
// Logique à trois valeurs : `null` = dépend du jour, à décider dans l'app.
// Les noms suivent ceux de SetupString.pl (entre parenthèses quand ils diffèrent).

/** Résultat d'une condition : vrai, faux, ou `null` si la réponse dépend du jour. */
export type ConditionTruth = boolean | null;

/** Version des rubriques par défaut, au format de Divinum Officium : celles de 1960. */
export const DEFAULT_RUBRICS_VERSION = 'Rubrics 1960 - 1960';

/**
 * Ce que le jour sait des sujets d'une condition. Un sujet absent donne une valeur inconnue.
 * `rubricsVersion` : version des rubriques (`DEFAULT_RUBRICS_VERSION` par défaut).
 * `subjects` : valeurs des sujets du jour, par exemple `{ tempore: 'Paschæ' }`.
 */
export type ConditionContext = { rubricsVersion?: string; subjects?: Record<string, string> };

/** Sujets connus d'une condition (Perl `%subjects`). */
const CONDITION_SUBJECTS = new Set([
  'rubricis',
  'rubrica',
  'tempore',
  'missa',
  'communi',
  'die',
  'feria',
  'commune',
  'votiva',
  'officio',
  'ad',
  'mense',
  'anno',
  'dioecesis',
  'tonus',
  'toni',
]);

/** Sujets dont la valeur est la version des rubriques, connue sans le jour. */
const RUBRICS_VERSION_SUBJECTS = new Set(['rubricis', 'rubrica', 'communi']);

/** Prédicats nommés (Perl `%predicates`). */
const NAMED_PREDICATES: Record<string, (value: string) => boolean> = {
  tridentina: (value) => /Trident/.test(value),
  monastica: (value) => /Monastic/.test(value),
  innovata: (value) => /2020 USA|NewCal/i.test(value),
  innovatis: (value) => /2020 USA|NewCal/i.test(value),
  paschali: (value) => /Paschæ|Ascensionis|Octava Pentecostes/i.test(value),
  'post septuagesimam': (value) => /Septua|Quadra|Passio/i.test(value),
  prima: (value) => value === '1',
  secunda: (value) => value === '2',
  tertia: (value) => value === '3',
  longior: (value) => value === '1',
  brevior: (value) => value === '2',
  'summorum pontificum': (value) => /194[2-9]|195[45]|196/.test(value),
  feriali: (value) => /feria|vigilia/i.test(value),
  'in solemnitatibus': (value) => /solemnis|resurrectionis/i.test(value),
  'in hieme': (value) => /hieme|Adventus|Nativitatis|Epiphani|gesimæ|Passionis/i.test(value),
  'in æstate': (value) => !/hieme|Adventus|Nativitatis|Epiphani|gesimæ|Passionis/i.test(value),
};

function evaluateConditionTerm(term: string, context: ConditionContext): ConditionTruth {
  // « split » rend toujours au moins un élément : la valeur par défaut ne sert qu'au typage.
  const [firstWord = '', ...otherWords] = term.trim().split(/\s+/);
  let subject = firstWord;
  let predicate = otherWords.join(' ');
  if (!predicate) {
    predicate = subject;
    subject = '';
  }
  if (subject && !CONDITION_SUBJECTS.has(subject.toLowerCase())) {
    predicate = `${subject} ${predicate}`;
    subject = '';
  }
  subject = (subject || 'tempore').toLowerCase();
  const value = RUBRICS_VERSION_SUBJECTS.has(subject)
    ? (context.rubricsVersion ?? DEFAULT_RUBRICS_VERSION)
    : context.subjects?.[subject];
  if (value === undefined) return null;
  const namedPredicate = NAMED_PREDICATES[predicate.toLowerCase()];
  return namedPredicate ? namedPredicate(value) : new RegExp(predicate, 'iu').test(value);
}

/**
 * Évalue une condition de Divinum Officium, par exemple « rubrica 196 aut tempore paschali »
 * (Perl `vero`).
 * @param condition Texte de la condition, sans parenthèses.
 * @param context Version des rubriques et sujets connus du jour.
 * @returns `true` ou `false`, ou `null` si la réponse dépend d'un sujet du jour absent de `context`.
 */
export function evaluateCondition(condition: string, context: ConditionContext = {}): ConditionTruth {
  const trimmedCondition = condition.trim();
  if (!trimmedCondition) return true;
  let result: ConditionTruth = false;
  for (const alternative of trimmedCondition.split(/\baut\b/)) {
    let isNegated = false;
    let alternativeTruth: ConditionTruth = true;
    for (const part of alternative.split(/\b(et|nisi)\b/)) {
      if (part === 'nisi') {
        isNegated = true;
        continue;
      }
      if (part === 'et' || !part.trim()) continue;
      const termTruth = evaluateConditionTerm(part, context);
      if (termTruth === null) {
        alternativeTruth = null;
        continue;
      }
      if (termTruth === isNegated) {
        alternativeTruth = false;
        break;
      }
    }
    if (alternativeTruth === true) return true;
    if (alternativeTruth === null) result = null;
  }
  return result;
}

/** Force des mots de liaison (Perl `%stopword_weights`). */
const STOPWORD_WEIGHTS: Record<string, number> = {
  sed: 1,
  vero: 1,
  atque: 2,
  attamen: 3,
  si: 0,
  deinde: 1,
};
/** Mots de liaison qui portent en arrière (Perl `%backscoped_stopwords`). */
const BACKSCOPED_STOPWORDS = new Set(['sed', 'vero', 'atque', 'attamen']);
/** Portée d'une condition (Perl `$scope_regex`). */
const SCOPE_PATTERN = String.raw`(?:\bloco\s+(?:hu[ij]us\s+versus|horum\s+versuum)\b)?\s*(?:\b(?:(?:dicitur|dicuntur)(?:\s+semper)?|(?:h[io]c\s+versus\s+)?omittitur|(?:(?:hæc|haec|hi)\s+versus\s+)?omittuntur)\b)?`;
/** Motif d'une condition entre parenthèses, avec son mot de liaison et sa portée (Perl `$conditional_regex`). */
export const CONDITIONAL_PATTERN = String.raw`\(\s*((?:sed|vero|atque|attamen|si|deinde)\b)*(.*?)(${SCOPE_PATTERN})?\s*\)`;
const CONDITIONAL_LINE_PATTERN = new RegExp(`^\\s*${CONDITIONAL_PATTERN}\\s*(.*)$`, 'i');
/**
 * Ligne vide pour les conditions (Perl `$blankline_regex`) : rien, des espaces, ou « _ » seul. Elle
 * ferme un bloc : la portée « versus » ou « omittitur » d'une condition s'y arrête.
 */
export const BLANK_LINE_PATTERN = /^\s*_?\s*$/;
const SCOPE_NULL = 0,
  SCOPE_LINE = 1,
  SCOPE_CHUNK = 2,
  SCOPE_NEST = 3;
const COND_NOT_YET_AFFIRMATIVE = 0,
  COND_AFFIRMATIVE = 1,
  COND_DUMMY_FRAME = 2;

/** Cadre d'une condition : état (affirmatif ou non, cadre factice) et portée vers l'avant. */
type ConditionalFrame = [
  typeof COND_NOT_YET_AFFIRMATIVE | typeof COND_AFFIRMATIVE | typeof COND_DUMMY_FRAME,
  number,
];

/**
 * Portées d'une condition, d'après ses mots (Perl : `$backscope`, `$forwardscope`).
 * @param stopword Mot d'appui (« sed », « vero »…), en minuscules.
 * @param scope Mots de portée (« omittitur », « dicuntur »…), vide s'il n'y en a pas.
 */
function readConditionalScopes(
  stopword: string,
  scope: string,
): { backwardScope: number; forwardScope: number } {
  const backwardScope = /versuum|omittuntur/i.test(scope)
    ? SCOPE_NEST
    : /versus|omittitur/i.test(scope)
      ? SCOPE_CHUNK
      : !/semper/i.test(scope) && BACKSCOPED_STOPWORDS.has(stopword)
        ? SCOPE_LINE
        : SCOPE_NULL;
  const forwardScope = /omittitur|omittuntur/i.test(scope)
    ? SCOPE_NULL
    : /dicuntur/i.test(scope)
      ? backwardScope === SCOPE_CHUNK
        ? SCOPE_CHUNK
        : SCOPE_NEST
      : backwardScope === SCOPE_CHUNK || backwardScope === SCOPE_NEST
        ? SCOPE_CHUNK
        : SCOPE_LINE;
  return { backwardScope, forwardScope };
}

/** Retire de `output` ce que vise une condition vraie, vers l'arrière, sans passer `fence`. */
function removeBackwardScope(output: string[], backwardScope: number, fence: number): void {
  if (backwardScope === SCOPE_LINE) {
    if (output.length - 1 > fence) output.pop();
  } else if (backwardScope === SCOPE_CHUNK) {
    while (output.length - 1 > fence && !BLANK_LINE_PATTERN.test(output[output.length - 1]!)) output.pop();
    while (output.length - 1 > fence && BLANK_LINE_PATTERN.test(output[output.length - 1]!)) output.pop();
  } else if (backwardScope === SCOPE_NEST) output.length = Math.min(output.length, fence + 1);
}

/** Ferme les cadres dont la portée s'arrête à cette ligne (ligne, ou bloc fini par une ligne vide). */
function closeExpiredFrames(frames: ConditionalFrame[], line: string): void {
  while (
    frames[frames.length - 1]![1] === SCOPE_LINE ||
    (frames[frames.length - 1]![1] === SCOPE_CHUNK && BLANK_LINE_PATTERN.test(line))
  ) {
    do {
      frames.pop();
    } while (frames.length && frames[frames.length - 1]![0] === COND_DUMMY_FRAME);
    if (!frames.length) frames.push([COND_AFFIRMATIVE, SCOPE_NEST]);
  }
}

/** État du traitement des lignes : lignes retenues, cadres ouverts, bornes par force de mot. */
type ConditionalState = { output: string[]; frames: ConditionalFrame[]; fences: number[] };

/**
 * Applique une ligne de condition au traitement (Perl : corps de `if ($line =~ /$conditional_regex/)`).
 * @param truth Valeur de la condition pour le jour.
 */
function applyCondition(
  state: ConditionalState,
  stopword: string,
  scope: string,
  truth: ConditionTruth,
): void {
  const { output, fences } = state;
  const strength = STOPWORD_WEIGHTS[stopword] ?? 0;
  const isTrue = truth === true;
  const scopes = readConditionalScopes(stopword, scope);
  let { forwardScope } = scopes;
  let isAffirmative = isTrue;
  const lastFence = fences.length - 1;
  if (state.frames[state.frames.length - 1]![0] !== COND_AFFIRMATIVE && strength < lastFence) return;
  if (strength >= lastFence) state.frames = [];
  else if (strength >= lastFence - (state.frames.length - 1))
    state.frames.length = Math.max(0, lastFence - strength);
  if (isTrue)
    removeBackwardScope(output, scopes.backwardScope, lastFence >= strength ? fences[strength]! : -1);
  if (forwardScope === SCOPE_NULL) {
    forwardScope = SCOPE_NEST;
    isAffirmative = true;
  }
  if (isAffirmative) for (let i = 0; i <= strength; i++) fences[i] = output.length - 1;
  while (strength < fences.length - 1 - (state.frames.length - 1) - 1)
    state.frames.push([COND_DUMMY_FRAME, forwardScope]);
  state.frames.push([isAffirmative ? COND_AFFIRMATIVE : COND_NOT_YET_AFFIRMATIVE, forwardScope]);
}

/**
 * Applique les conditions « (sed rubrica …) » à une suite de lignes, comme SetupString.pl
 * (Perl `process_conditional_lines`).
 * @param lines Lignes brutes d'une section.
 * @param context Version des rubriques et sujets connus du jour.
 * @returns Les lignes retenues, et `isDayDependent: true` si une condition dépend du jour.
 */
export function processConditionalLines(
  lines: string[],
  context: ConditionContext = {},
): { lines: string[]; isDayDependent: boolean } {
  const state: ConditionalState = { output: [], frames: [[COND_AFFIRMATIVE, SCOPE_NEST]], fences: [-1] };
  let isDayDependent = false;
  for (let line of lines) {
    const match = CONDITIONAL_LINE_PATTERN.exec(line);
    if (match) {
      const truth = evaluateCondition(match[2] ?? '', context);
      if (truth === null) isDayDependent = true;
      applyCondition(state, (match[1] ?? '').toLowerCase(), match[3] ?? '', truth);
      line = match[4] ?? '';
      if (!line) continue;
    }
    line = line.replace(/^~/, '');
    if (state.frames[state.frames.length - 1]![0] === COND_AFFIRMATIVE) state.output.push(line);
    closeExpiredFrames(state.frames, line);
  }
  return { lines: state.output, isDayDependent };
}
