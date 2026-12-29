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
// le moteur, qui n'importe aucun autre paquet de Vigilia ni rien par `import()` (lot P05).
// Phase 3 : `text-markup` est pur lui aussi, sans `Date`, sans module de Node, sans autre paquet.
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

/**
 * Ce que le moteur (code et tests) ne charge pas à l'exécution (ADR 0008, sections 3.2 et 3.7). Les
 * sélecteurs complètent `@typescript-eslint/no-restricted-imports`, qui laisse passer ces formes.
 */
const ENGINE_MODULE_SELECTORS = [
  {
    // `export { type X } from` garde `export {} from` à l'exécution : le module est chargé, zod compris.
    selector: "ExportNamedDeclaration[source.value='@vigilia/content-schema'][exportKind='value']",
    message: 'Le moteur réexporte content-schema par « export type { … } from » seulement (ADR 0008, 3.7).',
  },
  {
    selector: 'ImportExpression',
    message: "Pas d'import() dynamique dans le moteur : il est synchrone et sans I/O (ADR 0008, 3.7).",
  },
  {
    selector: 'TSImportType',
    message: 'Type lu par « import type », pas par import("…") (ADR 0008, 3.7).',
  },
];

export default defineConfig(
  globalIgnores([
    '**/node_modules/',
    '.cache/',
    'content/bibliotheque/',
    'content/build/',
    'content/private/',
    '**/dist/',
    '**/coverage/',
    '**/.expo/',
    '**/.astro/',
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
        // Même tableau que `Date` : en configuration plate, un second bloc remplacerait ce réglage.
        ...ENGINE_MODULE_SELECTORS,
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
      'packages/text-markup/src/**/*.ts',
      'packages/text-markup/test/**/*.ts',
    ],
    ignores: ['packages/content-reader/src/node/**'],
    rules: {
      'no-restricted-imports': ['error', NODE_MODULES_RESTRICTION],
    },
  },
  {
    // Mise en forme des textes : du texte à des blocs, rien d'autre. Elle tourne dans l'app et le site.
    files: ['packages/text-markup/src/**/*.ts'],
    rules: {
      'no-restricted-globals': [
        'error',
        { name: 'Date', message: "Pas de Date : la mise en forme d'un texte ne dépend pas du jour." },
      ],
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [{ group: ['@vigilia/*'], message: "text-markup ne dépend d'aucun autre paquet." }],
        },
      ],
    },
  },
  {
    // Le moteur lit le contrat de données (`content-schema`, `engine-data.ts`) par `import type`
    // seulement : aucun code de ce paquet, zod compris, n'entre dans le moteur (ADR 0008, 3.2).
    // `import { type X }` chargerait quand même le module : `import type` est exigé. Aucun autre
    // paquet de Vigilia, même en test : ni le lecteur (`makeHeadersKey`, données en mémoire), ni le
    // constructeur. Les sélecteurs de `ENGINE_MODULE_SELECTORS` ferment le reste.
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
          patterns: [
            {
              group: ['@vigilia/*', '!@vigilia/content-schema'],
              message:
                'Le moteur ne dépend que de content-schema (types), même en test : ni lecteur ni constructeur (ADR 0008, 3.2).',
            },
          ],
        },
      ],
      '@typescript-eslint/no-import-type-side-effects': 'error',
    },
  },
  {
    // Tests du moteur : mêmes sélecteurs que dans `src`, sans ceux de `Date`.
    files: ['packages/liturgy-engine/test/**/*.ts'],
    rules: {
      'no-restricted-syntax': ['error', ...ENGINE_MODULE_SELECTORS],
    },
  },
);
