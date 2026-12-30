/** Une page à demander pour faire un livre, sur l'un des deux sites qui les portent. Pur. */
import {
  describeKirchenvaterUrl,
  readKirchenvaterPage,
  type KirchenvaterPage,
} from './kirchenvaeter-page.ts';
import type { SourceBlock } from './wikisource-html.ts';
import { describeWikisourceUrl, readWikisourcePage, type WikisourcePage } from './wikisource-page.ts';

export { listDivisions } from './kirchenvaeter-page.ts';

export type BookPage = WikisourcePage | KirchenvaterPage;

export type BookSite = 'wikisource' | 'kirchenvaeter';

/** Où la demander : chaque site a son rythme et sa forme de réponse. */
export const describeRequest = (page: BookPage): { readonly site: BookSite; readonly url: string } =>
  'division' in page
    ? { site: 'kirchenvaeter', url: describeKirchenvaterUrl(page) }
    : { site: 'wikisource', url: describeWikisourceUrl(page) };

/** @throws La réponse n'est pas la page attendue. */
export const readPage = (answer: unknown, page: BookPage): readonly SourceBlock[] =>
  'division' in page ? readKirchenvaterPage(answer, page) : readWikisourcePage(answer, page);
