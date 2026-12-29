import { defineConfig, passthroughImageService } from 'astro/config';
import { isPreview } from './src/build/content-files.ts';

export default defineConfig({
  output: 'static',
  // L'aperçu local contient des fichiers privés : jamais dans `dist`, le seul dossier à publier.
  outDir: isPreview() ? '../../.cache/apercu-site' : './dist',
  // Aucune image n'est transformée : Astro n'a donc pas besoin de sharp (voir README.md).
  image: { service: passthroughImageService() },
  devToolbar: { enabled: false },
});
