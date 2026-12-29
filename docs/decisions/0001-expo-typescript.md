# 0001. Expo et TypeScript pour l'app

- Date : 2026-12-03
- Statut : acceptée

## Contexte

- Une seule base de code pour Android et iOS.
- Développement sous Windows, sans Mac.
- Le moteur liturgique est partagé avec la CLI et le site.
- Les outils de chant grégorien (GABC) existent en JavaScript.

## Options

Notes sur 25, jugement porté dans [reflexions-initiales.md](../reflexions-initiales.md) (pas une mesure) :

| Option | Note | Remarque |
|---|---|---|
| Expo (React Native) + TypeScript | 24 | Builds iOS dans le cloud (EAS) |
| Flutter | 22 | Rendu identique partout ; web moins adapté ; Mac cloud à configurer |
| Capacitor | 21 | |
| PWA | 19 | |
| Kotlin Multiplatform | 17 | |
| Natif (Kotlin et Swift) | 16 | Deux codes |
| Tauri 2 | 16 | |
| Dioxus (Rust) | 12 | Écosystème mobile jeune |

## Choix

Expo, Expo Router, TypeScript `strict`. Versions retenues en phase 0 :

| Paquet | Version | Raison |
|---|---|---|
| `expo` | ~58.1.1 | SDK 58, modèle officiel `expo-template-default` 58.0.37 |
| `react-native` | 0.88.1 | Imposé par le SDK 58 |
| `react` | 19.3.0 | Imposé par le SDK 58 |
| `expo-router` | ~58.0.34 | Navigation par fichiers |
| `typescript` | ~6.0.3 | Version du modèle Expo SDK 58. `typescript-eslint` 8.74 exige `<6.1.0` : TypeScript 7 est exclu |

Versions installées aujourd'hui : `THIRD_PARTY_LICENSES.md`.

L'app a été créée par `create-expo-app@5.0.0 --template default@sdk-58 --no-install --no-agents-md`,
puis réduite à un écran.

## Raisons

- Builds iOS depuis Windows grâce à EAS.
- Même langage que le moteur, la CLI et le site.
- Écosystème riche pour SQLite, audio, notifications, cartes.

## Conséquences

- Phase 0 : l'app vide s'ouvre dans **Expo Go**.
- Plus tard : modules natifs absents d'Expo Go (SQLCipher, MMKV…), donc un **build de développement**.
- iOS : compte Apple Developer nécessaire pour un iPhone réel. D'ici là, **iOS n'est pas testé**.

## Décisions liées, à valider par le propriétaire

- **Pas de version web de l'app.** (A, recommandée et appliquée) Android et iOS seulement, site Astro à
  part : `platforms` vaut `["ios", "android"]` dans `app.json`, et `react-native-web` n'est pas installé.
  (B) Garder le web d'Expo (`react-dom`, `react-native-web`). Une ADR dédiée suivra la décision.
- **Tests de l'app.** La spécification prévoit Vitest et React Native Testing Library ; Expo SDK 58
  fournit `jest-expo`. **Décidé en phase 3**, par délégation : Vitest pour la logique pure, Jest
  (`jest-expo`) et React Native Testing Library pour les écrans ([ADR 0009](0009-architecture-de-l-app.md), « Tests
  des écrans »).

## Dépendances déclarées pour Expo, hors du bundle

`react-dom` 19.3.0, `react-native-gesture-handler` ~3.3.0, `react-native-reanimated` 4.7.1 et
`react-native-worklets` 0.13.3 sont déclarés dans `apps/mobile/package.json`, aux versions du SDK 58.
Ce sont des dépendances attendues (« peer dependencies ») d'`expo-router` et de ses modules. Non
déclarées, npm en installe d'autres versions, dont un second React : `npx expo-doctor` le signale.
`react-dom` n'entre pas dans le bundle Android : le web est coupé par `platforms`.

## Vérifié le 3 décembre 2026

- `npm run typecheck` et `npm run lint`, app comprise : code 0.
- `npx expo export --platform android` réussit (bundle Hermes, dans un dossier temporaire).
- `npx expo-doctor` : 20 contrôles sur 20 réussis.
- `npx expo install --check` : dépendances à jour.
- `npx expo config --type public` : SDK 58.0.0, plateformes iOS et Android, `allowBackup` à `false`,
  quatre permissions bloquées.
- Ouverture réelle sur Android (AVD Pixel_9, Android 16) dans Expo Go 58.0.6, thèmes clair et sombre,
  sans erreur JavaScript (3 décembre 2026).

## Vérifié en phase 3

- Metro résout les imports `.ts` et le champ `exports` des paquets `@vigilia/*` : l'app en importe quatre
  (`liturgy-engine`, `content-reader`, `content-schema`, `text-markup`), sans `metro.config.js`, et Metro produit
  son bundle Android (23 décembre 2026).
