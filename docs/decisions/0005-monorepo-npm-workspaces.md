# 0005. Monorepo npm workspaces et outillage

- Date : 2026-12-03
- Statut : **acceptée**, point ESLint compris (ESLint 9, option A), le 3 décembre 2026. Décisions
  techniques déléguées par le propriétaire.

## Contexte

- Le moteur liturgique sert à l'app, à la CLI et au site.
- La construction du contenu tourne dans Node.
- Un seul dépôt, une seule CI, des versions d'outils communes.

## Options

| Option | Pour | Contre |
|---|---|---|
| **(A) npm workspaces** | Livré avec Node, rien à installer ; pris en charge par Expo | Moins de fonctions que les outils dédiés |
| (B) pnpm workspaces | Rapide, strict sur les dépendances | Outil de plus à installer et à documenter |
| (C) Yarn | Mûr | Outil de plus |
| (D) Nx ou Turborepo par-dessus | Cache de tâches | Inutile à cette taille |

## Choix

**(A)** : `"workspaces": ["packages/*", "apps/*", "tools/*"]`. Les paquets exportent `./src/index.ts`
sans compilation. `tools/*` est ajouté en phase 1, pour l'outil de comparaison `tools/reference`
([ADR 0007](0007-schema-definitif-du-contenu.md), section 6).

### TypeScript (`tsconfig.base.json`)

| Option | Raison (vérifiée) |
|---|---|
| `module` et `moduleResolution` : `nodenext` | Résolution réelle de Node : extension obligatoire sur les imports relatifs (sinon TS2835), champ `exports` respecté. « bundler » écarté : il laisse passer des imports sans extension qui cassent dans Node |
| `allowImportingTsExtensions` + `noEmit` | Imports en `.ts`, exécutés tels quels par Node |
| `verbatimModuleSyntax` | Un type importé sans `import type` plante dans Node 22.14 ; TypeScript le signale (TS1484) |
| `erasableSyntaxOnly` | `enum` fait planter Node (`ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX`) ; TypeScript le refuse (TS1294) |
| `types: []` | TypeScript 6 n'inclut plus `@types` d'office : le moteur n'a ni Node ni DOM |
| `strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`, `noFallthroughCasesInSwitch` | Rigueur |

- Pas de `tsconfig.json` à la racine : chaque workspace a le sien.
- TypeScript 6 refuse `baseUrl` et `moduleResolution: node` (TS5101, TS5107).
- L'app étend `["../../tsconfig.base.json", "expo/tsconfig.base"]`, Expo en dernier (testé dans une copie).
- Scripts Node : `node --experimental-strip-types --disable-warning=ExperimentalWarning` (Node 22.14).

### Versions des outils

| Outil | Version | Raison |
|---|---|---|
| Node | `>=22.13` (`.nvmrc` : 22.14.0) | `node:sqlite` et retrait des types ; testé avec 22.14.0 |
| TypeScript | ~6.0.3 | Voir [0001](0001-expo-typescript.md) |
| ESLint, `@eslint/js` | ^9.39.5 | Voir « ESLint 9 ou 10 » |
| typescript-eslint | ^8.74.0 | Dernière ; accepte ESLint 9 et 10, TypeScript jusqu'à 6.0.x |
| Prettier | 3.10.2, version exacte | Même un patch peut changer le formatage |
| Vitest | ^5.1.2 | Demande Node ^22.12 et vite (8.4.1 installé par npm) ; charge `node:sqlite` sans réglage |
| `@types/node` | ^22.20.7 | Aligné sur Node 22 ; contient `node:sqlite` |
| zod | ^4.6.7 | Validation des fiches ; vérifié avec TypeScript 6 et Node 22.14 |

### Lint et format

- ESLint en configuration « flat » à la racine, pour `packages/*` et `tools/*`. `apps/mobile` a sa propre
  configuration (`eslint-config-expo`) et son script `lint`, et la racine l'exclut : ESLint 9 n'utilise
  qu'une configuration par exécution.
- Les paquets n'ont pas de script `lint` : la racine les analyse en une passe.
- Prettier n'est pas appliqué aux `.md`, rédigés à la main.

### CI

`actions/checkout@v7`, `actions/setup-node@v7`, `actions/cache/restore@v6` et `actions/cache/save@v6`,
épinglées par version majeure (dernières versions vérifiées le 3 décembre 2026).

## ESLint 9 ou 10 (tranché le 3 décembre 2026)

npm marque ESLint 9.39.5 « no longer supported ». ESLint 10 existe (10.16.0), mais Expo SDK 58 ne
l'accepte pas : `expo lint` exige `eslint ^9.0.0`, et les dépendances d'`eslint-config-expo` 58.0.4 aussi
(`eslint-plugin-react` 7.37.5, `eslint-plugin-import` 2.32.0).

- **(A, retenue)** rester sur ESLint 9 et passer à 10 quand Expo l'acceptera.
  ESLint ne sert qu'au développement.
- (B) ESLint 10 à la racine et ESLint 9 dans `apps/mobile` : deux versions majeures, risque de conflit.

Décision : **(A)**, le 3 décembre 2026, par délégation du propriétaire. À revoir à chaque nouveau SDK
d'Expo.

## Conséquences

- `npm install` une fois à la racine crée les liens `node_modules/@vigilia/*`.
- Ajouter une dépendance entre paquets désynchronise le lockfile : relancer `npm install`, sinon `npm ci`
  échoue en CI.
- Prettier formate les `package.json` comme npm : lancer `npm run format` après en avoir écrit un.
- **À vérifier** : configuration automatique de Metro en monorepo (Expo SDK 52 et plus) dans une vraie
  exécution de l'app.
- Option à décider : une matrice CI qui ajoute la dernière 22.x à 22.14.0. Aujourd'hui, la CI lit
  `.nvmrc` (`node-version-file`) et ne teste que 22.14.0.
