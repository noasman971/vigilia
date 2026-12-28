// Script « contenu:bibliotheque » :
// npm run contenu:bibliotheque             → content/build/bibliotheque.sqlite : la bibliothèque de l'app, assemblée
//   depuis content/bibliotheque et, s'il est là, content/private/bibliotheque. Les fiches décident. Ne télécharge rien.
// npm run contenu:bibliotheque -- --prive  → l'autre construction, depuis content/private/bibles et chapelets
//   (library-build.ts) : content/private/bibliotheque.sqlite, à ne pas diffuser.
import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { readScopeArgument, runOrExit } from '../command-line.ts';
import { DEFAULT_CONTENT_PATHS, describeRepositoryPath } from '../paths.ts';
import { assembleLibrary } from './library-assembly.ts';
import { buildLibrary } from './library-build.ts';

const USAGE = 'Usage : npm run contenu:bibliotheque [-- --prive]';

runOrExit(() => {
  const paths = DEFAULT_CONTENT_PATHS;
  const report = (line: string) => console.log(line);
  const isPrivate = readScopeArgument(process.argv.slice(2), USAGE) === 'private';
  const path = isPrivate
    ? buildLibrary({ paths, kind: 'private', report })
    : assembleLibrary({ paths, report });
  const digest = createHash('sha256').update(readFileSync(path)).digest('hex');
  console.log(
    `Bibliothèque écrite : ${describeRepositoryPath(path)}, ${statSync(path).size} octets, sha256:${digest}.`,
  );
});
