// Remplace le vrai paquet « sharp », volontairement absent de ce dépôt (voir apps/website/README.md).
throw new Error(
  'sharp est volontairement absent de Vigilia : ses binaires contiennent du code sous LGPL, que le ' +
    "contrôle des droits refuse. Le site n'en a pas besoin (passthroughImageService dans " +
    'apps/website/astro.config.ts). Voir apps/website/README.md.',
);
