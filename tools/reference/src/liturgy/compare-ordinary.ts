// Lecture d'un appel (`readCallToken`) d'après missa/ordo.pl de Divinum Officium (`resolve_refs`, l. 92-108)
// (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Ordinaire de la messe : formes comparées, et comparaison. Trois clés par messe :
 *
 * - `missa.ordinary.script` : les lignes de l'Ordo que Divinum Officium garde ce jour-là, appels non
 *   développés (« &collect », « $Pater noster »), avec les parties ajoutées avant et après ;
 * - `missa.ordinary.calls` : la valeur de chacun de ces appels, hors des dix propres (`missa.propers.*`) ;
 * - `missa.ordinary.text` : le texte entier, chaque appel remplacé par sa valeur. Côté Vigilia, ce sont les
 *   morceaux de `composeOrdinary` mis bout à bout : ce que l'app montre. Un morceau perdu, répété ou
 *   déplacé après l'assemblage du script ne se verrait pas dans les deux autres clés.
 *
 * Divinum Officium ne rend pas ce texte entier dans la sortie de l'oracle : il est refait ici, à partir du
 * script, des appels, des prières et des propres. `npm run test:oracle` le compare au texte que Divinum
 * Officium affiche (`resolve_refs`), sur des jours types.
 *
 * Le script se compare ligne à ligne. Ailleurs, une suite de blancs vaut un blanc : Divinum Officium change
 * des sauts de ligne en espaces, ou l'inverse.
 */
import type { ComparableValue } from './comparable-day.ts';
import type { UnitStatus } from './compare-propers.ts';
import type { ORACLE_PROPER_SECTIONS, ProperLine } from './oracle-line.ts';
import { computeShortFingerprint, type CallTexts, type OrdinaryMassTexts } from './ordinary-output.ts';

/** Clés de l'ordinaire d'une messe. */
export const ORDINARY_KEYS = ['script', 'calls', 'text'] as const;

/** Clé de l'ordinaire. */
export type OrdinaryKey = (typeof ORDINARY_KEYS)[number];

/** Ordinaire d'une messe d'un côté, avant normalisation. */
export type OrdinaryTexts = {
  /** Lignes du script, séparées par « \n », appels non développés. */
  readonly script: string;
  /** Valeur des appels du script, hors des dix propres. */
  readonly calls: CallTexts;
  /** Texte entier, appels développés. */
  readonly text: string;
};

/** Ordinaire d'une messe dans la forme comparée, une valeur par clé. */
export type ComparableOrdinary = Readonly<Record<OrdinaryKey, string>>;

/** Fonctions des dix propres (`missa/propers.pl`) → section de la sortie `propers`. */
export const PROPER_CALL_SECTIONS: Readonly<Record<string, (typeof ORACLE_PROPER_SECTIONS)[number]>> = {
  '&introitus': 'Introitus',
  '&collect': 'Oratio',
  '&lectio': 'Lectio',
  '&graduale': 'Graduale',
  '&evangelium': 'Evangelium',
  '&offertorium': 'Offertorium',
  '&secreta': 'Secreta',
  '&prefatio': 'Prefatio',
  '&communio': 'Communio',
  '&postcommunio': 'Postcommunio',
};

/**
 * Appel d'une ligne, comme `resolve_refs` le lit (`ordo.pl` l. 92-108) : « ~ » de fin, points et espaces
 * de bord ôtés.
 * @param line Ligne du script ou d'un texte.
 * @returns `&nom` ou `$Nom`, ou `null` si la ligne n'est pas un appel.
 */
export function readCallToken(line: string): string | null {
  const trimmed = line.trim().replace(/~$/u, '');
  return /^[$&]/u.test(trimmed) ? trimmed.replace(/\./gu, '').trimEnd() : null;
}

/** Lien « Communio » de `Communio_Populi` (`propers.pl`) : une commande du site, pas un texte. */
const COMMUNION_LINK_PATTERN = /<A HREF=[^>]*>Communio<\/A>/gu;

