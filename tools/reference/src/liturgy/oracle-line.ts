/**
 * Lignes de sortie de l'oracle Perl (`perl/liturgy-oracle.pl`), au schéma 1 (ADR 0008, section 8.1).
 *
 * Trois sorties par année, une ligne JSON par unité :
 * - `horas-<année>.jsonl` : l'office (Laudes), une ligne par date ;
 * - `missa-<année>.jsonl` : la messe, une ligne par date et par messe ;
 * - `propers-<année>.jsonl` : les propres, une ligne par date, messe et section.
 *
 * Les valeurs sont les chaînes brutes de Divinum Officium (fichiers avec « .txt », rangs en texte,
 * couleurs de `liturgical_color`) : la normalisation est l'affaire du comparateur (section 8.5).
 */
import { validateWithSchema } from '@vigilia/content-schema';
import * as z from 'zod';

/** Version du format des lignes, champ `schema` de chaque ligne. */
export const ORACLE_LINE_SCHEMA_VERSION = 1;

/** Sorties de l'oracle, par année. */
export const ORACLE_OUTPUT_KINDS = ['horas', 'missa', 'propers'] as const;

/** Une sortie de l'oracle : office, messe ou propres. */
export type OracleOutputKind = (typeof ORACLE_OUTPUT_KINDS)[number];

/** Sections des propres, dans l'ordre de l'affichage (fonctions de `missa/propers.pl`). */
export const ORACLE_PROPER_SECTIONS = [
  'Introitus',
  'Oratio',
  'Lectio',
  'Graduale',
  'Evangelium',
  'Offertorium',
  'Secreta',
  'Prefatio',
  'Communicantes',
  'HancIgitur',
  'Communio',
  'Postcommunio',
  'IteMissa',
  'UltimaEvangelium',
] as const;

/** Renvoi de la messe, d'après les deux lignes que rend `itemissaest` (`pr` l. 1244-1261). */
export const ORACLE_DISMISSALS = ['ite', 'ite-alleluia', 'benedicamus', 'requiescant'] as const;

const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const massNumberSchema = z.number().int().positive();

/** Champs lus après `precedence`, communs à l'office et à la messe. */
const dayFields = {
  schema: z.literal(ORACLE_LINE_SCHEMA_VERSION),
  date: isoDateSchema,
  winner: z.string(),
  rank: z.string().nullable(),
  rankLine: z.string().nullable(),
  classLabel: z.string().nullable(),
  title: z.string().nullable(),
  color: z.string(),
  commune: z.string().nullable(),
  communeType: z.string().nullable(),
  week: z.string(),
  temporal: z.string(),
  dayOfWeek: z.number().int().min(0).max(6),
  rule: z.array(z.string()),
  error: z.string().nullable(),
};

/** Une ligne de l'office : Laudes d'une date. */
export const officeDayLineSchema = z.strictObject({
  ...dayFields,
  domain: z.literal('horas'),
  massNumber: z.null(),
  /** Commémoraisons dites, dans l'ordre : clé de `%cc` et origine (`getcommemoratio:…`, `embedded:…`). */
  commemorations: z.array(z.strictObject({ key: z.string(), source: z.string() })),
});

/** Une ligne de la messe : une messe d'une date. */
export const massDayLineSchema = z.strictObject({
  ...dayFields,
  domain: z.literal('missa'),
  massNumber: massNumberSchema,
  massCount: massNumberSchema,
  massChoice: z.string().nullable(),
  /** Commémoraisons dites : clé de `%cc`, origine (fichier, `embedded:…`, `vigilia`), code de `setcc`. */
  commemorations: z.array(
    z.strictObject({ key: z.string(), source: z.string().nullable(), code: z.number().int().nullable() }),
  ),
  gloria: z.boolean(),
  credo: z.boolean(),
  /** Sections de `Ordo/Prefationes.txt` lues : préface, Communicantes, Hanc igitur (`null` : commun). */
  preface: z.string().nullable(),
  communicantes: z.string().nullable(),
  hancIgitur: z.string().nullable(),
  dismissal: z.enum(ORACLE_DISMISSALS).nullable(),
  /** `Initium`, ou `null` quand `CheckUltimaEv` ôte le dernier Évangile. */
  lastGospel: z.literal('Initium').nullable(),
  coronatio: z.boolean(),
});

/** Appel de `getitem` : branche suivie, fichier et section lus. */
const itemSourceSchema = z.strictObject({
  type: z.string(),
  branch: z.enum(['winner', 'commune', 'dominica', 'missing']),
  file: z.string().nullable(),
  section: z.string(),
});

/** Oraison du jour : branche suivie par `oratio` (`pr` l. 175-211). */
const oratioSourceSchema = z.strictObject({
  branch: z.enum(['winner', 'oratio-dominica', 'commune', 'papal', 'dominica', 'missing']),
  file: z.string().nullable(),
  section: z.string(),
});

