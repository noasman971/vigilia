// Appels de l'Ordo, d'après missa/propers.pl de Divinum Officium (`Gloria` l. 836-855, `Vidiaquam`
// l. 905-915, `communicantes` et `hancigitur` l. 1161-1192, `DominusVobiscum` l. 1229-1235, `itemissaest`
// l. 1244-1261, `Communio_Populi` et `Ultimaev` l. 1268-1334) et LanguageTextTools.pm (`prayer`
// l. 152-167) (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence :
// THIRD_PARTY_LICENSES.md.
/**
 * Valeur des appels « $Nom » (prière de `Ordo/Prayers`) et « &nom » (fonction), dans l'Ordo, les propres et
 * les parties ajoutées (`docs/messe.md`, « Ordinaire de la messe »). Préface, inserts du canon, renvoi et
 * dernier Évangile suivent le plan. Un texte absent est dit absent, jamais remplacé.
 */
import { describeMissingTarget, type ReferenceTarget } from '../../text/kept-references.ts';
import { readSection } from '../../text/text-resolution.ts';
import type { ComposedSection, ProperSection } from '../compose-mass.ts';
import type { MassDismissal } from '../dismissal.ts';
import { PRAYERS_FILE } from '../mass-texts.ts';
import { PREFATIONES_FILE } from '../preface.ts';
import { describeWholeSources, isolateSources, type OrdinaryContext } from './ordinary-context.ts';
import { createOmission } from './ordinary-omissions.ts';
import type { MassOmission, MassTextPiece, PieceSource } from './ordinary-types.ts';

/** Valeur d'un appel, telle que DO la rend : elle peut contenir d'autres appels. */
export type CallText = Pick<MassTextPiece, 'nature' | 'parentheses'> & {
  /** Vide si l'appel ne donne rien ce jour-là. */
  readonly text: string;
  readonly sources: readonly PieceSource[];
  /** Ce qui n'est pas dit à cette place, ou `null`. */
  readonly omission: MassOmission | null;
};

/** Contexte des appels : la messe, et ses propres composés. */
export type CallContext = OrdinaryContext & { readonly propers: readonly ComposedSection[] };

/** Fonctions qui rendent une section des propres. */
export const PROPER_CALLS: ReadonlyMap<string, ProperSection> = new Map([
  ['&introitus', 'Introitus'],
  ['&collect', 'Oratio'],
  ['&lectio', 'Lectio'],
  ['&graduale', 'Graduale'],
  ['&evangelium', 'Evangelium'],
  ['&offertorium', 'Offertorium'],
  ['&secreta', 'Secreta'],
  ['&prefatio', 'Prefatio'],
  ['&communio', 'Communio'],
  ['&postcommunio', 'Postcommunio'],
]);

const NOTHING: CallText = {
  text: '',
  nature: 'ordinary',
  parentheses: 'rubric',
  sources: [],
  omission: null,
};

/** Section de l'ordinaire, entière, ou la marque de son absence. */
function readOrdinarySection(context: OrdinaryContext, target: ReferenceTarget): CallText {
  const reader = isolateSources(context.reader);
  const text = readSection(reader, target.file, target.section);
  if (text === null) return { ...NOTHING, text: describeMissingTarget(target) };
  return { ...NOTHING, text: text.trimEnd(), sources: describeWholeSources(reader.sources) };
}

const readPrayer = (context: OrdinaryContext, section: string): CallText =>
  readOrdinarySection(context, { file: PRAYERS_FILE, section });

/** Gloria Patri : « Réquiem ætérnam » aux défunts, rien au temps de la Passion. */
function readGloriaPatri(context: OrdinaryContext): CallText {
  if (/defunct|C9/i.test(context.rule)) return readPrayer(context, 'Requiem');
  if (!context.isPassiontide) return readPrayer(context, 'Gloria');
  return { ...NOTHING, omission: createOmission('gloria-patri', 'passiontide') };
}

/** « Dóminus vobíscum » de la collecte : le propre le dit après les leçons, si la règle en a (`LectioL`). */
function readDominusVobiscum(context: OrdinaryContext): CallText {
  if (!/LectioL/.test(context.rule)) return readPrayer(context, 'Dominus vobiscum');
  return { ...NOTHING, omission: createOmission('dominus-vobiscum', 'ember-lessons') };
}

