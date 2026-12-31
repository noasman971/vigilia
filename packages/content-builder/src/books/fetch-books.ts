// Script « contenu:livres » : npm run contenu:livres ; un seul livre : npm run contenu:livres -- clement-corinthiens
// Demande à Wikisource (CC BY-SA 4.0), à la Bibliothek der Kirchenväter, à Project Gutenberg ou à Internet Archive les pages de chaque livre du catalogue, ou lit son texte relu dans
// content/private/livres-relus/, découpe le livre en chapitres, et l'écrit dans
// content/private/bibliotheque/, que Git ignore. S'arrête si le texte n'est plus celui qui fut contrôlé. Relancer ensuite
// `npm run contenu:bibliotheque`.
import { statSync } from 'node:fs';
import { createPoliteClient } from '../churches/polite-client.ts';
import { exitWithError } from '../command-line.ts';
import { describeError } from '../errors.ts';
import { DEFAULT_CONTENT_PATHS, describeRepositoryPath } from '../paths.ts';
import { chooseBooks } from './book-catalogue.ts';
import { describeRequest, type BookSite } from './book-page.ts';
import { buildBook } from './build-book.ts';
import { openReviewedText } from './open-reviewed-text.ts';
import { saveBook } from './save-book.ts';

const report = (line: string): void => console.log(line);

async function fetchBooks(): Promise<void> {
  // Wikisource refuse les demandes trop rapprochées ; Fribourg écrit ses dix secondes dans son `robots.txt`.
  const wikisource = createPoliteClient({ report, pauseMs: 3000 });
  const kirchenvaeter = createPoliteClient({ report, pauseMs: 10_000 });
  // Une seule page par livre.
  const gutenberg = createPoliteClient({ report, pauseMs: 3000 });
  // Un fichier par volume, de 3 à 13 Mo.
  const archive = createPoliteClient({ report, pauseMs: 5000 });
  const readAnswer: Readonly<Record<BookSite, (url: string) => Promise<unknown>>> = {
    wikisource: (url) => wikisource.readJson({ url }),
    kirchenvaeter: (url) => kirchenvaeter.readText({ url }),
    gutenberg: (url) => gutenberg.readText({ url }),
    archive: (url) => archive.readText({ url, timeoutMs: 300_000 }),
    reviewed: async (name) => openReviewedText(DEFAULT_CONTENT_PATHS, name),
  };
  for (const recipe of chooseBooks(process.argv.slice(2))) {
    const answers: unknown[] = [];
    for (const page of recipe.pages) {
      const { site, url } = describeRequest(page);
      answers.push(await readAnswer[site](url));
    }
    const date = new Date().toISOString().slice(0, 10);
    const path = saveBook(DEFAULT_CONTENT_PATHS, recipe, buildBook(answers, recipe, date), date);
    report(`${recipe.about.title} : ${describeRepositoryPath(path)}, ${statSync(path).size} octets.`);
  }
}

fetchBooks().catch((error: unknown) => exitWithError(describeError(error)));
