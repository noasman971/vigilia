/**
 * Lignes de l'oracle des heures (`perl/hours-oracle.pl`), au schéma 4, et leur lecteur.
 *
 * Un même psaume revient chaque semaine : la sortie ne répète pas les textes. Deux sortes de lignes :
 *
 * - définition : le texte d'une empreinte, une seule fois, avant la première ligne qui la cite ;
 * - heure : l'état après `precedence`, les mémoires dites, ce que rend chaque fonction de Divinum
 *   Officium (`content`), et l'heure entière découpée sur ses étiquettes (`sections`).
 *
 * Le lecteur suit le fichier dans l'ordre, contrôle chaque empreinte contre son texte, refuse une
 * empreinte sans définition, et rend des heures dont les empreintes sont remplacées par les textes.
 */
import { validateWithSchema } from '@vigilia/content-schema';
import * as z from 'zod';
import { computeShortFingerprint } from './ordinary-output.ts';

/** Version du format des lignes de `hours-<mois>.jsonl`. Les sorties du calendrier gardent 2 et 3. */
export const ORACLE_HOURS_SCHEMA_VERSION = 4;

/** Heures, dans l'ordre du jour, sous leur nom dans Divinum Officium (`$hora`). */
export const ORACLE_HOUR_NAMES = [
  'Matutinum',
  'Laudes',
  'Prima',
  'Tertia',
  'Sexta',
  'Nona',
  'Vespera',
  'Completorium',
] as const;

/** Nom d'une heure dans Divinum Officium. */
export type OracleHourName = (typeof ORACLE_HOUR_NAMES)[number];

/**
 * D'où viennent l'ordre des parties et les lignes fixes : gabarit de Divinum Officium (`Ordinarium/*.txt`), ou
 * échafaudage du script, qui n'en est pas un.
 */
export const HOURS_TEMPLATE_STATES = ['scaffold', 'divinum-officium'] as const;

/** Origine du gabarit d'une heure. */
export type HoursTemplateState = (typeof HOURS_TEMPLATE_STATES)[number];

/** Parties d'une heure dites au plus une fois : un texte, ou `null` si la fonction n'a rien rendu. */
export const HOUR_TEXT_PARTS = [
  'invitatory',
  'hymn',
  'versicle',
  'psalmody',
  'chapter',
  'versicleInPlaceOfChapter',
  'shortResponsory',
  'canticle',
  'collect',
  'commonConclusion',
  'martyrology',
  'shortLesson',
  'finalAntiphon',
] as const;

/** Partie dite au plus une fois. */
export type HourTextPart = (typeof HOUR_TEXT_PARTS)[number];

/** Parties en liste (vide : non dites). */
export const HOUR_LIST_PARTS = ['absolutions', 'benedictions', 'preces'] as const;

/** Partie en liste. */
export type HourListPart = (typeof HOUR_LIST_PARTS)[number];

/** Un nocturne : antiennes et psaumes (« &psalm(n) »), puis verset. */
export type OracleNocturn = { readonly psalmody: string | null; readonly versicle: string | null };

/** Une leçon de Matines, avant sa mise en forme. */
export type OracleLesson = {
  readonly number: number;
  readonly lesson: string | null;
  readonly responsory: string | null;
  readonly hasTeDeum: boolean;
};

/** Ce que rend chaque fonction de Divinum Officium pour une heure (textes d'avant l'affichage). */
export type OracleHourContent = Readonly<Record<HourTextPart, string | null>> &
  Readonly<Record<HourListPart, readonly string[]>> & {
    readonly nocturns: readonly OracleNocturn[];
    readonly lessons: readonly OracleLesson[];
  };

/** Mémoire dite : clé de tri de `%cc`, origine (`commemoration-key.ts`), texte. */
export type OracleHourCommemoration = {
  readonly key: string;
  readonly source: string;
  readonly text: string | null;
};

/** Section du script, d'une étiquette « # » à la suivante. */
export type OracleHourSection = {
  readonly label: string;
  /** Renseignement que Divinum Officium met entre accolades après l'étiquette, ou `null`. */
  readonly comment: string | null;
  /** Lignes d'avant l'affichage ; `null` si elles sont toutes vides. */
  readonly script: string | null;
  /** Texte affiché, sans HTML ; `null` si rien ne l'est. */
  readonly display: string | null;
  /** Appels « $ » et « & » développés, dans l'ordre. */
  readonly calls: readonly { readonly call: string; readonly text: string | null }[];
};

