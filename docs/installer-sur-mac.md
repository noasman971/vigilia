# Installer sur Mac

Mettre en route le projet sur un Mac : dépendances, base publique, contrôles, simulateur iPhone.
Sous Windows : [contribuer.md](contribuer.md).

**Vérifié le 23 décembre 2026** sur un Mac à puce Apple (8 Go de mémoire), macOS 27.0, Xcode 27.3,
simulateur iOS 27.3, Git 2.54.0, Perl 5.34.1, avec Node.js 22.14.0 (npm 10.9.2), puis 24.15.0 (npm 11.12.1).
**Pas testé** : un Mac Intel, une version plus ancienne de macOS ou de Xcode, et l'app sur iOS.

## 1. Outils

| Outil | Requis ? | Où le trouver |
|---|---|---|
| Node.js 22.13 ou plus | Oui | [Node.js 22.14.0](https://nodejs.org/download/release/v22.14.0/), version de `.nvmrc` et de la CI. npm est livré avec |
| Xcode 16.1 ou plus | Oui, pour l'app iOS | App Store. Minimum demandé par React Native 0.88. L'ouvrir une fois après l'installation |
| Un simulateur iPhone | Oui, pour l'app iOS | Xcode > Settings > Components, ou `xcodebuild -downloadPlatform iOS` (plusieurs Go) |
| Git | Oui | Livré avec Xcode |
| Perl | Oui | Livré avec macOS (`/usr/bin/perl`). Sert aux comparaisons avec Divinum Officium |
| GitHub CLI (`gh`) | Non | [cli.github.com](https://cli.github.com), puis `gh auth login`. Pour les pull requests |

Homebrew n'est pas nécessaire. Java et Android Studio ne servent qu'à l'app Android.

## 2. Vérifier le Mac

Depuis la racine du dépôt :

```bash
bash scripts/setup-mac.sh
```

Le script n'installe rien. Il affiche ✓ ou ✗ pour chaque outil, avec la commande à lancer soi-même.
Détails : [scripts/README.md](../scripts/README.md).

## 3. Installer

```bash
npm ci
```

```bash
npm run contenu
```

`npm run contenu` télécharge la copie de Divinum Officium (sans le français), puis construit
`content/build/public.sqlite`. Compter environ 250 Mo dans `.cache/`.

## 4. Contrôler

| Commande | Résultat obtenu | Durée |
|---|---|---|
| `npm ci` | Réussi | 10 s |
| `npm run contenu` | 36 661 textes contrôlés | 10 s la première fois, 5 s ensuite |
| `npm run typecheck` | Aucune erreur | 10 s |
| `npm run lint` | Aucun avertissement | 5 s |
| `npm run format:check` | Format correct | 4 s |
| `npm test` | 1 557 tests réussis | 17 s |
| `npm run verifier-droits` | Aucun problème | 1 s |
| `npm run test:contenu` | 561 tests réussis | 17 s |
| `npm run contenu:comparer -- --check` | Écarts attendus seulement | 4 s |
| `npm run test:oracle` | 9 tests réussis | 2 s |

Les durées dépendent du poste et du réseau. Les deux dernières commandes utilisent le Perl de macOS.

La base est la même que sous Windows : `contentFingerprint`, dans `content/build/public-report.json`,
vaut `sha256:836bc43e…`, comme dans [modele-de-donnees.md](modele-de-donnees.md). Le fichier
`public.sqlite`, lui, peut différer à l'octet d'une version de Node.js à l'autre : comparer
l'empreinte, pas le fichier.

`liturgie:oracle`, `liturgie:comparer` et `liturgie:mesurer` n'ont pas été lancés sur Mac.

## 5. Simulateur iPhone

```bash
xcrun simctl list devices available
```

```bash
xcrun simctl boot "iPhone 17e"
```

```bash
open -a DeviceHub
```

Le premier démarrage d'un simulateur prend une à deux minutes. Depuis Xcode 27, l'app qui affiche les
simulateurs est `DeviceHub` ; avec un Xcode plus ancien, c'est `open -a Simulator` (**pas testé**).

L'app s'ouvre avec `npm run ios -w @vigilia/mobile`, dans Expo Go. **Pas testé.** Avant, couper la
télémétrie d'Expo : `export EXPO_NO_TELEMETRY=1`.

## Différences avec Windows

| Sujet | Windows | Mac |
|---|---|---|
| Vérifier le poste | `scripts/setup-windows.ps1` | `scripts/setup-mac.sh` |
| Perl | Celui de Git pour Windows | Celui de macOS, déjà dans le PATH |
| App | Android | iOS (Android possible, avec Android Studio) |
| Variable d'environnement | `$env:EXPO_NO_TELEMETRY = "1"` | `export EXPO_NO_TELEMETRY=1` |
| Dossier à éviter pour le dépôt | OneDrive | iCloud Drive, y compris Bureau et Documents s'ils sont synchronisés |
| Droits d'exécution des fichiers | Git ne les suit pas | Git les suit : voir `cli.ts` ci-dessous |

Un chemin qui contient des espaces ne gêne aucune commande de ce guide (vérifié).

## Messages rencontrés

- **`packages/liturgy-cli/src/cli.ts` apparaît modifié après `npm ci`** (`100644 → 100755`). Ce fichier est
  la commande `liturgy-cli` du paquet (`bin`), et npm le rend exécutable. Son contenu ne change pas. Ne pas
  committer ce changement. Pour l'annuler : `chmod 644 packages/liturgy-cli/src/cli.ts`. Il revient au
  prochain `npm ci`.
- **« Contrôle de langue : 1 texte(s) ou titre(s) déclenché(s) »** à la fin de `npm run contenu` : normal.
  L'exception est déjà notée dans le dépôt, et `npm run verifier-droits` passe.
- **« 3 moderate severity vulnerabilities »** à la fin de `npm ci` : ne pas lancer `npm audit fix --force`,
  qui changerait les versions. La CI ne bloque qu'à partir de « high ».
- **« Unable to locate a Java Runtime »** : macOS a une commande `java` vide. Sans effet pour iOS.
- **`gh` : « You are not logged into any GitHub hosts »** : lancer `gh auth login`.
