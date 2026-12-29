// Lance Astro sans sa télémétrie, de la même façon sous Windows, macOS et Linux.
//
// « VARIABLE=1 commande » ne marche pas dans un script npm sous Windows : la variable est donc posée
// ici, avant de charger Astro. Usage : node scripts/astro.js <dev | build | preview | apercu>
//
// « apercu » construit le site complet, avec les fichiers privés du poste (content/private/site/), dans
// un dossier que Git ignore, puis le sert sur ce poste seulement. « build » ne lit jamais ces fichiers.
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import process from 'node:process';
import { fileURLToPath, pathToFileURL, URL } from 'node:url';

process.env.ASTRO_TELEMETRY_DISABLED = '1';

// Le dossier du site, quel que soit celui de l'appelant : `src/build/read-site.ts` en dépend.
process.chdir(fileURLToPath(new URL('..', import.meta.url)));

if (process.argv[2] === 'apercu') {
  process.env.VIGILIA_SITE_APERCU = '1';
  const [node, script, , ...options] = process.argv;
  const build = spawnSync(node, [...process.execArgv, script, 'build'], { stdio: 'inherit' });
  if (build.status !== 0) process.exit(build.status ?? 1);
  process.argv = [node, script, 'preview', '--host', '127.0.0.1', ...options];
}

const astroPackage = createRequire(import.meta.url).resolve('astro/package.json');
await import(pathToFileURL(join(dirname(astroPackage), 'bin/astro.mjs')).href);
