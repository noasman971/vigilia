# Architecture

État : phase 2 finie, « Calendrier et messe » (lots P00 à P17, du 4 au 23 décembre 2026). Ce qui est
prévu est marqué **À venir**.

## Vue d'ensemble

Vigilia est un monorepo **npm workspaces** : `packages/*`, `apps/*` et `tools/*`.
Le moteur liturgique ne dépend ni d'Expo ni de React : il tourne dans Node, l'app et le site.

```
vigilia/
├── package.json             scripts racine, outils communs (TypeScript, ESLint, Prettier, Vitest, zod)
├── tsconfig.base.json       options TypeScript communes, étendues par chaque workspace
├── eslint.config.js         ESLint « flat » des paquets et des outils (apps/mobile a la sienne)
├── packages/
│   ├── liturgy-engine/      moteur : TypeScript pur, zéro I/O
│   ├── content-schema/      statuts de droits, fiches de sources, schéma SQLite v2, contrat du moteur (sans I/O)
│   ├── content-builder/     copie de Divinum Officium, construction des bases, tri, droits (Node)
│   ├── content-reader/      lecture de la base : instantané du calendrier, textes (sans Node ; ./node à part)
│   └── liturgy-cli/         ligne de commande de test (day, mass) ; tests du moteur avec la base
├── tools/
│   └── reference/           comparaison avec le moteur Perl de Divinum Officium, non-régression, mesure (Node, Perl)
├── apps/
│   ├── mobile/              app Expo SDK 58, Expo Router (écran vide)
│   └── website/             site Astro, statique : accueil, messe du jour, calendrier, prières, pages d'information
├── content/
│   ├── sources/             fiches de droits (*.json) et manifeste des actifs (assets.json), versionnés
│   ├── build/               base publique et son rapport, générés : ignorés par Git
│   └── private/             base privée et son rapport, générés : ignorés par Git
├── scripts/                 setup-windows.ps1 : vérification de l'environnement
├── .github/workflows/       CI : jobs « Qualité », « Contenu » et « Liturgie »
└── docs/
```

`.cache/` est ignoré par Git. Il contient :

- `.cache/divinum-officium` : la copie partielle de Divinum Officium. Toute commande Git lancée à la
  main dans ce dossier prend `--no-lazy-fetch` : sinon, lire un fichier absent de la copie le
  télécharge depuis GitHub sans prévenir.
- `.cache/reference/` : les bases de la phase 0 (`public-phase-0.sqlite`, `prive-phase-0.sqlite`,
  gardées pour comparer, à ne pas supprimer) et les rapports de `tools/reference` ; depuis la
  phase 2, l'oracle du calendrier et de la messe dans `.cache/reference/liturgy/oracle/`.

## Paquets

