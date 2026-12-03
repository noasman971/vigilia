# Journal des modifications

Toutes les modifications notables de ce projet sont notées ici.

Le format suit [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/). Un tag marque chaque phase
validée.

## [Non publié]

Phase 0 : fondations.

### Ajouté

- Monorepo npm workspaces : `packages/*` et `apps/*`, Node 22.13 ou plus.
- Outils communs : TypeScript 6.0 (`tsconfig.base.json`, `nodenext`, `strict`), ESLint 9 en configuration
  « flat », Prettier 3.10.2, Vitest 5, zod 4.
- Scripts racine : `typecheck`, `lint`, `format`, `format:check`, `test`, `test:contenu`,
  `verifier-droits`, `contenu:sources`, `contenu:construire`.
- `@vigilia/liturgy-engine` : conditions de rubriques reprises du prototype (`vero`, `traiterLignes`).
- `@vigilia/content-schema` : statuts de droits en liste blanche, fiches de sources et manifeste des
  actifs validés par zod, schéma SQLite.
- `@vigilia/content-builder` :
  - récupération de Divinum Officium au commit épinglé `12159e71` (`contenu:sources`) : copie
    superficielle, partielle et sparse, dossiers publics seulement ; `-- --prive` ajoute le français ;
    refus d'une copie à un autre commit ou modifiée à la main ;
  - construction de la base publique et de la base privée (`contenu:construire`) ;
  - contrôle des droits (`verifier-droits`) : fiches ; médias et fichiers binaires déclarés, avec statut
    publiable et SHA-256 vérifié ; aucune base (nom ou en-tête SQLite) ni dossier privé versionnable ;
    seules les fiches sous `content/` ; contenu de la base publique ; licences des dépendances npm.
- `@vigilia/content-reader` et `@vigilia/liturgy-cli` : squelettes documentés.
- Fiches `content/sources/do-latin.json`, `do-francais.json` et manifeste `actifs.json`.
- App `apps/mobile` : Expo SDK 58 et Expo Router, un écran vide, thèmes clair et sombre du système,
  permissions Android inutiles bloquées, sauvegarde Android coupée (`allowBackup: false`).
  `react-dom`, `react-native-gesture-handler`, `react-native-reanimated` et `react-native-worklets`
  déclarés aux versions du SDK, attendus par `expo-router` (sinon un second React est installé).
- Emplacement `apps/website` pour le site Astro.
- CI GitHub Actions : jobs « Qualité » et « Contenu ». Actions épinglées par empreinte de commit,
  `npm audit --omit=dev --audit-level=high`, refus du français de Divinum Officium, Node 22.14.0
  (`.nvmrc`).
- `scripts/setup-windows.ps1` : vérification de l'environnement Windows, sans rien installer. Exige
  Android Studio avec un AVD, ou un téléphone autorisé.
- Licence MPL-2.0 et `THIRD_PARTY_LICENSES.md` (licences des composants tiers).
- `.gitignore` : bases SQLite sous toutes leurs extensions, secrets (`*.key`, `*.pem`,
  `credentials.json`, `.npmrc`).
- Documentation : `README.md`, `CLAUDE.md`, `docs/` et six décisions (ADR 0001 à 0006).

### Modifié

- Le prototype `socle-liturgique/` est repris dans les paquets. Mêmes chiffres : 36 982 textes latins,
  205 dépendant du jour, 280 jours au calendrier ; 19 891 textes français dans la base privée seulement.
- Les sources de textes passent d'une liste en dur à des fiches JSON.
- Les tests du prototype passent à Vitest.
- Bases générées déplacées : `content/build/public.sqlite` et `content/private/prive.sqlite`, ignorées
  par Git.
- `socle-liturgique/REFLEXIONS.md` devient `docs/reflexions-initiales.md`.

### Supprimé

- Le dossier `socle-liturgique/`, son `package.json` et son dossier `donnees/`.