/** Appel de `setcc` pendant la section : code, origine, clé gardée ou refusée par la limite. */
const setccTraceSchema = z.strictObject({ code: z.number().int(), source: z.string(), isKept: z.boolean() });

/** Une ligne des propres : une section d'une messe. */
export const properLineSchema = z.strictObject({
  schema: z.literal(ORACLE_LINE_SCHEMA_VERSION),
  date: isoDateSchema,
  domain: z.literal('missa'),
  massNumber: massNumberSchema,
  section: z.enum(ORACLE_PROPER_SECTIONS),
  winner: z.string(),
  /** Texte d'avant l'affichage (`resolve_refs` = identité, `setfont` → `<<…>>`). */
  text: z.string().nullable(),
  source: z.strictObject({
    function: z.string(),
    items: z.array(itemSourceSchema),
    oratio: oratioSourceSchema.optional(),
    commemorations: z.array(setccTraceSchema).optional(),
    key: z.string().nullable().optional(),
  }),
  error: z.string().nullable(),
});

/** Ligne de l'office. */
export type OfficeDayLine = z.infer<typeof officeDayLineSchema>;
/** Ligne de la messe. */
export type MassDayLine = z.infer<typeof massDayLineSchema>;
/** Ligne des propres. */
export type ProperLine = z.infer<typeof properLineSchema>;
/** Une ligne de l'oracle, quelle que soit la sortie. */
export type OracleLine = OfficeDayLine | MassDayLine | ProperLine;

const LINE_SCHEMAS = {
  horas: officeDayLineSchema,
  missa: massDayLineSchema,
  propers: properLineSchema,
} as const;

/**
 * Lit et valide une ligne de l'oracle.
 * @param text Ligne JSON, sans saut de ligne.
 * @param kind Sortie d'où vient la ligne.
 * @throws Error en français si la ligne n'est pas du JSON ou ne suit pas le schéma (sans citer de texte).
 */
export function parseOracleLine(text: string, kind: OracleOutputKind): OracleLine {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error(`Ligne de l'oracle (${kind}) : JSON illisible.`);
  }
  const result = validateWithSchema<OracleLine>(LINE_SCHEMAS[kind], value);
  if (!result.success)
    throw new Error(`Ligne de l'oracle (${kind}) invalide :\n- ${result.problems.join('\n- ')}`);
  return result.data;
}

/**
 * Unité d'une ligne pour les empreintes par ligne (ADR 0008, section 8.9) : date, sortie et messe.
 * Les sections des propres d'une messe forment une seule unité.
 * Forme : `2026-01-01|horas`, `2026-01-01|missa:1`, `2026-01-01|propers:1`.
 * @param line Date et numéro de messe de la ligne (`null` pour l'office).
 * @param kind Sortie d'où vient la ligne.
 */
export function describeOracleUnit(
  line: { date: string; massNumber: number | null },
  kind: OracleOutputKind,
): string {
  return line.massNumber === null ? `${line.date}|${kind}` : `${line.date}|${kind}:${line.massNumber}`;
}

/** Une table de transfert : date de Pâques (« MM-JJ »), année bissextile ou non, lignes gardées pour 1960. */
const transferTableSchema = z.strictObject({
  easter: z.string().regex(/^\d{2}-\d{2}$/),
  isLeapYear: z.boolean(),
  /** Première année de 1583 à 9999 qui donne ce couple : celle dont `load_transfers` a lu la table. */
  sampleYear: z.number().int(),
  /** Clé lue par `transfered` (« MM-JJ », fichier…) → valeur de la ligne. */
  entries: z.record(z.string(), z.string()),
});

/** Sortie de `perl/transfer-tables.pl` : `transfer-tables.json`. */
export const transferTablesFileSchema = z.strictObject({
  schema: z.literal(ORACLE_LINE_SCHEMA_VERSION),
  version: z.string(),
  type: z.literal('Transfer'),
  tables: z.array(transferTableSchema),
});

/** Contenu de `transfer-tables.json`. */
export type TransferTablesFile = z.infer<typeof transferTablesFileSchema>;

/**
 * Lit et valide la sortie de `transfer-tables.pl`.
 * @param text JSON rendu par le script.
 * @throws Error en français si le JSON est illisible ou ne suit pas le schéma.
 */
export function parseTransferTables(text: string): TransferTablesFile {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error('Tables de transfert : JSON illisible.');
  }
  const result = validateWithSchema(transferTablesFileSchema, value);
  if (!result.success) throw new Error(`Tables de transfert invalides :\n- ${result.problems.join('\n- ')}`);
  return result.data;
}
