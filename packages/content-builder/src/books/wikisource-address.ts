/** Adresses d'un livre de Wikisource : sa page, et l'historique qui nomme ceux qui l'ont transcrit (CC BY-SA 4.0). Pur. */
import type { BookDocument } from '@vigilia/content-schema';

const SITE = 'https://fr.wikisource.org';

const describeHistory = (page: string): string =>
  `${SITE}/w/index.php?${new URLSearchParams({ title: page, action: 'history' }).toString()}`;

/**
 * @param page Page du livre, ou table de ses pages.
 * @param pages Pages du livre, chacune avec le titre de ce qu'elle porte ; absentes : il tient dans `page`.
 */
export const describeAddresses = (
  page: string,
  pages?: readonly { readonly title: string; readonly page: string }[],
): Pick<BookDocument, 'url' | 'histories'> => ({
  url: `${SITE}/wiki/${page.replaceAll(' ', '_')}`,
  histories: pages?.map((one) => ({ of: one.title, url: describeHistory(one.page) })) ?? [
    { of: null, url: describeHistory(page) },
  ],
});
