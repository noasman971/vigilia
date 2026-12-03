# CLAUDE.md

Mémoire du projet pour les prochaines sessions. À tenir à jour à chaque phase.

## Le projet

Vigilia (nom provisoire) : app de prière selon les livres de 1962, gratuite, open source, hors ligne,
sans compte. Expo + TypeScript, Android et iOS. Spécification complète : `PROMPT_CLAUDE_CODE.md`.
Historique des réflexions : `docs/reflexions-initiales.md`.

**Phase en cours : 0 (fondations)**, branche `feature/phase-0-fondations`. Ne pas commencer la phase 1
sans la validation du propriétaire.

Tout est vérifié ; la phase 0 attend la relecture et le merge de la PR `noasman971/vigilia#1` par le
propriétaire. CI verte sur GitHub au premier passage (jobs « Qualité » et « Contenu », 3 décembre 2026).

Vérifié en local : toutes les commandes de la phase, `expo export --platform android`,
`expo install --check`, `expo-doctor` (20/20), et l'ouverture de l'app dans Expo Go 58.0.6 sur l'AVD
`Pixel_9`, thèmes clair et sombre. `npm audit --omit=dev` signale 3 alertes modérées
(`minimatch` via `@expo/fingerprint`, dans `expo`) : sous le seuil `high` de la CI, correctif
seulement par un retour à Expo 52.

## Façon de travailler

- Phase par phase (spec, section 7). À la fin : `typecheck`, `lint`, `format:check`, `test`,
  `verifier-droits` passent ; résumé (ce qui marche, test manuel, ce qui reste) ; **arrêt et attente**.
- Décision importante non tranchée : **2 options avec une recommandation**, puis demander.
- Vérifier versions et API réelles (`npm view`, `node_modules`, `--help`, `npx expo install`,
  `npx expo-doctor`). Ne pas deviner.
- Distinguer **vérifié**, **supposé**, **pas testé**.
- Une fonctionnalité n'est pas finie tant que sa documentation (`docs/`) n'est pas à jour.

## Règles absolues

- **Textes** : n'inventer, ne compléter, ne corriger, ne « moderniser » aucun texte liturgique ou
  biblique. Un texte absent s'affiche absent. Traduction proposée : depuis le latin, marquée `brouillon`,
  publiée seulement après relecture humaine notée (relecteur, date).
- **Rubriques** : ne jamais trancher seul. Citer la règle (*Rubricæ generales* 1960 ou fichier de
  Divinum Officium) et demander.
- **Droits** : liste blanche `libre`, `licence_ouverte`. Rien sans fiche dans `content/sources/`.
  `verifier-droits` doit passer.
- **Téléchargements** : demander avant tout texte, audio, image, partition ou donnée (source, taille,
  licence). `npm run contenu:sources` ne récupère que le commit épinglé, sans le français ;
  `-- --prive` ajoute le français, jamais en CI.
- **Jamais versionnés** : bases SQLite, `content/private/`, `content/build/`, `.cache/`, le français de
  Divinum Officium, secrets et clés.
- **Ce que fait le propriétaire** : association, banque, HelloAsso, rescrit, comptes de stores, conditions,
  courriers aux ayants droit, relecteurs, mots de passe et clés, publication, merge des PR.

## Architecture

Monorepo npm workspaces (`packages/*`, `apps/*`). Détails : `docs/architecture.md`.

| Paquet | Rôle | État |
|---|---|---|
| `@vigilia/liturgy-engine` | Moteur, TypeScript pur, zéro I/O, sans types Node | Conditions de rubriques (`vero`, `traiterLignes`) |
| `@vigilia/content-schema` | Statuts, fiches (zod), manifeste des actifs, schéma SQL | Fait |
| `@vigilia/content-builder` | Copie de Divinum Officium, construction des bases, droits (Node) | Fait |
| `@vigilia/content-reader` | Lecture de la base derrière une interface | Interface seule |
| `@vigilia/liturgy-cli` | Commandes `day` et `mass` | Aide seulement |
| `@vigilia/mobile` | Expo SDK 58, Expo Router | Écran vide |
| `@vigilia/website` | Astro (phase 11) | Emplacement |

Chaque paquet exporte `./src/index.ts`, sans compilation. Dépendances internes en version `"0.0.0"`.

## Commandes (racine)