const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/u);
const fingerprintSchema = z.string().regex(/^[0-9a-f]{16}$/u);
const textSchema = fingerprintSchema.nullable();
const sideSchema = z.number().int().min(1).max(3);

/** État après `precedence`, avant `specials`. */
const stateSchema = z.strictObject({
  winner: z.string(),
  rank: z.string().nullable(),
  rankLine: z.string().nullable(),
  title: z.string().nullable(),
  classLabel: z.string().nullable(),
  /** Couleur d'affichage tirée du titre (`liturgical_color`). */
  color: z.string(),
  commune: z.string().nullable(),
  communeType: z.string().nullable(),
  week: z.string(),
  temporal: z.string(),
  dayOfWeek: z.number().int().min(0).max(6),
  /** Semaine du mois (`$monthday`, « 102-0 »), d'août à décembre ; `null` sinon. */
  monthWeek: z
    .string()
    .regex(/^\d{3}-\d$/u)
    .nullable(),
  /** 1 : Ires Vêpres et leurs Complies ; 3 : IIes ; 2 : de Matines à None. */
  side: sideSchema,
  /** Autre office de la concurrence (`$cwinner`), ou `null`. */
  concurrent: z.string().nullable(),
  /** Côté de l'autre office (`$cvespera`) ; 0 : aucun. */
  concurrentSide: z.number().int().min(0).max(3).nullable(),
  /** Office commémoré par l'occurrence (`$commemoratio`), ou `null`. */
  commemorated: z.string().nullable(),
  /** Fichier de l'Écriture courante (`$scriptura`), ou `null`. */
  scripture: z.string().nullable(),
  laudesScheme: z.number().int().min(1).max(2),
  duplex: z.number().int().nullable(),
  rule: z.array(z.string()),
});

/** État d'une heure. */
export type OracleHourState = z.infer<typeof stateSchema>;

const contentSchema = z.strictObject({
  ...(Object.fromEntries(HOUR_TEXT_PARTS.map((part) => [part, textSchema])) as Record<
    HourTextPart,
    typeof textSchema
  >),
  absolutions: z.array(fingerprintSchema),
  benedictions: z.array(fingerprintSchema),
  preces: z.array(fingerprintSchema),
  nocturns: z.array(z.strictObject({ psalmody: textSchema, versicle: textSchema })),
  lessons: z.array(
    z.strictObject({
      number: z.number().int().positive(),
      lesson: textSchema,
      responsory: textSchema,
      hasTeDeum: z.boolean(),
    }),
  ),
});

const sectionSchema = z.strictObject({
  label: z.string(),
  comment: z.string().nullable(),
  script: textSchema,
  display: textSchema,
  calls: z.array(z.strictObject({ call: z.string().regex(/^[$&]/u), text: textSchema })),
});

const commemorationSchema = z.strictObject({ key: z.string(), source: z.string(), text: textSchema });

/** Ligne d'une heure : textes donnés par leur empreinte. */
export const oracleHourLineSchema = z.strictObject({
  schema: z.literal(ORACLE_HOURS_SCHEMA_VERSION),
  date: isoDateSchema,
  hour: z.enum(ORACLE_HOUR_NAMES),
  template: z.enum(HOURS_TEMPLATE_STATES),
  /**
   * Le gagnant a une section « Special <Heure> », qui remplace tout le gabarit (triduum, défunts) : les
   * fonctions ne sont pas appelées, seul `sections` dit l'heure.
   */
  isSpecial: z.boolean(),
  state: stateSchema,
  /** Mémoires dites, dans l'ordre ; `null` si `oratio` n'est pas appelée. */
  commemorations: z.array(commemorationSchema).nullable(),
  content: contentSchema,
  sections: z.array(sectionSchema),
  error: z.string().nullable(),
});

/** Ligne de définition : le texte d'une empreinte. */
export const oracleHoursDefinitionSchema = z.strictObject({
  schema: z.literal(ORACLE_HOURS_SCHEMA_VERSION),
  define: fingerprintSchema,
  text: z.string(),
});

