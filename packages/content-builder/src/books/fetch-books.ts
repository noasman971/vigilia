// Script « contenu:livres » : npm run contenu:livres ; un seul livre : npm run contenu:livres -- clement-corinthiens
// Demande à Wikisource les pages de chaque livre du catalogue (CC BY-SA 4.0), découpe le livre en chapitres, et l'écrit dans
// content/private/bibliotheque/, que Git ignore. S'arrête si le texte n'est plus celui qui fut contrôlé. Relancer ensuite
// `npm run contenu:bibliotheque`.
import { statSync } from 'node:fs';
import { createPoliteClient } from '../churches/polite-client.ts';
import { exitWithError } from '../command-line.ts';
import { describeError } from '../errors.ts';
import { DEFAULT_CONTENT_PATHS, describeRepositoryPath } from '../paths.ts';
import { chooseBooks } from './book-catalogue.ts';
import { buildBook } from './build-book.ts';
import { saveBook } from './save-book.ts';

const API = 'https://fr.wikisource.org/w/api.php';

/** Wikisource refuse les demandes trop rapprochées. */
const PAUSE_MS = 3000;

const report = (line: string): void => console.log(line);

async function fetchBooks(): Promise<void> {
  const client = createPoliteClient({ report, pauseMs: PAUSE_MS });
  for (const recipe of chooseBooks(process.argv.slice(2))) {
    const answers: unknown[] = [];
    for (const { page } of recipe.pages) {
      const query = new URLSearchParams({
        ...{ action: 'parse', format: 'json', formatversion: '2', prop: 'text' },
        page,
      });
      answers.push(await client.readJson({ url: `${API}?${query.toString()}` }));
    }
    const date = new Date().toISOString().slice(0, 10);
    const path = saveBook(DEFAULT_CONTENT_PATHS, recipe, buildBook(answers, recipe, date), date);
    report(`${recipe.about.title} : ${describeRepositoryPath(path)}, ${statSync(path).size} octets.`);
  }
}

fetchBooks().catch((error: unknown) => exitWithError(describeError(error)));
