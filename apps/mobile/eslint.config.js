// Configuration ESLint « flat » de l'app mobile.
//
// Elle part de la configuration officielle d'Expo (eslint-config-expo) : React, hooks, imports, TypeScript.
// ESLint 9 n'utilise qu'un fichier de configuration par exécution, trouvé depuis le dossier courant :
// « npm run lint -w @vigilia/mobile » se lance dans apps/mobile et prend donc celui-ci.
// La configuration de la racine ignore apps/mobile.
//
// Fichier CommonJS : le package.json de l'app ne déclare pas « "type": "module" », comme le veut Expo.
const { defineConfig, globalIgnores } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  // Fichiers générés par Expo (routes typées, prebuild, export).
  globalIgnores(['.expo/', 'android/', 'ios/', 'dist/', 'expo-env.d.ts']),
  expoConfig,
  {
    linterOptions: {
      reportUnusedDisableDirectives: 'error',
    },
  },
  {
    // Même exigence que les paquets : pas de « any » (le plugin est déclaré par eslint-config-expo).
    files: ['**/*.ts', '**/*.tsx'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
    },
  },
  {
    // Un `useMemo` qui ne rend rien ne sert qu'à agir : React Compiler l'ôte, et l'action se refait à chaque rendu.
    files: ['**/*.ts', '**/*.tsx'],
    rules: {
      'react-hooks/void-use-memo': 'error',
    },
  },
  {
    // `react-native-svg/css` charge css-select, imposé dans une version que ce module n'a pas essayée
    // (ADR 0009, « Dépendance corrigée »). L'app n'en a pas besoin.
    files: ['**/*.ts', '**/*.tsx'],
    rules: {
      'no-restricted-imports': [
        'error',
        { name: 'react-native-svg/css', message: 'Module non essayé avec css-select 7 (ADR 0009).' },
      ],
    },
  },
]);