```
npm install                              # une fois ; recrée les liens node_modules/@vigilia/*
npm run typecheck | lint | format | format:check | test
npm run verifier-droits                  # code 1 : problème ; code 2 : contrôle impossible
npm run contenu:sources                  # .cache/divinum-officium au commit épinglé, sans le français (réseau)
npm run contenu:sources -- --prive       # ajoute le français, pour la base privée (réseau)
npm run contenu:construire               # content/build/public.sqlite
npm run contenu:construire -- --prive    # content/private/prive.sqlite (le « -- » est nécessaire)
npm run test:contenu                     # exige la base publique
npm run android -w @vigilia/mobile       # Expo Go ; poser $env:EXPO_NO_TELEMETRY = "1" avant
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/setup-windows.ps1
```

Un seul paquet : `npm run test -w @vigilia/<paquet>`, `npx eslint packages/<paquet>`.
`npm test` n'exige jamais la base ni le réseau.

## Emplacement des données

| Quoi | Où | Git |
|---|---|---|
| Commit épinglé de Divinum Officium | `packages/content-builder/divinum-officium.json` | suivi |
| Copie de Divinum Officium | `.cache/divinum-officium` (ne pas la modifier à la main) | ignoré |
| Fiches de sources, manifeste des actifs | `content/sources/*.json` | suivi |
| Base publique | `content/build/public.sqlite` | ignoré |
| Base privée (français) | `content/private/prive.sqlite` | ignoré, jamais diffusé |
| Schéma SQL | `packages/content-schema/src/database-schema.ts` | suivi |

## Conventions

- **Git** : jamais sur `main` ; branches `feature/`, `fix/`, `content/`, `docs/`, `refactor/`, `test/`,
  `chore/` ; Conventional Commits avec le pourquoi ; PR claire, CI verte, **ne jamais merger soi-même** ;
  un tag par phase validée ; `CHANGELOG.md` à jour. Dépôt privé jusqu'à validation des droits.
- **Langue** : code et identifiants en anglais ; commentaires et `.md` en français, phrases courtes.
  Le code repris du prototype (`conditions.ts`, `textes.ts`, `import.ts`) garde ses noms français
  jusqu'à la phase 1.
- **Nommage** : verbe + complément (`computeEasterDate`), booléens en question (`isPaschaltide`), types
  métier précis (`LiturgicalDay`). Termes latins gardés quand ils sont précis.
- **TypeScript** : `strict`, pas de `any`, imports relatifs en `.ts`, `import type`, ni `enum` ni
  `namespace` ni propriétés de paramètre. TSDoc sur le public. Pas de `Date` avec heure dans le moteur.
- **Tests** : Vitest. `test/` sans base ; `packages/content-builder/test-contenu/` avec la base.
- **Format** : Prettier, sauf les `.md` (écrits à la main). Lancer `npm run format` après avoir écrit
  un `package.json`.
- **Lint** : config racine pour `packages/*` ; `apps/mobile` a la sienne et son script `lint`.
- **Médias** : toute image, police, audio, vidéo, partition, document ou fichier binaire entre dans
  `content/sources/actifs.json`, avec un statut publiable et son SHA-256. Sous `content/`, seules les
  fiches `content/sources/*.json` sont admises.

## Pièges rencontrés

- **FTS5** : `node:sqlite` de Node 22.14 n'a pas FTS5 (« no such module: fts5 »). L'index de recherche
  sera créé par l'app.
- **Git Bash et chemins** : un argument qui commence par `/` est converti en chemin Windows
  (`/web/www/` devient `C:/Program Files/Git/web/www/`). Pour `git sparse-checkout` à la main, préfixer
  par `MSYS_NO_PATHCONV=1`. Les scripts npm ne sont pas touchés (ils appellent Git depuis Node).
