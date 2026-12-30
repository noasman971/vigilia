// Script « contenu:bibliotheque ». Les textes viennent de content/bibliotheque et de content/private ; les fiches décident.
// Ne télécharge rien.
// npm run contenu:bibliotheque             → content/build/bibliotheque.sqlite et livres.sqlite : les sources au statut publiable.
// npm run contenu:bibliotheque -- --prive  → les mêmes dans content/private : toutes, et les textes du propriétaire.
//   Pour un essai sur son téléphone, à ne pas diffuser.
import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { readScopeArgument, runOrExit } from '../command-line.ts';
import { DEFAULT_CONTENT_PATHS, describeRepositoryPath } from '../paths.ts';
import { assembleLibrary } from './library-assembly.ts';

const USAGE = 'Usage : npm run contenu:bibliotheque [-- --prive]';

runOrExit(() => {
  const { library, books } = assembleLibrary({
    paths: DEFAULT_CONTENT_PATHS,
    kind: readScopeArgument(process.argv.slice(2), USAGE),
    report: (line) => console.log(line),
  });
  for (const path of [library, books]) {
    const digest = createHash('sha256').update(readFileSync(path)).digest('hex');
    console.log(
      `Base écrite : ${describeRepositoryPath(path)}, ${statSync(path).size} octets, sha256:${digest}.`,
    );
  }
});
