/** Adresses d'une page de Wikisource : la page, et son historique, qui nomme ceux qui l'ont transcrite (CC BY-SA 4.0). Pur. */
import type { BookDocument } from '@vigilia/content-schema';

const SITE = 'https://fr.wikisource.org';

export const describeAddresses = (page: string): Pick<BookDocument, 'url' | 'history'> => ({
  url: `${SITE}/wiki/${page.replaceAll(' ', '_')}`,
  history: `${SITE}/w/index.php?${new URLSearchParams({ title: page, action: 'history' }).toString()}`,
});
