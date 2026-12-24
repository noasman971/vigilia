/**
 * Lignes de sortie de l'oracle Perl (`perl/liturgy-oracle.pl`), au schéma 2 (ADR 0008, section 8.1).
 *
 * Quatre sorties par année, une ligne JSON par unité :
 * - `horas-<année>.jsonl` : l'office (Laudes), une ligne par date ;
 * - `missa-<année>.jsonl` : la messe, une ligne par date et par messe ;
 * - `propers-<année>.jsonl` : les propres, une ligne par date, messe et section ;
 * - `ordinary-<année>.jsonl` : l'ordinaire, une ligne par date et par messe, au schéma 3 : empreintes
 *   seulement, dont les textes sont donnés à part, une fois (`ordinary-output.ts` les réunit).
 *
 * Les valeurs sont les chaînes brutes de Divinum Officium (fichiers avec « .txt », rangs en texte,
 * couleurs de `liturgical_color`) : la normalisation est l'affaire du comparateur (section 8.5).
 */
import { validateWithSchema } from '@vigilia/content-schema';
import * as z from 'zod';

/**
 * Version du format des lignes, champ `schema` de chaque ligne. Schéma 2 : `isFullText` de la messe,
 * `source.ordoBranch` des propres, clé `winner:Communicantes`. Les parties ajoutées (`Prelude`,
 * `PostMissam`, 23 décembre 2026) gardent ce numéro : deux lignes de plus par messe dans `propers-…`,
 * mêmes champs ; les autres lignes restent identiques à l'octet, et les empreintes des sorties
 * `horas-…` et `missa-…` le prouvent. De même `gloria` et `credo` à `null` pour une messe « Full text »
 * (même jour) : seules ces 62 lignes de `missa-…` changent, et les empreintes par unité le prouvent. Une
 * sortie plus ancienne n'est jamais reprise : le script entre dans la clé de cache.
 */
export const ORACLE_LINE_SCHEMA_VERSION = 2;

/**
 * Version du format des lignes de `ordinary-<année>.jsonl`. Numéro à part : les trois autres sorties
 * gardent le 2, donc leurs octets et leurs empreintes.
 */
export const ORACLE_ORDINARY_SCHEMA_VERSION = 3;

/** Version du format de `transfer-tables.json` (`perl/transfer-tables.pl`). */
export const TRANSFER_TABLES_SCHEMA_VERSION = 1;

/** Sorties de l'oracle, par année. */
export const ORACLE_OUTPUT_KINDS = ['horas', 'missa', 'propers', 'ordinary'] as const;

/** Une sortie de l'oracle : office, messe, propres ou ordinaire. */
export type OracleOutputKind = (typeof ORACLE_OUTPUT_KINDS)[number];

/**
 * Sections des propres, dans l'ordre de l'affichage : les quatorze de l'Ordo (fonctions de
 * `missa/propers.pl`), entre les deux parties que la règle ajoute (`ordo.pl` l. 35-66) : `[Prelude]`
 * avant l'Ordo, `[Post Missam]` après.
 */
export const ORACLE_PROPER_SECTIONS = [
  'Prelude',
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
  'PostMissam',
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
  /**
   * Commémoraisons dites : clé de `%cc`, origine (fichier, `embedded:…`, `vigilia:<fichier>`), code
   * de `setcc`.
   */
  commemorations: z.array(
    z.strictObject({ key: z.string(), source: z.string().nullable(), code: z.number().int().nullable() }),
  ),
  /**
   * Crochets `!*&GloriaM` et `!*&Credo` de l'Ordo, évalués par `specials`. `null` pour une messe « Full
   * text » : `ordo` jette ce que `specials` a rendu, Divinum Officium ne montre donc pas ces valeurs.
   */
  gloria: z.boolean().nullable(),
  credo: z.boolean().nullable(),
  /**
   * Règle « Full text » (`ordo.pl` l. 35-39) : seule la section `[Prelude]` du gagnant est affichée
   * (vendredi et samedi saints). Aucune fonction `&` n'est alors appelée : commémoraisons vides ;
   * Gloria, Credo, préface, Communicantes, Hanc igitur, renvoi et dernier Évangile à `null`.
   */
  isFullText: z.boolean(),
  /**
   * Sections de `Ordo/Prefationes.txt` lues : préface, Communicantes, Hanc igitur (`null` : aucune).
   * `winner:Communicantes` (Communicantes et Hanc igitur) : la règle du gagnant contient
   * « Communicantes », l'Ordo prend sa section `[Communicantes]` (`pr` l. 43-48).
   */
  preface: z.string().nullable(),
  communicantes: z.string().nullable(),
  hancIgitur: z.string().nullable(),
  dismissal: z.enum(ORACLE_DISMISSALS).nullable(),
  /** `Initium`, ou `null` quand `CheckUltimaEv` ôte le dernier Évangile. */
  lastGospel: z.literal('Initium').nullable(),
  coronatio: z.boolean(),
});

/**
 * Branche de l'Ordo qui tient lieu de l'appel de la fonction d'une section des propres :
 * - `winner-communicantes` : section `[Communicantes]` du gagnant (`pr` l. 43-48) ;
 * - `inside-winner-communicantes` : Hanc igitur, compris dans cette section (texte `null`) ;
 * - `skipped-by-check-ultima-ev` : dernier Évangile ôté par `CheckUltimaEv` (texte `null`) ;
 * - `full-text` : règle « Full text », seule `[Prelude]` est affichée (texte `null`) ;
 * - `part-not-requested` : `[Prelude]` ou `[Post Missam]` que la règle ne demande pas (texte `null`).
 */
