// Renvois et substitutions de Divinum Officium, d'après SetupString.pl (`$InclusionRegex`,
// `do_inclusion_substitutions`) (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de
// la licence : THIRD_PARTY_LICENSES.md.
/**
 * Lecture d'un renvoi « @Fichier:Section:substitutions » et substitutions qu'il demande, évaluées à
 * la façon de Perl.
 *
 * Déplacé de content-builder (`divinum-officium-corpus.ts`) au lot P03 de la phase 2, sans changement
 * de comportement (ADR 0008, section 4.5) : le constructeur de la base et le moteur appliquent les
 * mêmes substitutions. Puis, à la relecture de P03, sélection de lignes alignée sur Perl (longueur
 * négative, fin « 0 ») et début « 0 » refusé : aucun effet sur la base, aucune de ces formes n'étant
 * dans la copie de DO (`docs/fidelite.md`). Lignes de Divinum Officium relues le 9 décembre 2026 dans
 * la copie (commit `12159e71…`) : `$InclusionRegex`, SetupString.pl l. 305-312 ;
 * `do_inclusion_substitutions`, l. 491-505.
 */

/** Un renvoi « @Fichier:Section:substitutions », champs absents si omis. */
export type Inclusion = { file?: string; section?: string; substitutions?: string };

/**
 * Renvoi « @Fichier:Section:substitutions » (Perl `$InclusionRegex`, SetupString.pl l. 305-312), lu
 * sur une seule ligne : ni drapeau `/m`, ni saut de ligne final avalé.
 */
export const INCLUSION_PATTERN = /^\s*@([^\n:]+)?(?::([^\n:]+?))?[^\S\n\r]*(?::(.*))?$/;

/** Substitution « s/motif/remplacement/drapeaux » ou sélection de lignes (Perl `do_inclusion_substitutions`). */
const SUBSTITUTION_PATTERN = /s\/([^/]*)\/([^/]*)\/([gism]*)|(!?)(\d+)(?:-(\d+))?/g;
/**
 * `\w` de Perl sur du texte Unicode (`\p{Word}`) : lettres et autres alphabétiques, marques, chiffres
 * décimaux, ponctuation de liaison et contrôles de jonction. Le `\w` de JavaScript s'arrête à l'ASCII.
 */
const PERL_WORD_CHARACTERS = String.raw`\p{Alphabetic}\p{M}\p{Nd}\p{Pc}\p{Join_Control}`;
/** Caractères de syntaxe des expressions JavaScript : un échappement devant eux est gardé. */
const REGEXP_SYNTAX_CHARACTERS = new Set([...'^$\\.*+?()[]{}|/']);
/** Échappements gardés tels quels : classes et caractères de contrôle, communs à Perl et JavaScript. */
const SHARED_ESCAPES = new Set([...'dDsSntrf']);
/** Caractères de contrôle d'un remplacement Perl (chaîne entre guillemets). */
const REPLACEMENT_ESCAPES: Record<string, string> = { n: '\n', t: '\t', r: '\r', f: '\f' };

/** Résultat des substitutions d'un renvoi. */
export type InclusionSubstitutionResult = {
  /** Texte substitué. Il peut avoir perdu son saut de ligne final. */
  text: string;
  /** Expressions que JavaScript ne sait pas appliquer, dans l'ordre : le texte reste inchangé pour elles. */
  rejectedSubstitutions: string[];
};