| Paquet | Dossier | Tourne dans | Dépend de | État |
|---|---|---|---|---|
| `@vigilia/liturgy-engine` | `packages/liturgy-engine` | Node, app, site | `content-schema` (`import type` seulement, depuis le lot P05) | Conditions de rubriques (`evaluateCondition`, `processConditionalLines`) portées de Divinum Officium ; en phase 2 (lot P03), lecture des renvois et substitutions à la façon de Perl (`src/text/perl-substitution.ts`), déplacées de `content-builder` ; (lot P04) échappement « ~ » des lignes déjà traitées, appliqué par le constructeur (`src/text/escapes.ts`) ; (lot P07) dates : Pâques, Avent, lettres dominicales, semaines, clés du temporal et du sanctoral (`src/dates/`) ; (lot P08) registre des décisions de rubriques, politiques, point de décision `applyDecision` et explication (`src/rubric-decisions/`, `src/explanation/`, `src/settings.ts`) ; (lot P09) en-têtes des fichiers, transferts T1 à T17 par règles, candidats du temporal et du sanctoral d'un jour, douze points de décision branchés (`src/data/`, `src/calendar/`) ; (lot P10) occurrence, préséance, classe, tableau n. 91 en étiquettes, inversions latentes, neuf points de décision de plus (`src/precedence/`, `src/compute-day.ts`) ; (lot P11) commémoraisons de Laudes et de la messe, cinq points de décision de plus (`src/commemorations/`) ; (lot P12) plan de la messe `planMass` : jour de la messe, messes du jour, formulaire, Gloria, Credo, préface, Communicantes, Hanc igitur, renvoi, dernier Évangile, couronnement, douze points de décision de plus (`src/mass/`, règles dans `docs/messe.md`) ; (lot P13) composition des propres `composeMass` : lecture des textes du jour (variantes, conditions, renvois gardés, `src/text/`), dix sections de la messe, oraisons et mémoires, Quatre-Temps, Mandatum (`src/mass/`), et parties que la règle ajoute avant et après la messe, « Full text » compris (`src/mass/added-parts.ts`, 23 décembre 2026) ; (lot P14) couleur de l'office et de chaque messe, avec ses parties, huit points de décision de plus (`src/color/`, règles dans `docs/calendrier.md`) |
| `@vigilia/content-schema` | `packages/content-schema` | Node, app, site | `zod` | Statuts, fiches, manifeste des actifs, schéma SQL version 2 (table `temporal_substitutions`, lot P06) ; contrat entre le moteur et les données (`src/engine-data.ts` : `CalendarData`, `TextLookup`, `FixedCalendarEntry`…, types seulement), depuis le lot P05 |
| `@vigilia/content-builder` | `packages/content-builder` | Node seulement | `content-schema`, `liturgy-engine`, `zod` | Scripts `contenu`, `contenu:sources`, `contenu:construire`, `verifier-droits`, `test:contenu` ; tri du contenu, contrôle de langue, empreinte, comparaison de deux bases ; remplacements du temporal de 1960 (`Generale.txt`, lot P06) |
| `@vigilia/content-reader` | `packages/content-reader` | Node et app | `content-schema` | Lecture synchrone pour le moteur (lot P05) : `readCalendarData`, `createTextLookup` sur un `SqlRows` minimal, versions en mémoire pour les tests ; adaptateur `node:sqlite` dans le sous-chemin `./node` (`openContentDatabase`, lecture seule, version contrôlée, `ContentDatabaseError` ; une transaction de lecture gardée jusqu'à la fermeture, lot P17). Interface asynchrone `ContentReader` (app) encore sans implémentation |
| `@vigilia/liturgy-cli` | `packages/liturgy-cli` | Node | `liturgy-engine`, `content-reader` (lot P09) | `day` et `mass` (lot P16 : syntaxe de l'ADR 0008, section 9 ; `runCommandLine` pure, base ouverte par l'hôte Node de `cli.ts`). Tests du moteur avec la base (`test:contenu`, lot P09 ; invariant n. 91 et tableau d'occurrence, lot P10 ; jours des décisions des commémoraisons, lot P11 ; plan de la messe, lot P12 ; composition des propres, lot P13 ; jours des décisions de la couleur, lot P14 ; exemples des décisions de rubriques, une fois par option, lot P15 ; cas limites et ligne de commande, lot P16), car le moteur ne dépend pas du lecteur, même en test |
| `@vigilia/reference-comparison` | `tools/reference` | Node, Perl | `content-builder`, `content-reader` (instantané `CalendarData`, lot P09 ; lecture des textes `createTextLookup`, lot P13), `content-schema`, `liturgy-engine` (dates, lot P07 ; registre des décisions, lot P08 ; calendrier, lot P09 ; occurrence et classe, lot P10 ; commémoraisons, lot P11 ; plan de la messe, lot P12 ; composition des propres `composeMass`, lot P13 ; couleur, lot P14), `zod` | Scripts `contenu:comparer`, `contenu:non-regression` et, depuis la phase 2, `liturgie:oracle`, `test:oracle` (lot P01) et `liturgie:comparer` (lot P02) ; rapports d'impact de chaque option (`--decision`, un fichier par option) et méta-tests du dossier de validation `docs/validation-des-rubriques.md` (lot P15) ; `liturgie:mesurer`, durée du calcul d'un jour (lot P17) |
| `@vigilia/mobile` | `apps/mobile` | Android, iOS | Expo SDK 58 | Un écran « Application en construction » |
| `@vigilia/website` | `apps/website` | Node (construction), navigateur | `liturgy-engine`, `content-reader`, Astro | Accueil, calendrier et messe du jour, calculés à la construction avec la base publique ; images et textes français lus à part, aperçu local avec les fichiers privés ; pages d'information à compléter et à relire ; rien en ligne ([README](../apps/website/README.md)) |

Les dépendances entre paquets sont déclarées en version exacte `"0.0.0"`. npm les relie par un lien
dans `node_modules/@vigilia/`. Chaque paquet exporte `./src/index.ts` (champ `exports`) : pas de
compilation, Node et Vitest lisent le TypeScript directement. `content-reader` exporte en plus
`./node` (`src/node/open-content-database.ts`), que l'app n'importe jamais.

Chaque README de paquet détaille son API.

## Contrat entre le moteur et les données

Décidé par [l'ADR 0008](decisions/0008-moteur-du-calendrier-et-de-la-messe.md), sections 4.2 et 4.3 ;
en place depuis le lot P05 de la phase 2.

```
@vigilia/content-schema     src/engine-data.ts : CalendarData, TextLookup, FixedCalendarEntry… (types)
   ▲ import type                ▲
@vigilia/liturgy-engine     @vigilia/content-reader   readCalendarData, createTextLookup (sans Node)
                                                      ./node : openContentDatabase (node:sqlite)
```

- Le moteur ne lit pas la base : il reçoit un instantané immuable `CalendarData` (fêtes fixes, en-têtes
  `[Rank]`, `[Rule]`, `[Officium]`, `[Name]` et commémoraisons de chaque fichier latin, libellés de
  `Psalterium/Comment`, remplacements du temporal) et un `TextLookup` synchrone pour la composition.
- Ni le moteur ne dépend du lecteur, ni le lecteur du moteur, même en test (ESLint le contrôle dans
  le moteur). La CLI et `tools/reference` les relient.
- `content-reader` a deux configurations TypeScript : `tsconfig.json` sans types Node (`src` sauf
  `src/node`, `test` sauf `test/node`) ; `tsconfig.node.json` avec (`src/node`, `test/node`,
  `test-content`). `typecheck` lance les deux.
- Les requêtes sont écrites une fois ; l'adaptateur `SqlRows` fait quelques lignes (`node:sqlite`
  maintenant, `expo-sqlite` en phase 3, API synchrone **supposée**).

## Parcours d'un texte, de la source à l'écran

| Étape | Commande ou code | Résultat | État |
|---|---|---|---|
| 1. Épingler la source | `packages/content-builder/divinum-officium.json` | Dépôt, commit `12159e71…`, dossiers à récupérer, corpus, dossiers lus, règles de tri | Fait |
| 2. Récupérer | `npm run contenu:sources` (`src/fetch-divinum-officium.ts`) | Copie superficielle, partielle et sparse dans `.cache/divinum-officium` : dossiers publics seulement ; `-- --prive` ajoute le français. Rien à faire si la copie est prête ; complétée par `git sparse-checkout add` s'il manque un dossier. Refus si elle est à un autre commit ou modifiée à la main | Fait |
| 3. Lire les droits | `content/sources/*.json`, validées par `content-schema` | Une fiche invalide arrête tout | Fait |
| 4. Filtrer les sources | Liste blanche `libre`, `licence_ouverte` | Le français (`a_clarifier`) reste hors de la base publique | Fait |
| 5. Lire et résoudre | `DivinumOfficiumCorpus` (`src/divinum-officium-corpus.ts`) | Sections, héritages, renvois `@Fichier:Section:substitutions` selon la sémantique de Perl (substitutions : `applyInclusionSubstitutions` du moteur). Conditions tranchées pour 1960 par `evaluateCondition` et `processConditionalLines` ; ce qui dépend du jour reste brut | Fait |
| 6. Trier | `src/content-exclusions.ts`, règles `exclusions` de `divinum-officium.json` | 321 lignes latines écartées, chacune par une règle nommée | Fait |
| 7. Écrire | `buildContentDatabase` (`src/content-database-builder.ts`), lancé par `npm run contenu` ou `contenu:construire` | `content/build/public.sqlite` et `public-report.json` ; avec `-- --prive`, `content/private/prive.sqlite` | Fait |
| 8. Contrôler | `npm run verifier-droits`, `npm run test:contenu` | Échec si un texte, un média, une base ou une licence de dépendance viole les règles ; schéma, empreinte, exclusions et contrôle de langue de la base publique | Fait |
| 9. Comparer | `npm run contenu:comparer` (`tools/reference`) | Chaque section face au moteur Perl de Divinum Officium ; écarts classés (voir [fidelite.md](fidelite.md)) | Fait |
| 10. Calculer le jour | `liturgy-engine` | Fête, classe, couleur, propre de la messe | Moteur : fait (lots P07 à P14 : dates, calendrier, préséance, commémoraisons, plan et propres de la messe, couleur) ; CLI (`liturgy-cli day`, `mass`) : fait (lot P16) ; office : phase 5 |
| 11. Lire la base | `content-reader` : `node:sqlite` (CLI, `@vigilia/content-reader/node`), `expo-sqlite` (app) | Instantané du calendrier et textes de la composition, synchrones ; source de chaque texte | Node : fait (lot P05) ; app : **à venir** (phase 3) |
| 12. Afficher | `apps/mobile` | Texte, langue déclarée, source sous chaque texte | **À venir** (phases 3 et 4) |

`npm run contenu` enchaîne les étapes 2 à 7 en un seul processus, avec les mêmes fonctions que
`contenu:sources` et `contenu:construire`. Il ne lance pas `verifier-droits`.

Les 465 textes latins dont le contenu dépend du jour (`is_day_dependent = 1`), et les 106 variantes
sous condition, gardent leurs conditions dans la base, et leurs renvois non développés quand la cible
dépend elle-même du jour, que la messe la lit autrement que l'office, ou que Divinum Officium les
résout à l'affichage (`getrefs`) : 351 textes.
Le moteur les résout, le jour connu, pour la messe depuis le lot P13 (`liturgy-engine/src/text/` :
variante, conditions, renvois gardés, `officestring` ; [messe.md](messe.md), « Composition des
propres ») ; pour l'office, en phase 5.
Schéma et chiffres : [modele-de-donnees.md](modele-de-donnees.md).

## Comparaison et non-régression (`tools/reference`)

- `perl/dump-sections.pl` (code de Vigilia) charge `web/cgi-bin/DivinumOfficium/SetupString.pl` depuis
  la copie et fait résoudre chaque fichier latin par `setupstring`, version « Rubrics 1960 - 1960 ».
- `src/` lit cette sortie en flux, compare aux lignes `la` de la base, aux espaces près, par
  périmètre, rapproche les écarts de `classifications.json`, et compare chaque nombre, et la liste
  des textes non comparés avec la marque « ⟦manquant », à `expected-counts.json` (versionné, sans texte
  liturgique).
- `contenu:non-regression` compare deux bases texte par texte. La logique est dans `content-builder`
  (`compareContentDatabases`), qui lit aussi le schéma 0 de la phase 0.
- Rapports dans `.cache/reference/` : ils contiennent des textes, ils ne sont jamais versionnés.
- Perl : celui du PATH, ou, sous Windows, celui de Git pour Windows (trouvé par `git --exec-path`).
- `liturgie:oracle` (phase 2) : `perl/liturgy-oracle.pl` fait calculer à Divinum Officium chaque jour
  de l'office (Laudes) et chaque messe, avec les propres sur demande ; `perl/transfer-tables.pl` rend
  ses tables de transfert de 1960. Un processus Perl par (année, sortie), lu en flux, graine des
  hachages fixée, cache par manifeste, empreintes sans texte. Sorties dans
  `.cache/reference/liturgy/oracle/`, jamais versionnées.
- `liturgie:comparer` (phase 2, lot P02) : Vigilia face à l'oracle, jour par jour de 2020 à 2050, clé
  par clé, en deux passes (fidélité sous `divinum-officium`, réglages sous `current`). Le côté
  Vigilia (`src/liturgy/vigilia-side.ts`) est une interface : le comparateur ne dépend pas du moteur.
  Le côté du moteur (`src/liturgy/engine-vigilia-side.ts`) la remplit depuis le lot P07 : clé
  `temporal` (P07), candidats du calendrier (P09), gagnant et classe de l'office (P10), mémoires
  (P11), plan de la messe (P12), propres (P13), couleur (P14) ; 33 clés comparées depuis la fusion
  des pistes P13 et P14, 39 depuis le 23 décembre 2026 (parties ajoutées, titre et rang). Classement dans `liturgy-classifications.json`, nombres attendus
  dans `liturgy-expected-counts.json` (versionnés, sans texte). Il lit la base par `node:sqlite`
  (version, table `temporal_substitutions`, commit, empreinte) ; depuis le lot P09, le côté du moteur
  l'ouvre aussi par `content-reader` (`readCalendarData`), et le contrôle des tables de transfert
  confronte les 70 tables de l'oracle aux règles du moteur.
  Depuis le lot P06, il contrôle aussi que la table égale les lignes 1960 de `Generale.txt` que lit
  l'oracle.
- `test:oracle` : tests de l'oracle sur quelques dates, et des deux lectures de `Generale.txt` face à
  `load_tempora` de Divinum Officium (Perl et copie exigés), hors de `npm test`.
- `liturgie:mesurer` (lot P17) : durée du calcul d'un jour (office, plan et propres de la première
  messe), à froid et au chaud, dans un processus neuf par mode : Node, puis `node --jitless`. Le
  calcul des mesures est pur, horloge injectée (`src/liturgy/measure-engine.ts`). Sans WebAssembly,
  `--jitless` ne peut pas retirer les types : les sources sont préparées avant, puis servies par un
  chargeur (`stripped-sources.ts`, `stripped-sources-loader.mjs`). Rapport sans texte,
  `.cache/reference/liturgy/performance.json`. Résultats : [calendrier.md](calendrier.md),
  « Performance ».

Détail : `tools/reference/README.md`, [l'ADR 0007](decisions/0007-schema-definitif-du-contenu.md),
sections 6 et 7, et [l'ADR 0008](decisions/0008-moteur-du-calendrier-et-de-la-messe.md), section 8.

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
| ESLint 9 (`eslint.config.js`) | Racine, `packages/*`, `tools/*` | `apps/mobile` est exclu : elle a sa config (`eslint-config-expo`) et son script `lint`. Garde-fous (ADR 0008, section 3.7) : fonctions de 40 lignes au plus dans `packages/*/src` et `tools/*/src` (lignes vides et commentaires exclus ; pas dans les tests) ; `Date` (valeur, type, `typeof`, `globalThis.Date`) et `Intl.DateTimeFormat` interdits dans `liturgy-engine/src` ; modules de Node (`node:*` et noms nus) interdits dans `liturgy-engine` et dans `content-reader/src` hors de `src/node/` ; dans `liturgy-engine` (code et tests), `@vigilia/content-schema` par `import type` et `export type { … } from` seulement, aucun autre paquet `@vigilia/*` (ni `content-reader`, ni `content-builder`), aucun `import()` (lot P05) |
| Prettier 3.10.2 | Tout sauf `*.md`, `.cache`, bases, `package-lock.json` | Les `.md` sont rédigés à la main |
| Vitest 5 | `test/` de chaque paquet et de `tools/reference` | `npm test` n'exige ni base, ni réseau, ni Perl |
| Vitest 5 | `packages/content-builder/test-content/`, `packages/content-reader/test-content/`, `packages/liturgy-cli/test-content/` | `npm run test:contenu` (chaque paquet qui a ce script) : exige la base publique. `liturgy-cli` porte les tests du moteur avec la base (lot P09) : le moteur ne dépend pas du lecteur, même en test |

## Intégration continue

`.github/workflows/ci.yml`, sur chaque pull request et chaque push sur `main` :

- **Qualité** (`quality`) : `npm ci`, refus de toute base versionnée, typecheck, lint, format, tests,
  droits et licences des dépendances (`verifier-droits`), alertes de sécurité
  (`npm audit --omit=dev --audit-level=high`).
- **Contenu** (`content`) : dossiers publics de Divinum Officium (mis en cache selon
  `divinum-officium.json`, clé `divinum-officium-public-…`), refus du français, base publique, refus
  d'une base privée, `test:contenu`, droits, puis `npm run contenu:comparer -- --check` (version de Perl
  affichée d'abord) : écarts classés, nombres et textes marqués de `tools/reference/expected-counts.json`,
  sortie de Perl complète.
- **Liturgie** (`liturgy`, depuis la phase 2 ; ADR 0008, section 8.9) : copie de Divinum Officium
  restaurée du cache du job « Contenu » (lecture seule), refus du français, base publique, oracle
  2020-2050 (`npm run liturgie:oracle -- --from 2020 --to 2050 --propers`), restauré puis sauvé dans
  le cache d'Actions sous l'empreinte de son manifeste (le manifeste décide de ce qui est recalculé ;
  jamais en artefact : il contient des textes), puis `npm run liturgie:comparer -- --check` (deux
  passes, nombres et empreintes de `tools/reference/liturgy-expected-counts.json`). En cas d'échec de
  la comparaison : empreintes de chaque unité et nombres mesurés au journal, sans texte. Dernière
  étape (lot P17) : `npm run liturgie:mesurer -- --from 2024 --to 2027`, rapport seulement ; un temps
  ne fait jamais échouer, et rien n'est téléchargé.

Les actions sont épinglées par empreinte de commit, la version en commentaire. Node vient de `.nvmrc`
(22.14.0, comme en local).

- Vérifié : la CI de la phase 0 a passé sur GitHub (3 décembre 2026).
- **Rapporté, non revérifié** : la CI de la phase 1 (PR #2 : `npm ci`, étape de comparaison, Perl de
  `ubuntu-latest`) a passé avant le merge du 4 décembre 2026, avec la même empreinte de base sous
  Linux, d'après la session du merge. Pas revue depuis (relecture hors ligne) : `gh pr checks 2`.
- **Rapporté, non revérifié** : la CI de la PR 2 de la phase 2 (`noasman971/vigilia#4`, lots P07 à
  P12), job « Liturgie » compris, a passé avant le merge du 11 décembre 2026 : mêmes nombres que sous
  Windows (0 écart de fidélité, 968 écarts des réglages, tous attribués), `platformDependentDays`
  vide, d'après la session du merge (`gh pr checks 4` ; `tools/reference/README.md`, « Mesures »).
  Lots P13 à P17 (PR 3, `noasman971/vigilia#5`) : jobs « Contenu » et « Liturgie » verts sous Linux le
  23 décembre 2026.
- La clé du cache est l'empreinte de tout `divinum-officium.json` : changer une règle de tri relance un
  téléchargement des dossiers publics. Sans danger, seulement plus lent.
- Les vérifications ne sont **pas imposées** par GitHub : `main` n'est pas protégée (la règle
  « protect main » ne vise aucune branche ; lu par l'API GitHub le 23 décembre 2026). Une PR
  ne se merge qu'après avoir vu la CI verte.

## À venir

- `content/original/` : textes de l'association, relus (phase 7).
- Temps liturgique d'un jour (Avent, temps de Noël, Carême…), comme une valeur de `LiturgicalDay` : la
  spécification le demande (section 4), le moteur ne rend que la semaine du temporal. Bornes écrites
  dans [calendrier.md](calendrier.md), « Temps liturgiques : bornes » (phase 4).
- Implémentation Expo de `content-reader` et de son interface asynchrone ; `createLiturgicalEngine`
  (ADR 0008, section 3.5) si l'app en a besoin ; mesure sur un téléphone (phase 3).
- Composition de l'office (phase 5), français (phase 7).
- Site : contenus à fournir (dons, mentions légales), relecture par un juriste, mise en ligne (phase 11).
