/** Une page à demander pour faire un livre, sur l'un des quatre sites qui les portent. Pur. */
import { describeArchiveUrl, readArchiveVolume, type ArchiveVolume } from './archive-page.ts';
import { describeGutenbergUrl, readGutenbergPage, type GutenbergPage } from './gutenberg-page.ts';
import {
  describeKirchenvaterUrl,
  readKirchenvaterPage,
  type KirchenvaterPage,
} from './kirchenvaeter-page.ts';
import type { SourceBlock } from './wikisource-html.ts';
import {
  describeVolumeUrl,
  describeWikisourceUrl,
  readWikisourcePage,
  readWikisourceVolume,
  type WikisourcePage,
  type WikisourceVolume,
} from './wikisource-page.ts';

export { listDivisions } from './kirchenvaeter-page.ts';

export type BookPage = WikisourcePage | WikisourceVolume | KirchenvaterPage | GutenbergPage | ArchiveVolume;

export type BookSite = 'wikisource' | 'kirchenvaeter' | 'gutenberg' | 'archive';

/** Où la demander : chaque site a son rythme et sa forme de réponse. */
export function describeRequest(page: BookPage): { readonly site: BookSite; readonly url: string } {
  if ('division' in page) return { site: 'kirchenvaeter', url: describeKirchenvaterUrl(page) };
  if ('ebook' in page) return { site: 'gutenberg', url: describeGutenbergUrl(page) };
  if ('item' in page) return { site: 'archive', url: describeArchiveUrl(page) };
  if ('volume' in page) return { site: 'wikisource', url: describeVolumeUrl(page) };
  return { site: 'wikisource', url: describeWikisourceUrl(page) };
}

/** @throws La réponse n'est pas la page attendue. */
export function readPage(answer: unknown, page: BookPage): readonly SourceBlock[] {
  if ('division' in page) return readKirchenvaterPage(answer, page);
  if ('ebook' in page) return readGutenbergPage(answer, page);
  if ('item' in page) return readArchiveVolume(answer, page);
  if ('volume' in page) return readWikisourceVolume(answer, page);
  return readWikisourcePage(answer, page);
}
