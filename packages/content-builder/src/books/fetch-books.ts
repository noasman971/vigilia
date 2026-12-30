// Script « contenu:livres » : npm run contenu:livres ; un seul livre : npm run contenu:livres -- clement-corinthiens
// Demande à Wikisource chaque livre du catalogue (CC BY-SA 4.0), une seule page par livre, le découpe en chapitres, et l'écrit dans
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

const report = (line: string): void => console.log(line);

async function fetchBooks(): Promise<void> {
  const client = createPoliteClient({ report });
  for (const recipe of chooseBooks(process.argv.slice(2))) {
    const query = new URLSearchParams({
      ...{ action: 'parse', format: 'json', formatversion: '2', prop: 'text' },
      page: recipe.page,
    });
    const answer = await client.readJson({ url: `${API}?${query.toString()}` });
    const date = new Date().toISOString().slice(0, 10);
    const path = saveBook(DEFAULT_CONTENT_PATHS, recipe, buildBook(answer, recipe, date), date);
    report(`${recipe.about.title} : ${describeRepositoryPath(path)}, ${statSync(path).size} octets.`);
  }
}

fetchBooks().catch((error: unknown) => exitWithError(describeError(error)));