/**
 * Applique les substitutions d'un renvoi, comme `do_inclusion_substitutions` (SetupString.pl,
 * l. 491-505) : « s/motif/remplacement/drapeaux » évalué à la façon de Perl, ou sélection de lignes
 * (« 2 », « 2-4 », « !2 », « 4-2 », « 2-0 » : voir `selectLines`), dans l'ordre. Une expression non
 * reconnue laisse le texte inchangé et figure dans `rejectedSubstitutions`.
 *
 * Seul écart voulu avec Perl : une sélection qui commence à la ligne 0 (« 0 », « !0 », « 0-2 »,
 * « 00 ») est refusée. Perl tient « 0 » pour faux (`if ($+{b})`) et passe dans la branche `s///`, sans
 * motif : un motif vide reprend le dernier motif réussi, celui qui lit les substitutions, et ôte le
 * premier nombre du texte (essai du 9 décembre 2026 : « a1 » devient « a »). « 00 » est vrai pour Perl :
 * il vise la dernière ligne, et meurt sur un texte vide. Ni l'un ni l'autre n'est reproduit. Aucune
 * de ces formes dans la copie de DO (commit `12159e71…`, `horas` et `missa`, toutes langues).
 * @param text Texte visé, terminé par un saut de ligne comme dans Perl : `$` et `.` en dépendent.
 * @param substitutions Partie « substitutions » du renvoi, vide s'il n'y en a pas.
 * @returns Le texte substitué et les expressions refusées.
 */
export function applyInclusionSubstitutions(
  text: string,
  substitutions: string,
): InclusionSubstitutionResult {
  const rejectedSubstitutions: string[] = [];
  for (const group of substitutions.matchAll(SUBSTITUTION_PATTERN)) {
    const substitutedText = applySubstitution(text, group);
    if (substitutedText === null) rejectedSubstitutions.push(group[0]);
    else text = substitutedText;
  }
  return { text, rejectedSubstitutions };
}

/**
 * Applique une expression lue par `SUBSTITUTION_PATTERN` : substitution, ou sélection de lignes.
 * Une fin fausse pour Perl (« 0 », vide) vaut une fin absente (`$+{e} ? … : 1`).
 * @returns Le texte substitué, ou `null` pour une expression refusée.
 */
function applySubstitution(text: string, group: RegExpMatchArray): string | null {
  const [, pattern, replacement, flags, exclusionMark, firstLine, lastLine] = group;
  if (firstLine === undefined) return substituteLikePerl(text, pattern!, replacement!, flags!);
  if (+firstLine < 1) return null;
  return selectLines(text, exclusionMark === '!', +firstLine, isPerlTrue(lastLine) ? +lastLine : undefined);
}

/** Vrai si Perl tient la chaîne pour vraie : définie, ni vide ni « 0 » (« 00 » est vrai). */
function isPerlTrue(value: string | undefined): value is string {
  return value !== undefined && value !== '' && value !== '0';
}

/**
 * Sélection de lignes de Perl : `split(/\n/)`, qui ôte les champs vides de fin, puis
 * `splice(@lignes, début, longueur)`, puis `join("\n") . "\n"` (SetupString.pl, l. 495-500). Comme
 * Perl :
 * - longueur `dernière - première + 1` ; une seule ligne si `lastLine` est absent ;
 * - longueur négative (`lastLine` avant `firstLine - 1`, « 4-2 ») : `splice` prend les lignes depuis
 *   le début sauf autant de lignes à la fin (« 4-2 » sur 5 lignes : la 4e ; « 3-1 » : la 3e et la 4e) ;
 * - début au-delà de la dernière ligne : rien n'est pris.
 * Vérifié contre la sous-routine de Perl recopiée (essais du 9 décembre 2026).
 * @param text Texte visé.
 * @param isExcluding Vrai pour « !n » : garder les autres lignes.
 * @param firstLine Numéro de la première ligne, à partir de 1 (sinon `RangeError`).
 * @param lastLine Numéro de la dernière ligne ; une seule ligne si absent. 0 est pris comme un nombre
 * (« 00 » de Perl) : c'est `applyInclusionSubstitutions` qui rend absente une fin « 0 ».
 */
export function selectLines(
  text: string,
  isExcluding: boolean,
  firstLine: number,
  lastLine?: number,
): string {
  if (!Number.isInteger(firstLine) || firstLine < 1) {
    throw new RangeError(`Sélection de lignes : première ligne ${firstLine}, numérotée à partir de 1.`);
  }
  const lines = text.split('\n');
  while (lines.length && lines.at(-1) === '') lines.pop();
  const start = firstLine - 1;
  const length = lastLine === undefined ? 1 : lastLine - start;
  const selectedLines = lines.splice(start, toPerlSpliceLength(lines.length, start, length));
  return `${(isExcluding ? lines : selectedLines).join('\n')}\n`;
}