/** Ligne d'une heure, telle que le script l'écrit (empreintes). */
export type OracleHourLine = z.infer<typeof oracleHourLineSchema>;
/** Ligne de définition. */
export type OracleHoursDefinition = z.infer<typeof oracleHoursDefinitionSchema>;

/** Une heure selon Divinum Officium, textes retrouvés. */
export type OracleHour = {
  readonly date: string;
  readonly hour: OracleHourName;
  readonly template: HoursTemplateState;
  readonly isSpecial: boolean;
  readonly state: OracleHourState;
  readonly commemorations: readonly OracleHourCommemoration[] | null;
  readonly content: OracleHourContent;
  readonly sections: readonly OracleHourSection[];
  readonly error: string | null;
};

/** Lecteur d'une sortie, ligne après ligne. */
export type HoursLineReader = {
  /**
   * Lit la ligne suivante du fichier.
   * @returns L'heure, ou `null` pour une définition.
   * @throws Error en français : ligne invalide, empreinte fausse, ou citée avant sa définition.
   */
  readLine(line: string): OracleHour | null;
};

function parseLine(line: string): OracleHourLine | OracleHoursDefinition {
  let value: unknown;
  try {
    value = JSON.parse(line);
  } catch {
    throw new Error(`Ligne de l'oracle des heures : JSON illisible (${line.slice(0, 80)}).`);
  }
  const isDefinition = typeof value === 'object' && value !== null && 'define' in value;
  const result = isDefinition
    ? validateWithSchema(oracleHoursDefinitionSchema, value)
    : validateWithSchema(oracleHourLineSchema, value);
  if (!result.success) {
    throw new Error(`Ligne de l'oracle des heures invalide :\n- ${result.problems.join('\n- ')}`);
  }
  return result.data;
}

type FindText = <Value extends string | null>(fingerprint: Value) => Value;

function resolveContent(content: OracleHourLine['content'], findText: FindText): OracleHourContent {
  const texts = Object.fromEntries(HOUR_TEXT_PARTS.map((part) => [part, findText(content[part])]));
  return {
    ...(texts as Record<HourTextPart, string | null>),
    absolutions: content.absolutions.map((text) => findText(text)),
    benedictions: content.benedictions.map((text) => findText(text)),
    preces: content.preces.map((text) => findText(text)),
    nocturns: content.nocturns.map(({ psalmody, versicle }) => ({
      psalmody: findText(psalmody),
      versicle: findText(versicle),
    })),
    lessons: content.lessons.map((lesson) => ({
      ...lesson,
      lesson: findText(lesson.lesson),
      responsory: findText(lesson.responsory),
    })),
  };
}

function resolveHour(line: OracleHourLine, findText: FindText): OracleHour {
  const { date, hour, template, isSpecial, state, error } = line;
  return {
    date,
    hour,
    template,
    isSpecial,
    state,
    error,
    commemorations: line.commemorations?.map((item) => ({ ...item, text: findText(item.text) })) ?? null,
    content: resolveContent(line.content, findText),
    sections: line.sections.map((section) => ({
      ...section,
      script: findText(section.script),
      display: findText(section.display),
      calls: section.calls.map(({ call, text }) => ({ call, text: findText(text) })),
    })),
  };
}

/** Crée le lecteur d'une sortie `hours-<mois>.jsonl`. */
export function createHoursLineReader(): HoursLineReader {
  const texts = new Map<string, string>();
  const findText = (<Value extends string | null>(fingerprint: Value) => {
    if (fingerprint === null) return null;
    const text = texts.get(fingerprint);
    if (text === undefined) {
      throw new Error(`Oracle des heures : empreinte ${fingerprint} citée avant sa définition.`);
    }
    return text;
  }) as FindText;
  return {
    readLine(source) {
      const line = parseLine(source);
      if (!('define' in line)) return resolveHour(line, findText);
      if (computeShortFingerprint(line.text) !== line.define) {
        throw new Error(`Oracle des heures : ${line.define} n'est pas l'empreinte de son texte.`);
      }
      texts.set(line.define, line.text);
      return null;
    },
  };
}
