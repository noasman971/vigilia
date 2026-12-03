# Architecture

État : phase 0, en attente de validation (3 décembre 2026). Ce qui est prévu est marqué **À venir**.

## Vue d'ensemble

Vigilia est un monorepo **npm workspaces** : `packages/*` et `apps/*`.
Le moteur liturgique ne dépend ni d'Expo ni de React : il tourne dans Node, l'app et le site.

```
vigilia/
├── package.json             scripts racine, outils communs (TypeScript, ESLint, Prettier, Vitest, zod)
├── tsconfig.base.json       options TypeScript communes, étendues par chaque workspace
├── eslint.config.js         ESLint « flat » des paquets (apps/mobile a la sienne)
├── packages/
│   ├── liturgy-engine/      moteur : TypeScript pur, zéro I/O
│   ├── content-schema/      statuts de droits, fiches de sources, schéma SQLite (zod, sans I/O)
│   ├── content-builder/     récupération de Divinum Officium, construction de la base, droits (Node)
│   ├── content-reader/      lecture de la base derrière une interface (squelette)
│   └── liturgy-cli/         ligne de commande de test (squelette)
├── apps/
│   ├── mobile/              app Expo SDK 58, Expo Router (écran vide)
│   └── website/             emplacement réservé du site Astro (phase 11)
├── content/
│   ├── sources/             fiches de droits versionnées (*.json) et manifeste des actifs
│   ├── build/               base publique générée : ignorée par Git
│   └── private/             base privée générée : ignorée par Git
├── scripts/                 setup-windows.ps1 : vérification de l'environnement
├── .github/workflows/       CI : jobs « Qualité » et « Contenu »
└── docs/
```

`.cache/divinum-officium` contient la copie partielle de Divinum Officium. Il est ignoré par Git.
Toute commande Git lancée à la main dans ce dossier prend `--no-lazy-fetch` : sinon, lire un fichier
absent de la copie le télécharge depuis GitHub sans prévenir.

## Paquets

| Paquet | Dossier | Tourne dans | Dépend de | État en phase 0 |
|---|---|---|---|---|
| `@vigilia/liturgy-engine` | `packages/liturgy-engine` | Node, app, site | rien | Conditions de rubriques (`vero`, `traiterLignes`) portées de Divinum Officium |
| `@vigilia/content-schema` | `packages/content-schema` | Node, app, site | `zod` | Statuts, fiches, manifeste des actifs, schéma SQL |
| `@vigilia/content-builder` | `packages/content-builder` | Node seulement | `content-schema`, `liturgy-engine`, `zod` | Scripts `sources`, `construire`, `verifier-droits`, `test:contenu` |
| `@vigilia/content-reader` | `packages/content-reader` | Node et app | rien | Types et interface `ContentReader`, sans implémentation |
| `@vigilia/liturgy-cli` | `packages/liturgy-cli` | Node | rien | Affiche l'aide ; `day` et `mass` répondent « phase 2 » |
| `@vigilia/mobile` | `apps/mobile` | Android, iOS | Expo SDK 58 | Un écran « Application en construction » |
| `@vigilia/website` | `apps/website` | — | rien | `package.json` minimal, sans script |

Les dépendances entre paquets sont déclarées en version exacte `"0.0.0"`. npm les relie par un lien
dans `node_modules/@vigilia/`. Chaque paquet exporte `./src/index.ts` (champ `exports`) : pas de
compilation, Node et Vitest lisent le TypeScript directement.

Chaque README de paquet détaille son API.

## Parcours d'un texte, de la source à l'écran

