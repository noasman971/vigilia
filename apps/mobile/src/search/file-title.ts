/** Titre latin d'un fichier de la base : [Officium], sinon le premier champ de [Rank]. Pur. */
import type { CalendarData } from '@vigilia/content-schema';

export function readFileTitle(
  data: CalendarData,
  { domain, file }: { readonly domain: 'missa' | 'horas'; readonly file: string },
): string | null {
  const sections = data.headers.get(`${domain}:${file}`)?.sections;
  const rank = sections?.get('Rank')?.[0]?.text.split(';;')[0];
  const title = (sections?.get('Officium')?.[0]?.text ?? rank ?? '').trim();
  return title === '' ? null : title;
}