- **Antislashs** : certains outils réduisent `\\` en `\` dans les commandes. Écrire les fichiers qui en
  contiennent avec l'outil d'écriture de fichiers, pas avec un heredoc.
- **Java** : `java` sur le PATH est une 1.8. Un JDK 21 est installé (Temurin dans
  `C:\Program Files\Eclipse Adoptium\`, et le `jbr` d'Android Studio). Gradle lit `JAVA_HOME` : il doit
  désigner un JDK 17 ou plus.
- **Disque C: presque plein** (0,9 Go libres le 3 décembre 2026, 5,6 Go après le déplacement de l'AVD).
  L'émulateur refuse alors de démarrer (« not enough disk space »). L'AVD `Pixel_9` est donc sur D:
  (`D:\Android\avd\Pixel_9.avd`, désigné par `path=` dans `%USERPROFILE%\.android\avd\Pixel_9.ini`).
  L'APK d'Expo Go 58.0.6 est gardé dans `D:\Android\telechargements\expo-go-58.0.6\`. Préférer D: pour
  tout gros fichier.
- **OneDrive** : le dépôt est dans OneDrive ; `node_modules` et `.cache` y sont synchronisés. Verrous
  de fichiers (EPERM) possibles. Le déplacer hors de OneDrive (par exemple `C:\dev\vigilia`) est conseillé.
- **npm et `--`** : `npm run contenu:construire -- --prive`. Sans `--`, npm prend `--prive` pour lui.
- **`npm run … --workspaces`** échoue par « No workspaces found » s'il n'existe aucun workspace.
- **ESLint 9** n'utilise qu'une configuration par exécution : celle trouvée en remontant depuis le
  dossier courant. Passer un fichier ignoré en argument donne un avertissement, donc un échec avec
  `--max-warnings 0`.
- **PowerShell 5.1** : `scripts/setup-windows.ps1` doit rester en UTF-8 **avec BOM** et CRLF, sinon les
  accents sont abîmés.
- **Expo CLI** envoie de la télémétrie : `$env:EXPO_NO_TELEMETRY = "1"`.
- **Lockfile** : ajouter une dépendance (même entre paquets `@vigilia/*`) demande `npm install`, sinon
  `npm ci` échoue en CI.
- **Téléchargements implicites dans `.cache/divinum-officium`** : la copie est partielle et garde GitHub
  comme « promisor remote ». `git ls-files --eol`, `git show`, `git log -p`… y téléchargent les fichiers
  absents sans prévenir (vu pendant une relecture : 43 petits paquets). Toujours `git --no-lazy-fetch`
  (ou `GIT_NO_LAZY_FETCH=1`) dans ce dossier ; le code le fait déjà.
- **React en double** : les « peer dependencies » d'`expo-router` (`react-dom`, gesture-handler,
  reanimated, worklets) doivent être déclarées dans `apps/mobile/package.json` aux versions du SDK, sinon
  npm installe un second React. Après tout ajout : `npx expo install <paquet>`, puis `npx expo-doctor`.
- **Sauvegarde Android** : Expo met `allowBackup` à `true` par défaut ; `app.json` le met à `false`
  (données sensibles). `VIBRATE` est bloquée : à rétablir en phase 6 pour le chapelet.
- **Restaurer un fichier par Git** (`git restore`, `git checkout -- …`) : demander d'abord au propriétaire,
  surtout pour `PROMPT_CLAUDE_CODE.md`, son document.

## Dette connue (phase 1)

- Champs de données créés en phase 0 en français : fiches (`nom`, `auteurs`, `edition`, `lien`, `statut`,
  `preuve`, `relecture`, `relecteur`), manifeste (`actifs.json`, `actifs`, `chemin`, `origine`, `licence`,
  `statut`, `sha256`), et les aides ajoutées à `import.ts` (`lireOuArreter`, `sansFiche`, `retenues`,
  `arreter`). À renommer en anglais avec le schéma définitif, ou à justifier par une ADR validée.
- Tri du contenu « latin » : anglais (`Comment`, quelques leçons) et ordinaire de 1970 (`Ordo/OrdoN`,
  `Ordo/Ordo67`) dans la base publique. Voir l'ADR 0006.
- Brouillons de comparaison du prototype dans `.cache/brouillons/` (non versionnés) : point de départ
  de `tools/reference/`. Voir `docs/fidelite.md`.

## Décisions ouvertes (à soumettre au propriétaire)

- `PROMPT_CLAUDE_CODE.md`, section 2 : réécrite pendant la phase 0 sans validation, et la section 10
  renvoie encore à `socle-liturgique/`. (A) le propriétaire la restaure (`git restore PROMPT_CLAUDE_CODE.md`) ;
  (B) il valide la réécriture et la ligne « Lis entièrement ce document… » de la section 10 est mise à jour.
- ESLint 9 (recommandé) ou 10 : `docs/decisions/0005-monorepo-npm-workspaces.md`.
- Droits des numérisations du latin, et tri du contenu (anglais, ordinaire de 1970) :
  `docs/decisions/0006-divinum-officium-reference-latine.md` (**proposée**).
- Pas de version web de l'app (appliqué) ; outil de test de l'app (phase 3) : `docs/decisions/0001-expo-typescript.md`.
- Français de Divinum Officium hors de la CI : appliqué (dossiers privés récupérés par `-- --prive`), à valider.
- Node de la CI : `.nvmrc` fixé à 22.14.0 (appliqué) ; une matrice 22.x reste possible. Vérifications
  obligatoires sur `main`.
- Hook pre-commit qui lance `verifier-droits` (`simple-git-hooks` ou `husky`) : proposé, non installé.
- Dépôt dans OneDrive : le déplacer, par exemple dans `C:\dev\vigilia` (bases et `.cache` y sont
  synchronisés dans le cloud).
- Questions de la spec : missel et bréviaire de référence, relecteurs, propres diocésains, nom définitif.
