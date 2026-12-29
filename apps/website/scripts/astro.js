// Lance Astro sans sa télémétrie, de la même façon sous Windows, macOS et Linux.
//
// « VARIABLE=1 commande » ne marche pas dans un script npm sous Windows : la variable est donc posée
// ici, avant de charger Astro. Usage : node scripts/astro.js <dev | build | preview>
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import process from 'node:process';
import { fileURLToPath, pathToFileURL, URL } from 'node:url';

process.env.ASTRO_TELEMETRY_DISABLED = '1';

// Le dossier du site, quel que soit celui de l'appelant : `src/build/read-calendar.ts` en dépend.
process.chdir(fileURLToPath(new URL('..', import.meta.url)));

const astroPackage = createRequire(import.meta.url).resolve('astro/package.json');
await import(pathToFileURL(join(dirname(astroPackage), 'bin/astro.mjs')).href);