/**
 * Ligne du script dans la forme comparée. `specials` écrit « <<N.>> » pour « N. » et « <<…>> » pour
 * « (…) » (`propers.pl` l. 107-108) : la forme de l'Ordo est remise, dans cet ordre (« N. » peut être dans
 * une parenthèse). Un appel est ramené à son jeton.
 */
function normalizeScriptLine(line: string): string {
  const source = line.replace(/<<N\.>>/gu, 'N.').replace(/<<(.*?)>>/gu, '($1)');
  return readCallToken(source) ?? source.trimEnd();
}

/**
 * Script dans la forme comparée : lignes non vides, sans espaces de fin, parenthèses et « N. » de l'Ordo.
 * @param text Lignes du script, séparées par « \n ».
 */
export function normalizeOrdinaryScript(text: string): string {
  return text
    .split('\n')
    .map(normalizeScriptLine)
    .filter((line) => line !== '')
    .join('\n');
}

/**
 * Texte dans la forme comparée : une suite de blancs vaut un blanc, et rien après la marque d'un titre
 * (« !! Gloria », « !!Secreta ») ; `<<…>>` vaut « (…) » (Divinum Officium change les unes en les autres
 * selon la fonction : `setfont`) ; sans « ~ » de fin de ligne (ligne continuée) ni « _ » (fin de
 * paragraphe), sans lien.
 *
 * « N.p » et « N.b » (nom du pape et de l'évêque) valent « N. » : `specials` les remplace dans l'Ordo, pas
 * dans [Prelude], et Divinum Officium montre « N.p » à la Vigile pascale (« <<N.>>p »). Le moteur les
 * remplace partout.
 * @param text Texte d'avant l'affichage.
 */