/** Insert du canon choisi par le plan : propre au jour, sauf le Communicantes commun. */
function readCanonInsert(context: OrdinaryContext, key: string | null): CallText {
  if (key === null) return NOTHING;
  const read = readOrdinarySection(context, { file: PREFATIONES_FILE, section: key });
  return { ...read, nature: /^C-common/.test(key) ? 'ordinary' : 'proper' };
}

/** Première ligne de chaque renvoi dans `[IteMissa]` : le verset, puis sa réponse. */
const DISMISSAL_LINES: Readonly<Record<MassDismissal, number>> = {
  ite: 1,
  'ite-alleluia': 3,
  benedicamus: 5,
  requiescant: 7,
};

function readDismissal(context: OrdinaryContext): CallText {
  const { dismissal } = context.mass;
  if (dismissal === null) return NOTHING;
  const read = readPrayer(context, 'IteMissa');
  if (read.sources.length === 0) return read;
  const first = DISMISSAL_LINES[dismissal];
  const text = read.text
    .split('\n')
    .slice(first - 1, first + 1)
    .join('\n');
  return { ...read, text, sources: read.sources.map((source) => ({ ...source, lines: [first, first + 1] })) };
}

/**
 * Dernier Évangile : celui de S. Jean, avec ses répons. L'option `proper` de `palmSundayLastGospel` en
 * demande un autre, qu'aucun texte de la base ne donne sous ce nom : il est dit absent.
 */
function readLastGospel(context: OrdinaryContext): CallText {
  const { lastGospel, file } = context.mass;
  if (lastGospel === null) return NOTHING;
  const section = 'Ultima Evangelium';
  if (lastGospel === 'Proprium')
    return { ...NOTHING, nature: 'proper', text: describeMissingTarget({ file: file ?? '', section }) };
  const read = readPrayer(context, section);
  if (read.sources.length === 0) return read;
  return { ...read, text: `${read.text.replace('\n', () => '\n$Gloria tibi\n')}\n$Deo gratias` };
}

/** Fonctions de l'Ordo, hors des dix propres. */
const FUNCTION_CALLS: ReadonlyMap<string, (context: OrdinaryContext) => CallText> = new Map([
  ['&Gloria', readGloriaPatri],
  ['&DominusVobiscum', readDominusVobiscum],
  ['&communicantes', (context) => readCanonInsert(context, context.mass.communicantes)],
  ['&hancigitur', (context) => readCanonInsert(context, context.mass.hancIgitur)],
  ['&itemissaest', readDismissal],
  ['&Ultimaev', readLastGospel],
  // Aspersion : chantée un dimanche avant la messe solennelle ; DO ne la montre pas à la messe basse.
  ['&Vidiaquam', () => NOTHING],
  // Un lien vers `Ordo/Communio` chez DO, pas un texte (décision `communionOfTheFaithful`).
  [
    '&Communio_Populi',
    () => ({ ...NOTHING, omission: createOmission('communion-of-the-faithful', 'linked-text') }),
  ],
]);

/** Fonctions que le moteur sait développer, propres compris. */
export const ORDINARY_CALL_NAMES: readonly string[] = [...PROPER_CALLS.keys(), ...FUNCTION_CALLS.keys()];

/**
 * Valeur d'un appel.
 * @param context Messe et ses propres.
 * @param token Appel (« $Per Dominum », « &collect »), points ôtés.
 */
export function readCallText(context: CallContext, token: string): CallText {
  const name = token.slice(1).trim();
  if (token.startsWith('$')) return readPrayer(context, name);
  const section = PROPER_CALLS.get(token);
  if (section === undefined)
    return FUNCTION_CALLS.get(token)?.(context) ?? { ...NOTHING, text: `⟦manquant ${token}⟧` };
  const proper = context.propers.find((candidate) => candidate.section === section);
  return {
    text: proper?.text ?? '',
    nature: 'proper',
    parentheses: 'said',
    sources: describeWholeSources(proper?.sources ?? []),
    omission: null,
  };
}
