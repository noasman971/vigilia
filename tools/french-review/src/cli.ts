/** « npm run relecture » : ouvre une série à relire dans le navigateur. */
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { DEFAULT_CONTENT_PATHS } from '@vigilia/content-builder';
import { chooseSeries, openPublicLatin, openSeries } from './open-series.ts';
import { startServer } from './server.ts';

const { repositoryRoot, sourcesDirectory, publicDatabase } = DEFAULT_CONTENT_PATHS;
const PATHS = {
  seriesDirectory: `${repositoryRoot}content/private/relecture`,
  sourcesDirectory,
  exampleDirectory: fileURLToPath(new URL('../example/', import.meta.url)),
};

/** Ouvre l'adresse dans le navigateur du poste. S'il ne s'ouvre pas, l'adresse est écrite dans le terminal. */
function openBrowser(url: string): void {
  const [command, ...args] =
    process.platform === 'darwin'
      ? ['open', url]
      : process.platform === 'win32'
        ? ['cmd', '/c', 'start', '', url]
        : ['xdg-open', url];
  spawn(command!, args, { stdio: 'ignore', detached: true })
    .on('error', () => undefined)
    .unref();
}

try {
  const args = process.argv.slice(2);
  const names = args.filter((arg) => arg !== '--sans-navigateur');
  const desk = openSeries(chooseSeries(names, PATHS), PATHS, () => openPublicLatin(publicDatabase));
  const { url } = await startServer(desk);
  console.log(`Relecture ouverte : ${url}\nPour arrêter : Ctrl+C. Chaque relecture est déjà enregistrée.`);
  if (names.length === args.length) openBrowser(url);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
