# @vigilia/mobile

L'app Android et iOS de Vigilia (nom provisoire), en Expo (SDK 58) et Expo Router.

Pour l'instant, elle n'a qu'un écran : « Vigilia » et « Application en construction ».
Les vrais écrans arrivent en phase 3, après validation des parcours et des maquettes.

## Commandes

À lancer depuis la racine du dépôt, après `npm install` à la racine.

| Commande | Rôle |
|---|---|
| `npm run start -w @vigilia/mobile` | Lance le serveur Metro et affiche un QR code |
| `npm run android -w @vigilia/mobile` | Lance Metro et ouvre l'app sur l'appareil Android branché ou l'émulateur |
| `npm run ios -w @vigilia/mobile` | Même chose sur iOS : demande un Mac, donc inutilisable sous Windows |
| `npm run typecheck -w @vigilia/mobile` | Vérifie les types (`tsc --noEmit`) |
| `npm run lint -w @vigilia/mobile` | ESLint avec `eslint-config-expo`, aucun avertissement toléré |

Il n'y a pas de script `test` : l'app n'a pas encore de test (voir « Tests »).

## Ouvrir l'app sur Android

L'app vide n'utilise que des modules inclus dans **Expo Go**. Pour l'ouvrir :

1. Installer Expo Go depuis le Play Store, sur le téléphone ou dans l'émulateur. Il doit prendre en charge le
   SDK 58 : le Play Store ne propose que la version du dernier SDK.
2. Au choix :
   - `npm run start -w @vigilia/mobile`, puis scanner le QR code avec Expo Go (même réseau Wi-Fi) ;
   - `npm run android -w @vigilia/mobile`, avec un émulateur démarré ou un téléphone branché en débogage USB
     (visible dans `adb devices`).

Plus tard, l'app utilisera des modules natifs absents d'Expo Go (SQLite chiffré, MMKV…). Il faudra alors un
**build de développement** (`expo-dev-client`, construit par EAS Build ou `npx expo run:android`).

**Vérifié le 3 décembre 2026** sur l'AVD `Pixel_9` (Android 16), avec Expo Go **58.0.6** :
- `npm run android -w @vigilia/mobile` construit le bundle (1 282 modules) et ouvre l'écran d'accueil ;
- thème clair, puis thème sombre (`adb shell cmd uimode night yes`) : le texte et le fond suivent le système,
  sans rechargement ;
- aucune erreur JavaScript dans Metro ni dans `logcat`.

Expo Go a été installé depuis sa publication officielle
(`github.com/expo/expo-go-releases`, `Expo-Go-58.0.6.apk`, 224 216 011 octets). Son SHA-256 est égal à celui
publié par GitHub (`d15a4e02…0fb8`), et l'APK est signé par Expo (« Exponent JS »).

## Configuration (`app.json`)

- **Identifiants provisoires** : `ios.bundleIdentifier` et `android.package` valent `org.vigilia.app`.
  Ils ne changent plus après la première publication : **à confirmer avant publication** (phase 12), avec le
  nom définitif et le domaine de l'association.
- **Permissions Android** : `blockedPermissions` retire `READ_EXTERNAL_STORAGE`, `WRITE_EXTERNAL_STORAGE`,
  `SYSTEM_ALERT_WINDOW` et `VIBRATE`. Le modèle natif d'Expo les ajoute par défaut et les marque comme
  facultatives. Reste `INTERNET`, utile à Metro en développement, puis au fond de carte, à l'audio et aux mises
  à jour. Ce réglage s'applique aux builds, pas à Expo Go.
  **À rétablir en phase 6** : `VIBRATE`, pour la vibration légère du chapelet (spécification, section 6).
- **Sauvegarde Android coupée** : `android.allowBackup` vaut `false`. Sans ce réglage, Expo le met à `true`
  et Android peut copier les données de l'app vers Google Drive. Les futures notes, neuvaines et le carnet
  sont des données sensibles (RGPD, art. 9) : voir `docs/vie-privee.md`. Ce réglage s'applique aux builds.
- **Pas de version web** : le site est un projet à part (`apps/website`). `platforms` vaut
  `["ios", "android"]` et `react-native-web` n'est pas installé.
- **Dépendances attendues par Expo** : `react-dom` 19.3.0, `react-native-gesture-handler` ~3.3.0,
  `react-native-reanimated` 4.7.1 et `react-native-worklets` 0.13.0 sont déclarés aux versions du SDK 58.
  `expo-router` et ses modules les attendent ; sans eux, npm installe d'autres versions, dont un second
  React. `react-dom` n'entre pas dans le bundle Android.
- **Plugins** : `expo-router` et `expo-splash-screen`, rien d'autre.
- **Expériences** du modèle Expo gardées : routes typées (`typedRoutes`) et React Compiler (`reactCompiler`).
- **Images et couleurs** : provisoires, reprises du modèle Expo. Voir [ASSETS.md](ASSETS.md). Elles
  montrent le logo d'Expo : à remplacer en phase 3, et en tout cas avant publication.

Après tout ajout ou changement de dépendance : `npx expo install <paquet>` (versions du SDK), puis
`npx expo-doctor` pour repérer un React en double.

## Vie privée

L'app n'a ni télémétrie, ni compte, ni service externe. En revanche, l'outil en ligne de commande d'Expo envoie
des statistiques d'usage pendant le développement. Pour les couper dans PowerShell :

```powershell
$env:EXPO_NO_TELEMETRY = "1"
```

## Structure

- `src/app/` : routes d'Expo Router. `_layout.tsx` pose la navigation et le thème, `index.tsx` est l'écran
  d'accueil.
- `assets/images/` : icône, icône adaptative Android, écran de démarrage.
- `tsconfig.json` : étend la base du monorepo puis celle d'Expo.
- `eslint.config.js` : configuration ESLint propre à l'app. Celle de la racine ignore ce dossier.

## Tests

Aucun pour l'instant. Expo SDK 58 fournit `jest-expo` ; la spécification prévoit Vitest et React Native
Testing Library. Le choix sera fait en phase 3 ; tout écart à la spécification sera validé avant.