export function normalizeOrdinaryText(text: string): string {
  return text
    .replace(COMMUNION_LINK_PATTERN, '')
    .replace(/<<N\.>>/gu, 'N.')
    .replace(/<<|>>/gu, (mark) => (mark === '<<' ? '(' : ')'))
    .replace(/\bN\.[pb]\b/gu, 'N.')
    .replace(/~[ \t]*$|_/gmu, '')
    .replace(/^(\s*(?:#|!!))[ \t]*/gmu, '$1')
    .replace(/\s+/gu, ' ')
    .trim();
}

/**
 * Appels dans la forme comparée : ceux du script, hors des dix propres, triés ; une ligne par appel.
 * @param script Script de la messe.
 * @param calls Valeurs des appels.
 * @throws Error en français si un appel du script n'a pas de valeur.
 */
export function normalizeOrdinaryCalls(script: string, calls: CallTexts): string {
  const tokens = new Set(script.split('\n').map(readCallToken));
  return [...tokens]
    .filter((token): token is string => token !== null && !Object.hasOwn(PROPER_CALL_SECTIONS, token))
    .sort()
    .map((token) => `${token} ${normalizeOrdinaryText(readCallText(calls, token))}`)
    .join('\n');
}

function readCallText(calls: CallTexts, token: string): string {
  const text = calls.get(token);
  if (text === undefined) throw new Error(`Ordinaire : appel « ${token} » sans valeur.`);
  return text;
}

/**
 * Développe les appels d'un texte, ceux de leurs valeurs compris (`&Ultimaev` rend `$Deo gratias`).
 * @param text Texte à développer, une ligne par appel.
 * @param calls Valeur de chaque appel.
 * @param depth Profondeur, pour refuser un appel qui se cite lui-même.
 */
function expandCalls(text: string, calls: CallTexts, depth = 0): string {
  if (depth > 5) throw new Error('Ordinaire : appels emboîtés sans fin.');
  return text
    .split('\n')
    .map((line) => {
      const token = readCallToken(line);
      return token === null ? line : expandCalls(readCallText(calls, token), calls, depth + 1);
    })
    .join('\n');
}

/**
 * Texte entier d'une messe selon Divinum Officium : le script, chaque appel remplacé par sa valeur.
 * Un appel de la messe l'emporte sur la sortie des propres (Évangile du Jeudi saint, rubriques montrées).
 * @param mass Script et appels de la messe.
 * @param prayers Prières `$Nom` de l'année.
 * @param propers Lignes de la sortie `propers` pour cette messe.
 * @throws Error en français si un appel n'a pas de valeur.
 */
export function expandReferenceOrdinary(
  mass: OrdinaryMassTexts,
  prayers: CallTexts,
  propers: readonly ProperLine[],
): string {
  const sections = new Map(propers.map((line) => [line.section, line.text ?? '']));
  const properTexts = Object.entries(PROPER_CALL_SECTIONS).flatMap(([token, section]) => {
    const text = sections.get(section);
    return text === undefined ? [] : [[token, text] as const];
  });
  return expandCalls(mass.script, new Map([...prayers, ...properTexts, ...mass.calls]));
}

/**
 * Ordinaire dans la forme comparée, la même pour les deux côtés.
 * @param texts Script, appels et texte entier.
 * @throws Error en français si un appel du script n'a pas de valeur.
 */
export function normalizeOrdinary(texts: OrdinaryTexts): ComparableOrdinary {
  return {
    script: normalizeOrdinaryScript(texts.script),
    calls: normalizeOrdinaryCalls(texts.script, texts.calls),
    text: normalizeOrdinaryText(texts.text),
  };
}

/**
 * Ordinaire comparable d'une messe de l'oracle.
 * @param mass Script et appels de la messe.
 * @param prayers Prières `$Nom` de l'année.
 * @param propers Lignes de la sortie `propers` pour cette messe.
 */
export function toComparableOrdinary(
  mass: OrdinaryMassTexts,
  prayers: CallTexts,
  propers: readonly ProperLine[],
): ComparableOrdinary {
  return normalizeOrdinary({
    script: mass.script,
    calls: mass.calls,
    text: expandReferenceOrdinary(mass, prayers, propers),
  });
}

/** Signes gardés avant et après la première différence. */
const EXCERPT_BEFORE = 60;
const EXCERPT_AFTER = 120;

/** Issue d'une unité : statut, et ce qu'on garde de chaque côté. */
export type OrdinaryOutcome = {
  status: UnitStatus;
  referenceValue: ComparableValue;
  vigiliaValue: ComparableValue;
};

function findFirstDifference(left: string, right: string): number {
  const length = Math.min(left.length, right.length);
  let index = 0;
  while (index < length && left[index] === right[index]) index++;
  return index;
}

/** Empreinte du texte entier, puis l'extrait autour de la première différence. */
function describeOrdinaryValue(value: ComparableValue, index: number): ComparableValue {
  if (typeof value !== 'string') return value;
  const excerpt = value.slice(Math.max(0, index - EXCERPT_BEFORE), index + EXCERPT_AFTER);
  return `${computeShortFingerprint(value)} …${excerpt}…`;
}

/**
 * Compare une valeur de l'ordinaire. Un texte fait 20 000 à 70 000 signes : d'un écart, on ne garde que
 * l'empreinte de chaque texte et l'extrait autour de la première différence.
 * @param reference Valeur de Divinum Officium, ou `null` (messe absente).
 * @param vigilia Valeur de Vigilia, ou `null` (messe absente).
 */
export function compareOrdinaryValues(reference: ComparableValue, vigilia: ComparableValue): OrdinaryOutcome {
  if (reference === vigilia) return { status: 'identical', referenceValue: reference, vigiliaValue: vigilia };
  const index =
    typeof reference === 'string' && typeof vigilia === 'string'
      ? findFirstDifference(reference, vigilia)
      : 0;
  return {
    status: 'different',
    referenceValue: describeOrdinaryValue(reference, index),
    vigiliaValue: describeOrdinaryValue(vigilia, index),
  };
}
