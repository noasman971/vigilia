// Configuration ESLint « flat » de la racine.
//
// Elle couvre les paquets (packages/*), les outils (tools/*) et les fichiers de la racine.
// L'app mobile a sa propre configuration (eslint-config-expo) et son propre script « lint » :
// elle est donc ignorée ici. ESLint 9 n'utilise qu'un seul fichier de configuration par exécution,
// celui trouvé en remontant depuis le dossier courant.
import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig(
  globalIgnores([
    '**/node_modules/',
    '.cache/',
    'content/build/',
    'content/private/',
    '**/dist/',
    '**/coverage/',
    '**/.expo/',
    'apps/mobile/',
  ]),
  {
    linterOptions: {
      reportUnusedDisableDirectives: 'error',
    },
  },
  js.configs.recommended,
  tseslint.configs.recommended,
);