export const ORACLE_ORDO_BRANCHES = [
  'winner-communicantes',
  'inside-winner-communicantes',
  'skipped-by-check-ultima-ev',
  'full-text',
  'part-not-requested',
] as const;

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
  /**
   * Texte d'avant l'affichage (`resolve_refs` = identité, `setfont` → `<<…>>`) ; `null` quand l'Ordo
   * n'affiche pas la section (`source.ordoBranch`). Une partie ajoutée que la règle demande et que le
   * gagnant n'a pas : texte vide (Divinum Officium n'affiche rien), source `missing`.
   */
  text: z.string().nullable(),
  source: z.strictObject({
    /**
     * Fonction de `missa/propers.pl` de la section (appelée seulement sans `ordoBranch`), ou `ordo`
     * (`missa/ordo.pl`) pour une partie ajoutée.
     */
    function: z.string(),
    items: z.array(itemSourceSchema),
    oratio: oratioSourceSchema.optional(),
    commemorations: z.array(setccTraceSchema).optional(),
    /** Préface, Communicantes, Hanc igitur : section de `Ordo/Prefationes.txt`, ou `winner:Communicantes`. */
    key: z.string().nullable().optional(),
    ordoBranch: z.enum(ORACLE_ORDO_BRANCHES).optional(),
  }),
  error: z.string().nullable(),
});

/** Empreinte d'un texte de l'ordinaire : 16 premiers chiffres du SHA-256 de son UTF-8. */
const textFingerprintSchema = z.string().regex(/^[0-9a-f]{16}$/);
/** Appel d'une ligne de l'Ordo : `$Nom` (prière) ou `&nom` (fonction), points ôtés. */
const callTokenSchema = z.string().regex(/^[$&][^\s.]/);

/** Texte d'une empreinte de l'ordinaire, écrit avant la première ligne qui le cite. */
export const ordinaryDefinitionLineSchema = z.strictObject({
  schema: z.literal(ORACLE_ORDINARY_SCHEMA_VERSION),
  define: textFingerprintSchema,
  text: z.string(),
});

/**
 * Prières `$Nom` de `Ordo/Prayers.txt`, une ligne par sortie, avant les messes : les propres en citent
 * (`$Per Dominum`) que le script d'une messe ne porte pas.
 */
export const ordinaryPrayersLineSchema = z.strictObject({
  schema: z.literal(ORACLE_ORDINARY_SCHEMA_VERSION),
  prayers: z.record(z.string().startsWith('$'), textFingerprintSchema),
});

/** Ordinaire d'une messe : empreintes du script et des appels. */
export const ordinaryMassLineSchema = z.strictObject({
  schema: z.literal(ORACLE_ORDINARY_SCHEMA_VERSION),
  date: isoDateSchema,
  domain: z.literal('missa'),
  massNumber: massNumberSchema,
  winner: z.string(),
  /**
   * Script que `ordo` donne à l'affichage (`ordo.pl` l. 16-69) : lignes de l'Ordo après `specials`, et
   * morceaux de `[Prelude]` et de `[Post Missam]` (coupés sur « _ »). Appels « & » et « $ » non développés.
   */
  script: textFingerprintSchema,
  /**
   * Valeur de chaque appel du script, hors des dix propres (sortie `propers`), plus `&Gloria` et
   * `&DominusVobiscum`, que les propres citent. `&evangelium` seulement avec la règle « Maundi » : seul
   * propre qui change quand les rubriques sont montrées (Mandatum, `pr` l. 1070-1073).
   */
  calls: z.record(callTokenSchema, textFingerprintSchema),
  /** Avec `--final-text` seulement (`npm run test:oracle`) : texte de chaque unité, rendu par `resolve_refs`. */
  finalText: z.array(textFingerprintSchema).optional(),
  error: z.string().nullable(),
});

const ordinaryLineSchema = z.union([
  ordinaryMassLineSchema,
  ordinaryDefinitionLineSchema,
  ordinaryPrayersLineSchema,
]);

/** Ligne de l'office. */
export type OfficeDayLine = z.infer<typeof officeDayLineSchema>;
/** Ligne de la messe. */
export type MassDayLine = z.infer<typeof massDayLineSchema>;
/** Ligne des propres. */
export type ProperLine = z.infer<typeof properLineSchema>;
/** Ligne de l'ordinaire d'une messe (empreintes). */
export type OrdinaryMassLine = z.infer<typeof ordinaryMassLineSchema>;
/** Ligne de la sortie `ordinary` : messe, texte d'une empreinte, ou prières. */
export type OrdinaryOutputLine = z.infer<typeof ordinaryLineSchema>;
/** Une ligne de l'oracle, quelle que soit la sortie. */
export type OracleLine = OfficeDayLine | MassDayLine | ProperLine | OrdinaryOutputLine;

const LINE_SCHEMAS = {
  horas: officeDayLineSchema,
  missa: massDayLineSchema,
  propers: properLineSchema,
  ordinary: ordinaryLineSchema,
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
 * Forme : `2026-01-01|horas`, `2026-01-01|missa:1`, `2026-01-01|propers:1`, `2026-01-01|ordinary:1`.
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
  schema: z.literal(TRANSFER_TABLES_SCHEMA_VERSION),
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
