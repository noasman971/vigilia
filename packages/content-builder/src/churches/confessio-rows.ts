/** Lignes de l'API de Confessio (https://confessio.fr/api/openapi.json) dont Vigilia se sert. */
import * as z from 'zod';

const optionalText = z.string().nullable();

const churchSchema = z.object({
  uuid: z.uuid(),
  name: z.string(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  address: optionalText,
  zipcode: optionalText,
  city: optionalText,
  parish_uuid: z.uuid(),
  is_active: z.boolean(),
});

const parishSchema = z.object({ uuid: z.uuid(), website_uuid: z.uuid().nullable() });

/** Leurs courriels de contact ne sont pas lus : ils n'entrent ni dans le cache ni dans l'app. */
const websiteSchema = z.object({ uuid: z.uuid(), home_url: z.string() });

/** Heure du lieu, sans fuseau : « 2027-01-02T10:30:00 ». */
const localMoment = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/u);

const schedulingSchema = z.object({
  uuid: z.uuid(),
  updated_at: z.string(),
  website_uuid: z.uuid(),
  schedules_by_churches: z.array(
    z.object({ church_uuid: z.uuid(), schedules: z.array(z.object({ explanation: z.string() })) }),
  ),
  events_by_churches: z.array(
    z.object({
      church_uuid: z.uuid(),
      events: z.array(z.object({ start: localMoment, end: localMoment.nullable() })),
    }),
  ),
});

/** Listes de l'API, et la forme de leurs lignes. */
export const CONFESSIO_LISTS = {
  churches: churchSchema,
  parishes: parishSchema,
  websites: websiteSchema,
  schedulings: schedulingSchema,
} as const;

export type ConfessioListName = keyof typeof CONFESSIO_LISTS;
export type ConfessioRows = {
  readonly [Name in ConfessioListName]: readonly z.infer<(typeof CONFESSIO_LISTS)[Name]>[];
};
export type ConfessioChurch = ConfessioRows['churches'][number];
export type ConfessioScheduling = ConfessioRows['schedulings'][number];

/** Lignes bien formées d'une page, sans les champs inutiles, et le nombre de celles qui ont été laissées. */
export function readRows<Name extends ConfessioListName>(
  name: Name,
  page: unknown,
): { readonly rows: ConfessioRows[Name]; readonly ignored: number } {
  if (!Array.isArray(page)) throw new Error(`Confessio, ${name} : une liste était attendue.`);
  const results = page.map((row) => CONFESSIO_LISTS[name].safeParse(row));
  const rows = results.flatMap((result) => (result.success ? [result.data] : []));
  return { rows: rows as unknown as ConfessioRows[Name], ignored: results.length - rows.length };
}