/**
 * Longueur effective de `splice` de Perl (`pp_splice`) : négative, elle laisse ce nombre d'éléments à
 * la fin du tableau ; jamais moins de 0. `splice` de JavaScript, lui, la ramène à 0.
 */
function toPerlSpliceLength(itemCount: number, start: number, length: number): number {
  return length < 0 ? Math.max(0, itemCount - start + length) : length;
}

/**
 * Évalue `s/motif/remplacement/drapeaux` comme Perl (SetupString.pl, l. 502 : `eval`).
 * @param text Texte visé, terminé par un saut de ligne comme dans Perl.
 * @param pattern Motif Perl, traduit par `translatePerlPattern`.
 * @param replacement Remplacement Perl, lu comme une chaîne entre guillemets.
 * @param flags Drapeaux parmi `g`, `i`, `s`, `m`.
 * @returns Le texte substitué, ou `null` si le motif ou le remplacement n'est pas reconnu.
 */
export function substituteLikePerl(
  text: string,
  pattern: string,
  replacement: string,
  flags: string,
): string | null {
  const translatedPattern = translatePerlPattern(pattern, flags.includes('m'));
  const replacementParts = parsePerlReplacement(replacement);
  if (translatedPattern === null || replacementParts === null) return null;
  let expression: RegExp;
  try {
    expression = new RegExp(translatedPattern, `${flags}u`);
  } catch {
    return null;
  }
  return text.replace(expression, (...replaceArguments: unknown[]) => {
    // Arguments : correspondance, groupes, puis la position (un nombre).
    const positionIndex = replaceArguments.findIndex((argument) => typeof argument === 'number');
    return buildPerlReplacement(replacementParts, replaceArguments.slice(0, positionIndex));
  });
}

/** État de la traduction d'un motif : caractères, position, classe ouverte, texte produit. */
type PatternTranslation = {
  characters: string[];
  index: number;
  isInClass: boolean;
  isMultiline: boolean;
  translated: string;
};

/**
 * Traduit un motif Perl en motif JavaScript (drapeau `u`). Ce qui diffère :
 * - `$` sans `/m` vaut aussi avant un saut de ligne final : `(?=\n?$)` ;
 * - `^` avec `/m` ne vaut pas après un saut de ligne final ;
 * - `\w` et `\W` couvrent l'Unicode ;
 * - un échappement devant une ponctuation donne la ponctuation (`\,` donne `,`) ;
 * - une accolade qui n'ouvre pas un quantificateur est littérale.
 * @param pattern Motif Perl.
 * @param isMultiline Vrai avec le drapeau `/m`.
 * @returns Le motif traduit, ou `null` pour ce qui n'est pas pris en charge (interpolation de
 * variable, `\b`, `\A`, `\z`, classes POSIX…).
 */
export function translatePerlPattern(pattern: string, isMultiline: boolean): string | null {
  const state: PatternTranslation = {
    characters: [...pattern],
    index: 0,
    isInClass: false,
    isMultiline,
    translated: '',
  };
  for (; state.index < state.characters.length; state.index++) {
    const character = state.characters[state.index]!;
    const isTranslated =
      character === '\\'
        ? translateBackslash(state)
        : state.isInClass
          ? translateClassCharacter(state, character)
          : translatePatternCharacter(state, character);
    if (!isTranslated) return null;
  }
  return state.isInClass ? null : state.translated;
}

/** Traduit un échappement (« \w », « \, », « \p{L} »…). @returns `false` s'il n'est pas pris en charge. */
function translateBackslash(state: PatternTranslation): boolean {
  const nextCharacter = state.characters[state.index + 1] ?? '';
  state.index++;
  if (nextCharacter === 'p' || nextCharacter === 'P') return translateUnicodeProperty(state, nextCharacter);
  const escape = translatePerlEscape(nextCharacter, state.isInClass);
  if (escape === null) return false;
  state.translated += escape;
  return true;
}

