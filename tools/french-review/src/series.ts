/**
 * Série de textes à relire : `content/private/relecture/<nom>/textes.json`.
 *
 * Elle dit quel texte latin chaque français rend. Le latin n'y est pas : il se lit dans la base publique.
 */
import * as z from 'zod';
import { TEXT_DOMAINS, validateWithSchema } from '@vigilia/content-schema';

const name = () => z.string().trim().min(1);

/** Un texte absent s'écrit `null`. Un texte vide n'a rien à relire : il est absent lui aussi. */
const french = z.union([z.string(), z.null()]).transform((text) => (text?.trim() ? text : null));

const seriesTextSchema = z.strictObject({
  domain: z.enum(TEXT_DOMAINS),
  file: name(),
  section: name(),
  /** Condition de la variante, telle que la base l'écrit ; vide pour le texte de tous les jours. */
  condition: z.string().default(''),
  /** Titre montré au relecteur ; sinon, la section et son fichier. */
  title: name().optional(),
  /** Page du livre d'où vient le français. */
  page: name().optional(),
  french,
});

const reviewSeriesSchema = z.strictObject({
  title: name(),
  /** Fiche du français, dans `content/sources/`. */
  sourceId: name(),
  texts: z.array(seriesTextSchema).min(1),
});

/** Un français, et la place de son latin dans la base. */
export type SeriesText = z.output<typeof seriesTextSchema>;
export type ReviewSeries = z.output<typeof reviewSeriesSchema>;

/** Place d'un texte dans la base. */
export type TextPlace = Pick<SeriesText, 'domain' | 'file' | 'section' | 'condition'>;

/** Clé d'un texte, sans ambiguïté : un nom de section contient des espaces. */
export const keyOfText = ({ domain, file, section, condition }: TextPlace): string =>
  JSON.stringify([domain, file, section, condition]);

/** Place d'un texte, écrite pour une personne. */
export const describePlace = ({ domain, file, section, condition }: TextPlace): string =>
  `${domain} ${file} [${section}]${condition === '' ? '' : ` (${condition})`}`;

function refuseTwice(texts: readonly SeriesText[]): void {
  const seen = new Set<string>();
  for (const text of texts) {
    const key = keyOfText(text);
    if (seen.has(key)) throw new Error(`Texte présent deux fois dans la série : ${describePlace(text)}.`);
    seen.add(key);
  }
}

/** Analyse un JSON, avec une erreur en français. */
export function parseJson(json: string, label: string): unknown {
  try {
    return JSON.parse(json);
  } catch (cause) {
    throw new Error(`${label} illisible : ce n'est pas du JSON.`, { cause });
  }
}

/**
 * Lit une série.
 * @param json Contenu de `textes.json`.
 * @throws Error en français, qui nomme chaque champ fautif.
 */
export function readSeries(json: string): ReviewSeries {
  const result = validateWithSchema(reviewSeriesSchema, parseJson(json, 'Série'));
  if (!result.success) throw new Error(`Série refusée :\n- ${result.problems.join('\n- ')}`);
  refuseTwice(result.data.texts);
  return result.data;
}
