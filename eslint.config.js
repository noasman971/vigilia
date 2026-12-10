// Configuration ESLint « flat » de la racine.
//
// Elle couvre les paquets (packages/*), les outils (tools/*) et les fichiers de la racine.
// L'app mobile a sa propre configuration (eslint-config-expo) et son propre script « lint » :
// elle est donc ignorée ici. ESLint 9 n'utilise qu'un seul fichier de configuration par exécution,
// celui trouvé en remontant depuis le dossier courant.
//
// Garde-fous de la phase 2 (ADR 0008, section 3.7) : fonctions de 40 lignes au plus dans le code
// (pas dans les tests) ; ni `Date` ni module de Node dans le moteur ; pas de module de Node dans le
// lecteur de contenu, sauf dans `src/node/` ; contrat de données lu par `import type` seulement dans
// le moteur (lot P05).
import { builtinModules } from 'node:module';
import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

/** Message des règles qui refusent `Date` dans le moteur. */
const NO_DATE_MESSAGE = 'Pas de Date dans le moteur : une date civile, sans heure (ADR 0008, 3.7).';

/** Modules de Node, avec ou sans le préfixe « node: » (« fs », « node:fs », « fs/promises »…). */
const NODE_MODULES_RESTRICTION = {
  paths: builtinModules
    .filter((name) => !name.startsWith('_') && !name.startsWith('node:'))
    .map((name) => ({ name, message: 'Module de Node interdit ici (ADR 0008, section 3.7).' })),
  patterns: [{ group: ['node:*'], message: 'Module de Node interdit ici (ADR 0008, section 3.7).' }],
};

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
  {
    // Une branche de rubrique = une fonction courte. Les tests n'y sont pas soumis.
    files: ['packages/*/src/**/*.ts', 'tools/*/src/**/*.ts'],
    rules: {
      'max-lines-per-function': ['error', { max: 40, skipBlankLines: true, skipComments: true }],
    },
  },
  {
    // Moteur : TypeScript pur, déterministe, sans heure (CivilDate à la place de Date). `Date` est
    // refusé comme valeur, comme type (un `Date` reçu de l'appelant dépend du fuseau), par
    // `globalThis` et dans `typeof`. Ces règles évitent une erreur ; elles n'arrêtent pas un
    // contournement voulu (`Reflect.get`, variable intermédiaire…).
    files: ['packages/liturgy-engine/src/**/*.ts'],
    rules: {
      'no-restricted-globals': ['error', { name: 'Date', message: NO_DATE_MESSAGE }],
      'no-restricted-syntax': [
        'error',
        { selector: "NewExpression[callee.name='Date']", message: NO_DATE_MESSAGE },
        { selector: "TSTypeQuery Identifier[name='Date']", message: NO_DATE_MESSAGE },
      ],
      'no-restricted-properties': [
        'error',
        { object: 'globalThis', property: 'Date', message: NO_DATE_MESSAGE },
        {
          object: 'Intl',
          property: 'DateTimeFormat',
          message: "Pas d'horloge ni de fuseau dans le moteur : Intl.DateTimeFormat les lit (ADR 0008, 3.7).",
        },
      ],
      '@typescript-eslint/no-restricted-types': [
        'error',
        { types: { Date: NO_DATE_MESSAGE, DateConstructor: NO_DATE_MESSAGE } },
      ],
    },
  },
  {
    // Ni le moteur (code et tests) ni le lecteur de contenu ne lisent un fichier : l'app les fait
    // tourner sans Node. Seul `content-reader/src/node/` ouvre la base dans Node.
    // `no-restricted-imports` ne voit pas `import()` : le typecheck le refuse, faute de types Node.
    files: [
      'packages/liturgy-engine/src/**/*.ts',
      'packages/liturgy-engine/test/**/*.ts',
      'packages/content-reader/src/**/*.ts',
    ],
    ignores: ['packages/content-reader/src/node/**'],
    rules: {
      'no-restricted-imports': ['error', NODE_MODULES_RESTRICTION],
    },
  },
  {
    // Le moteur lit le contrat de données (`content-schema`, `engine-data.ts`) par `import type`
    // seulement : aucun code de ce paquet, zod compris, n'entre dans le moteur (ADR 0008, 3.2).
    // `import { type X }` chargerait quand même le module : `import type` est exigé.
    files: ['packages/liturgy-engine/src/**/*.ts', 'packages/liturgy-engine/test/**/*.ts'],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@vigilia/content-schema',
              allowTypeImports: true,
              message: 'Le moteur importe content-schema par « import type » seulement (ADR 0008, 3.2).',
            },
          ],
        },
      ],
      '@typescript-eslint/no-import-type-side-effects': 'error',
    },
  },
);
