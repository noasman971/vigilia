/** Ouvre le texte relu d'un livre, dans content/private/livres-relus/, que Git ignore. */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describeRepositoryPath, type ContentPaths } from '../paths.ts';

/** @throws Le fichier n'est pas sur ce poste : aucun site ne le donne. */
export function openReviewedText(paths: ContentPaths, name: string): string {
  const path = join(paths.reviewedBooks, name);
  if (existsSync(path)) return readFileSync(path, 'utf8');
  throw new Error(
    `Texte relu absent : ${describeRepositoryPath(path, paths.repositoryRoot)}. Aucun site ne le donne et Git ne le garde pas : ` +
      'le demander à qui a fait la PR du livre, et le mettre là.',
  );
}
