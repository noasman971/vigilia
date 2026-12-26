// Script « contenu:bibliotheque » :
// npm run contenu:bibliotheque               → content/build/bibliotheque.sqlite : textes au statut publiable
// npm run contenu:bibliotheque -- --prive    → content/private/bibliotheque.sqlite : tout, à ne pas diffuser
// Lit content/private/bibles et content/private/chapelets, et les fiches de content/sources. Ne télécharge rien.
import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { readScopeArgument, runOrExit } from '../command-line.ts';
import { DEFAULT_CONTENT_PATHS, describeRepositoryPath } from '../paths.ts';
import { buildLibrary } from './library-build.ts';

const USAGE = 'Usage : npm run contenu:bibliotheque [-- --prive]';

runOrExit(() => {
  const path = buildLibrary({
    paths: DEFAULT_CONTENT_PATHS,
    kind: readScopeArgument(process.argv.slice(2), USAGE),
    report: (line) => console.log(line),
  });
  const digest = createHash('sha256').update(readFileSync(path)).digest('hex');
  console.log(
    `Bibliothèque écrite : ${describeRepositoryPath(path)}, ${statSync(path).size} octets, sha256:${digest}.`,
  );
});
