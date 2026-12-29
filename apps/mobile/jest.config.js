// Tests des écrans : jest-expo (préréglage Android) et React Native Testing Library.
//
// La logique pure garde Vitest (test/, test-content/) : elle n'a pas besoin de React Native. Ici, il faut
// Babel et les simulacres d'Expo (ADR 0009, « Tests des écrans »). Ces tests exigent la base publique
// (npm run contenu), comme test:contenu.
/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo/android',
  // Sans lui, Reanimated 4 charge le vrai module natif de Worklets et échoue.
  resolver: 'react-native-reanimated/jest/resolver',
  testMatch: ['<rootDir>/test-ui/**/*.test.{ts,tsx}'],
  setupFilesAfterEnv: ['<rootDir>/test-ui/support/setup.ts'],
  clearMocks: true,
  // Un test ouvre toute l'app et parcourt plusieurs écrans : les 5 s par défaut ne suffisent pas toujours.
  testTimeout: 60_000,
};