/** Propriété Unicode : « \p{L} » ou « \pL ». `state.index` est sur le « p ». */
function translateUnicodeProperty(state: PatternTranslation, letter: string): boolean {
  const { characters, index } = state;
  const propertyEnd = characters[index + 1] === '{' ? characters.indexOf('}', index) : index + 1;
  const property = characters.slice(index + 1, propertyEnd + 1).join('');
  if (propertyEnd < 0 || !/^(?:\{[\p{L}_=]+\}|\p{L})$/u.test(property)) return false;
  state.translated += `\\${letter}${property.startsWith('{') ? property : `{${property}}`}`;
  state.index = propertyEnd;
  return true;
}

/** Caractère dans une classe « […] ». @returns `false` pour une classe POSIX. */
function translateClassCharacter(state: PatternTranslation, character: string): boolean {
  if (character === '[' && state.characters[state.index + 1] === ':') return false;
  state.translated += character === '[' ? '\\[' : character;
  if (character === ']') state.isInClass = false;
  return true;
}

/** Ouvre une classe ; « ] » juste après « [ » ou « [^ » est littéral en Perl. */
function openCharacterClass(state: PatternTranslation): void {
  state.isInClass = true;
  state.translated += '[';
  if (state.characters[state.index + 1] === '^') {
    state.translated += '^';
    state.index++;
  }
  if (state.characters[state.index + 1] === ']') {
    state.translated += '\\]';
    state.index++;
  }
}

/** Accolade : quantificateur « {n,m} » gardé, sinon accolade littérale. */
function translateOpeningBrace(state: PatternTranslation): void {
  const quantifier = /^\{\d+(?:,\d*)?\}/.exec(state.characters.slice(state.index).join(''))?.[0];
  state.translated += quantifier ?? '\\{';
  if (quantifier) state.index += quantifier.length - 1;
}