| Étape | Commande ou code | Résultat | État |
|---|---|---|---|
| 1. Épingler la source | `packages/content-builder/divinum-officium.json` | Dépôt, commit `12159e71…`, dossiers à récupérer | Fait |
| 2. Récupérer | `npm run contenu:sources` (`src/fetch-divinum-officium.ts`) | Copie superficielle, partielle et sparse dans `.cache/divinum-officium` : dossiers publics seulement ; `-- --prive` ajoute le français. Rien à faire si la copie est prête. Refus si elle est à un autre commit ou modifiée à la main | Fait |
| 3. Lire les droits | `content/sources/*.json`, validées par `content-schema` | Une fiche invalide arrête tout | Fait |
| 4. Filtrer | Liste blanche `libre`, `licence_ouverte` | Le français (`a_clarifier`) reste hors de la base publique | Fait |
| 5. Lire et résoudre | `Corpus` (`src/textes.ts`) | Sections, héritages, renvois `@Fichier:Section:substitutions`. Conditions tranchées pour 1960 par `vero` et `traiterLignes` ; ce qui dépend du jour reste brut | Fait |
| 6. Écrire | `npm run contenu:construire` (`src/import.ts`) | `content/build/public.sqlite` ; avec `-- --prive`, `content/private/prive.sqlite` | Fait |
| 7. Contrôler | `npm run verifier-droits`, `npm run test:contenu` | Échec si un texte, un média, une base ou une licence de dépendance viole les règles. Limite : la langue d'un texte vient de son dossier (voir [modele-de-donnees.md](modele-de-donnees.md)) | Fait |
| 8. Calculer le jour | `liturgy-engine` | Fête, classe, couleur, propre de la messe | **À venir** (phase 2) |
| 9. Lire la base | `content-reader` : `node:sqlite` (CLI), `expo-sqlite` (app) | Textes et source de chaque texte | **À venir** (phases 2 et 3) |
| 10. Afficher | `apps/mobile` | Texte, langue déclarée, source sous chaque texte | **À venir** (phases 3 et 4) |

Les 205 textes latins qui dépendent du jour (`dynamique = 1`) gardent leurs conditions dans la base.
Le moteur les évaluera au moment de l'affichage (phase 2).

## TypeScript et exécution

- `tsconfig.base.json` : `strict`, `noUncheckedIndexedAccess`, `module` et `moduleResolution` en
  `nodenext`, `verbatimModuleSyntax`, `erasableSyntaxOnly`, `allowImportingTsExtensions`, `noEmit`.
  Raisons détaillées dans [l'ADR 0005](decisions/0005-monorepo-npm-workspaces.md).
- `types: []` par défaut : le moteur n'a ni Node ni DOM. Les paquets Node ajoutent `"types": ["node"]`.
- Les scripts Node tournent avec `node --experimental-strip-types --disable-warning=ExperimentalWarning`.
  Imports relatifs avec l'extension `.ts`. Pas d'`enum`, pas de `namespace`, `import type` pour les types.
- L'app étend `../../tsconfig.base.json` puis `expo/tsconfig.base` (Expo en dernier).

## Outils

| Outil | Portée | Remarque |
|---|---|---|
| ESLint 9 (`eslint.config.js`) | Racine et `packages/*` | `apps/mobile` est exclu : elle a sa config (`eslint-config-expo`) et son script `lint` |
| Prettier 3.10.2 | Tout sauf `*.md`, `.cache`, bases, `package-lock.json` | Les `.md` sont rédigés à la main |
| Vitest 5 | `test/` de chaque paquet | `npm test` n'exige ni base ni réseau |
| Vitest 5 | `packages/content-builder/test-contenu/` | `npm run test:contenu` : exige la base publique |

## Intégration continue

`.github/workflows/ci.yml`, sur chaque pull request et chaque push sur `main` :

- **Qualité** : `npm ci`, refus de toute base versionnée, typecheck, lint, format, tests, droits et
  licences des dépendances (`verifier-droits`), alertes de sécurité (`npm audit --omit=dev --audit-level=high`).
- **Contenu** : dossiers publics de Divinum Officium (mis en cache selon `divinum-officium.json`, clé
  `divinum-officium-public-…`), refus du français, base publique, refus d'une base privée, `test:contenu`,
  droits.

Les actions sont épinglées par empreinte de commit, la version en commentaire. Node vient de `.nvmrc`
(22.14.0, comme en local).

À vérifier : la CI n'a encore jamais tourné sur GitHub (branche non poussée).

## À venir

- `tools/reference/` : comparaison avec le moteur Perl de Divinum Officium (phase 1).
- `content/original/` : textes de l'association, relus (phase 7).
- Schéma définitif et noms anglais du code repris (phase 1).
- Site Astro dans `apps/website` (phase 11).
