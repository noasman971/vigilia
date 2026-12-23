import { defineConfig, passthroughImageService } from 'astro/config';

export default defineConfig({
  output: 'static',
  // Aucune image n'est transformée : Astro n'a donc pas besoin de sharp (voir README.md).
  image: { service: passthroughImageService() },
  devToolbar: { enabled: false },
});