/** Caractère hors d'une classe. @returns `false` pour une variable interpolée ou un groupe inconnu. */
function translatePatternCharacter(state: PatternTranslation, character: string): boolean {
  const nextCharacter = state.characters[state.index + 1] ?? '';
  switch (character) {
    case '[':
      openCharacterClass(state);
      return true;
    case ']':
    case '}':
      state.translated += `\\${character}`;
      return true;
    case '{':
      translateOpeningBrace(state);
      return true;
    case '$':
      // Ailleurs qu'en fin de motif ou de groupe, Perl lirait une variable.
      if (nextCharacter !== '' && nextCharacter !== ')' && nextCharacter !== '|') return false;
      state.translated += state.isMultiline ? '$' : String.raw`(?=\n?$)`;
      return true;
    case '^':
      state.translated += state.isMultiline ? String.raw`(?:(?<![\s\S])|(?<=\n)(?=[\s\S]))` : '^';
      return true;
    case '@':
      // « @nom » serait un tableau interpolé.
      if (/^[A-Za-z_{:$]$/.test(nextCharacter)) return false;
      state.translated += character;
      return true;
    case '(': {
      const groupStart = state.characters.slice(state.index + 1, state.index + 4).join('');
      if (groupStart.startsWith('?') && !/^\?(?::|=|!|<[=!]|<[A-Za-z])/.test(groupStart)) return false;
      state.translated += character;
      return true;
    }
    default:
      state.translated += character;
      return true;
  }
}

/** Traduit l'échappement `\c` d'un motif Perl, ou renvoie `null` s'il n'est pas pris en charge. */
function translatePerlEscape(character: string, isInClass: boolean): string | null {
  if (character === 'w') return isInClass ? PERL_WORD_CHARACTERS : `[${PERL_WORD_CHARACTERS}]`;
  if (character === 'W') return isInClass ? null : `[^${PERL_WORD_CHARACTERS}]`;
  if (SHARED_ESCAPES.has(character)) return `\\${character}`;
  // Référence arrière (\1 à \9), hors d'une classe où Perl lirait un caractère octal.
  if (/^[1-9]$/.test(character)) return isInClass ? null : `\\${character}`;
  if (!character || /^[A-Za-z0-9]$/.test(character)) return null;
  const isSyntaxCharacter = REGEXP_SYNTAX_CHARACTERS.has(character) || (isInClass && character === '-');
  return isSyntaxCharacter ? `\\${character}` : character;
}

/** Morceau d'un remplacement Perl : texte, groupe capturé (0 pour `$&`) ou changement de casse. */
type ReplacementPart =
  | { kind: 'text'; text: string }
  | { kind: 'capture'; captureIndex: number }
  | { kind: 'case'; operator: string };

/**
 * Découpe un remplacement Perl, lu comme une chaîne entre guillemets : `$1`, `\1`, `$&`, `\n`, `\t`,
 * `\L`, `\U`, `\E`, `\l`, `\u`, ponctuation échappée.
 * @returns Les morceaux, ou `null` pour une variable interpolée ou un échappement inconnu.
 */
function parsePerlReplacement(replacement: string): ReplacementPart[] | null {
  const characters = [...replacement];
  const parts: ReplacementPart[] = [];
  for (let index = 0; index < characters.length; index++) {
    const character = characters[index]!;
    const nextCharacter = characters[index + 1] ?? '';
    if (character === '\\') {
      index++;
      if (/^[1-9]$/.test(nextCharacter)) parts.push({ kind: 'capture', captureIndex: +nextCharacter });
      else if (/^[LUElu]$/.test(nextCharacter)) parts.push({ kind: 'case', operator: nextCharacter });
      else if (Object.hasOwn(REPLACEMENT_ESCAPES, nextCharacter))
        parts.push({ kind: 'text', text: REPLACEMENT_ESCAPES[nextCharacter]! });
      else if (!nextCharacter || /^[A-Za-z0-9]$/.test(nextCharacter)) return null;
      else parts.push({ kind: 'text', text: nextCharacter });
      continue;
    }
    if (character === '$') {
      const captureNumber = /^(?:[1-9]\d*|&)/.exec(characters.slice(index + 1).join(''))?.[0];
      if (!captureNumber) return null;
      parts.push({ kind: 'capture', captureIndex: captureNumber === '&' ? 0 : +captureNumber });
      index += captureNumber.length;
      continue;
    }
    if (character === '@' && /^[A-Za-z_{:$]$/.test(nextCharacter)) return null;
    parts.push({ kind: 'text', text: character });
  }
  return parts;
}

/**
 * Construit le remplacement : `\L` et `\U` jusqu'à `\E`, `\l` et `\u` sur le caractère suivant,
 * même s'il vient d'un groupe plus loin (Perl compile « \u$1x » en `ucfirst($1 . "x")`).
 * @param captures Correspondance entière, puis les groupes ; un groupe absent vaut « ».
 */
function buildPerlReplacement(parts: ReplacementPart[], captures: unknown[]): string {
  let caseMode = '',
    nextCharacterCase = '',
    replacement = '';
  for (const part of parts) {
    if (part.kind === 'case') {
      if (part.operator === 'l' || part.operator === 'u') nextCharacterCase = part.operator;
      else caseMode = part.operator === 'E' ? '' : part.operator;
      continue;
    }
    const capture = part.kind === 'capture' ? captures[part.captureIndex] : part.text;
    let value = typeof capture === 'string' ? capture : '';
    if (caseMode === 'L') value = value.toLowerCase();
    if (caseMode === 'U') value = value.toUpperCase();
    if (nextCharacterCase && value) {
      const [firstCharacter = '', ...otherCharacters] = value;
      value =
        (nextCharacterCase === 'u' ? firstCharacter.toUpperCase() : firstCharacter.toLowerCase()) +
        otherCharacters.join('');
      nextCharacterCase = '';
    }
    replacement += value;
  }
  return replacement;
}

/**
 * Lit un renvoi « @Fichier:Section:substitutions » (Perl `$InclusionRegex`). La ligne doit commencer
 * par « @ ».
 * @param line Ligne d'une section.
 * @returns Les champs du renvoi, ou `null` si la ligne n'en est pas un.
 */
export function parseInclusion(line: string): Inclusion | null {
  const match = line.startsWith('@') ? INCLUSION_PATTERN.exec(line) : null;
  if (!match) return null;
  return { file: match[1], section: match[2], substitutions: match[3] };
}
