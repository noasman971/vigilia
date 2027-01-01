# Architecture

État au 28 décembre 2026 : contenu, calendrier, messe et huit heures calculés ; l'app les montre en latin, avec les
prières, le chapelet, la Bible, la lectio, la confession et les églises. Rappels des prières, verrou du carnet et français de la
messe : pas faits. Ce qui est prévu est marqué **À venir**.

## Vue d'ensemble

Vigilia est un monorepo **npm workspaces** : `packages/*`, `apps/*` et `tools/*`.
Le moteur liturgique et la mise en forme des textes ne dépendent ni d'Expo ni de React : ils tournent dans
Node, l'app et le site.

```
vigilia/
├── package.json             scripts racine, outils communs (TypeScript, ESLint, Prettier, Vitest, zod)
├── tsconfig.base.json       options TypeScript communes, étendues par chaque workspace
├── eslint.config.js         ESLint « flat » des paquets et des outils (apps/mobile a la sienne)
├── packages/
│   ├── liturgy-engine/      moteur : TypeScript pur, zéro I/O
│   ├── content-schema/      statuts de droits, fiches, schémas des deux bases, contrat du moteur (sans I/O)
│   ├── content-builder/     copie de Divinum Officium, construction des bases et de la bibliothèque, tri, droits (Node)
│   ├── content-reader/      lecture de la base : instantané du calendrier, textes (sans Node ; ./node à part)
│   ├── text-markup/         d'un texte de la base aux blocs à afficher : pur, sans dépendance
│   └── liturgy-cli/         ligne de commande de test (day, mass, hour) ; tests du moteur avec la base
├── tools/
│   └── reference/           comparaison avec le moteur Perl de Divinum Officium, non-régression, mesure (Node, Perl)
├── apps/
│   ├── mobile/              app Expo SDK 58, Expo Router (section « L'app »)
│   └── website/             emplacement réservé du site Astro (phase 11)
├── content/
│   ├── sources/             fiches de droits (*.json) et manifeste des actifs (assets.json), versionnés
│   ├── build/               base et bibliothèque publiques, rapport, générés : ignorés par Git
│   └── private/             textes de la bibliothèque, base et bibliothèque privées : ignorés par Git
├── scripts/                 setup-windows.ps1, setup-mac.sh : vérification de l'environnement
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
| `@vigilia/liturgy-engine` | `packages/liturgy-engine` | Node, app, site | `content-schema` (`import type` seulement, depuis le lot P05) | Conditions de rubriques (`evaluateCondition`, `processConditionalLines`) portées de Divinum Officium ; en phase 2 (lot P03), lecture des renvois et substitutions à la façon de Perl (`src/text/perl-substitution.ts`), déplacées de `content-builder` ; (lot P04) échappement « ~ » des lignes déjà traitées, appliqué par le constructeur (`src/text/escapes.ts`) ; (lot P07) dates : Pâques, Avent, lettres dominicales, semaines, clés du temporal et du sanctoral (`src/dates/`) ; (lot P08) registre des décisions de rubriques, politiques, point de décision `applyDecision` et explication (`src/rubric-decisions/`, `src/explanation/`, `src/settings.ts`) ; (lot P09) en-têtes des fichiers, transferts T1 à T17 par règles, candidats du temporal et du sanctoral d'un jour, douze points de décision branchés (`src/data/`, `src/calendar/`) ; (lot P10) occurrence, préséance, classe, tableau n. 91 en étiquettes, inversions latentes, neuf points de décision de plus (`src/precedence/`, `src/compute-day.ts`) ; (lot P11) commémoraisons de Laudes et de la messe, cinq points de décision de plus (`src/commemorations/`) ; (lot P12) plan de la messe `planMass` : jour de la messe, messes du jour, formulaire, Gloria, Credo, préface, Communicantes, Hanc igitur, renvoi, dernier Évangile, couronnement, douze points de décision de plus (`src/mass/`, règles dans `docs/messe.md`) ; (lot P13) composition des propres `composeMass` : lecture des textes du jour (variantes, conditions, renvois gardés, `src/text/`), dix sections de la messe, oraisons et mémoires, Quatre-Temps, Mandatum (`src/mass/`), et parties que la règle ajoute avant et après la messe, « Full text » compris (`src/mass/added-parts.ts`, 23 décembre 2026) ; (lot P14) couleur de l'office et de chaque messe, avec ses parties, huit points de décision de plus (`src/color/`, règles dans `docs/calendrier.md`) ; (phase 4) temps liturgique d'un jour (`src/dates/liturgical-season.ts`) ; (phase 5) office divin, huit heures composées en entier (`computeHour` ; `src/concurrence/`, `src/office/`, ADR 0010, règles dans `docs/office.md`) : types (lot L1), office, mémoires et décisions de chaque heure (`src/concurrence/`, `src/commemorations/`, lots L6 et L7), mots de la [Rule] en lecture fermée (`office-rule.ts`, `hour-rules.ts`, lot L3), recherche des textes (`texts/`, lot L4), psaumes et prières appelées (`psalms/`, `prayers/`, lot L5), assemblage d'une heure (`composeHour`, `hour-*.ts`, lot L8), petites heures et Complies (`minor-hours/`, `compline/`, lot L9), Laudes et Vêpres (`lauds-vespers/`, lot L10), oraison, mémoires et litanies (`orations/`, lot L11), Matines (`matins/`, lots L12 et L13), Prime (`prime/`, lot L14) |
| `@vigilia/text-markup` | `packages/text-markup` | Node, app, site | rien | Depuis la phase 3 : lit les marques d'un texte de la base (« v. », « ~ », « $Per Dominum »…) et rend des blocs, sans perdre un caractère ; remplace les appels par leur texte ; donne la phrase du lecteur d'écran |
| `@vigilia/content-schema` | `packages/content-schema` | Node, app, site | `zod` (index seulement) | Statuts, fiches, manifeste des actifs, schéma SQL version 2 (table `temporal_substitutions`, lot P06) ; contrat entre le moteur et les données (`src/engine-data.ts` : `CalendarData`, `TextLookup`, `FixedCalendarEntry`…, types seulement), depuis le lot P05. Sous-chemins sans zod depuis la phase 3 : `./database-schema`, `./engine-data`. Schéma de la bibliothèque, version 1 (`src/library-schema.ts`, 26 décembre 2026) |
| `@vigilia/content-builder` | `packages/content-builder` | Node seulement | `content-schema`, `liturgy-engine`, `zod` | Scripts `contenu`, `contenu:sources`, `contenu:construire`, `verifier-droits`, `test:contenu` ; tri du contenu, contrôle de langue, empreinte, comparaison de deux bases ; remplacements du temporal de 1960 (`Generale.txt`, lot P06). `contenu:bibliotheque` : assemble la bibliothèque depuis `content/private/bibliotheque` (`src/library/`, refait le 28 décembre 2026, ADR 0016). `contenu:eglises` : relève les horaires de Confessio et d'OpenStreetMap (`src/churches/`). `contenu:dioceses` : limites des diocèses et évêques (`src/dioceses/`, docs/dioceses.md) |
| `@vigilia/content-reader` | `packages/content-reader` | Node et app | `content-schema` | Lecture synchrone pour le moteur (lot P05) : `readCalendarData`, `createTextLookup` sur un `SqlRows` minimal, versions en mémoire pour les tests ; adaptateur `node:sqlite` dans le sous-chemin `./node` (`openContentDatabase`, lecture seule, version contrôlée, `ContentDatabaseError` ; une transaction de lecture gardée jusqu'à la fermeture, lot P17). Depuis la phase 3 : contrôle du schéma commun aux deux adaptateurs (`checkContentSchema`) ; celui d'`expo-sqlite` est dans l'app. Interface asynchrone `ContentReader` toujours sans implémentation : l'app lit de façon synchrone |
| `@vigilia/liturgy-cli` | `packages/liturgy-cli` | Node | `liturgy-engine`, `content-reader` (lot P09) | `day` et `mass` (lot P16 : syntaxe de l'ADR 0008, section 9 ; `runCommandLine` pure, base ouverte par l'hôte Node de `cli.ts`) ; `hour`, une heure de l'office et ce qui lui manque (phase 5, lot L17). Tests du moteur avec la base (`test:contenu`, lot P09 ; invariant n. 91 et tableau d'occurrence, lot P10 ; jours des décisions des commémoraisons, lot P11 ; plan de la messe, lot P12 ; composition des propres, lot P13 ; jours des décisions de la couleur, lot P14 ; exemples des décisions de rubriques, une fois par option, lot P15 ; cas limites et ligne de commande, lot P16), car le moteur ne dépend pas du lecteur, même en test |
| `@vigilia/reference-comparison` | `tools/reference` | Node, Perl | `content-builder`, `content-reader` (instantané `CalendarData`, lot P09 ; lecture des textes `createTextLookup`, lot P13), `content-schema`, `liturgy-engine` (dates, lot P07 ; registre des décisions, lot P08 ; calendrier, lot P09 ; occurrence et classe, lot P10 ; commémoraisons, lot P11 ; plan de la messe, lot P12 ; composition des propres `composeMass`, lot P13 ; couleur, lot P14), `zod` | Scripts `contenu:comparer`, `contenu:non-regression` et, depuis la phase 2, `liturgie:oracle`, `test:oracle` (lot P01) et `liturgie:comparer` (lot P02) ; rapports d'impact de chaque option (`--decision`, un fichier par option) et méta-tests du dossier de validation `docs/validation-des-rubriques.md` (lot P15) ; `liturgie:mesurer`, durée du calcul d'un jour (lot P17), et de ses huit heures (`--hours`, phase 5, lot L17) |
| `@vigilia/mobile` | `apps/mobile` | Android, iOS | Expo SDK 58, `liturgy-engine`, `content-reader`, `text-markup`, `content-schema` | Phase 3 : accueil, messe en latin, calendrier, recherche, réglages. Phase 6 commencée : prières, chapelet, neuvaines, rappel de confession ; rappels des prières à venir. Phase 5 : les huit heures de l'office, en latin. Par la bibliothèque : Bibles, chapelet complet, lectio, examen, livres, saints, églises (28 décembre 2026). Français de la messe : trois vieux livres (29 décembre 2026) ; celui de l'office en phase 7. Section « L'app » |
| `@vigilia/website` | `apps/website` | — | rien | `package.json` minimal, sans script |

Les dépendances entre paquets sont déclarées en version exacte `"0.0.0"`. npm les relie par un lien
dans `node_modules/@vigilia/`. Chaque paquet exporte `./src/index.ts` (champ `exports`) : pas de
compilation ; Node, Vitest et Metro lisent le TypeScript directement. `content-reader` exporte en plus
`./node` (`src/node/open-content-database.ts`), que l'app n'importe jamais. `content-schema` exporte en plus
`./database-schema` et `./engine-data`, sans zod : le lecteur les emploie, pour que zod n'entre pas dans l'app
par lui.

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
- Les requêtes sont écrites une fois ; l'adaptateur `SqlRows` fait quelques lignes : `node:sqlite` dans
  `content-reader/src/node`, `expo-sqlite` dans `apps/mobile/src/content/open-content.ts` (API synchrone).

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
| 10. Calculer le jour | `liturgy-engine` | Fête, classe, couleur, propre de la messe | Moteur : fait (lots P07 à P14 : dates, calendrier, préséance, commémoraisons, plan et propres de la messe, couleur ; ordinaire de la messe au fil, phase 3) ; CLI (`liturgy-cli day`, `mass`) : fait (lot P16) ; office du jour : les huit heures, égales à DO sur 2020-2050 (phase 5, en cours ; `liturgy-cli hour` les montre) |
| 11. Lire la base | `content-reader` : `node:sqlite` (CLI, `@vigilia/content-reader/node`), `expo-sqlite` (app) | Instantané du calendrier et textes de la composition, synchrones ; source de chaque texte | Fait : Node (lot P05), app (phase 3) |
| 12. Mettre en forme | `text-markup` : `parseMarkup`, `resolveTokens` | Blocs : texte, rubrique, verset, répons, titre… Chaque pièce garde le texte reçu | Fait pour la messe (phase 3) et pour l'office (phase 5, `showOfficeSigns`) |
| 13. Afficher | `apps/mobile` | Texte, langue déclarée, source de chaque partie en un geste | En cours (phase 3) ; détail dans « L'app » |

`npm run contenu` enchaîne les étapes 2 à 7 en un seul processus, avec les mêmes fonctions que
`contenu:sources` et `contenu:construire`. Il ne lance pas `verifier-droits`.

Les 471 textes latins dont le contenu dépend du jour (`is_day_dependent = 1`), et les 106 variantes
sous condition, gardent leurs conditions dans la base, et leurs renvois non développés quand la cible
dépend elle-même du jour, que la messe la lit autrement que l'office, ou que Divinum Officium les
résout à l'affichage (`getrefs`) : 351 textes.
Le moteur les résout, le jour connu, pour la messe depuis le lot P13 (`liturgy-engine/src/text/` :
variante, conditions, renvois gardés, `officestring` ; [messe.md](messe.md), « Composition des
propres ») ; pour l'office depuis le lot L4 de la phase 5 (`src/office/texts/` ; [office.md](office.md), 6.1). Six d'entre eux sont les gabarits des heures (`horas/Ordinarium/`), que
les conditions de 1960 rendent pareils chaque jour ([fidelite.md](fidelite.md), « Gabarits des heures »).
Schéma et chiffres : [modele-de-donnees.md](modele-de-donnees.md).

## La bibliothèque

Une **seconde base SQLite**, à côté de celle du contenu : les Bibles et leurs commentaires, le français de la messe, les prières,
les chapelets, les saints et les églises. Décision en vigueur : [ADR 0016](decisions/0016-le-melange-des-deux-versions.md),
« Décisions techniques ». Avant elle : [0011](decisions/0011-choix-de-la-bible-francaise.md),
[0012](decisions/0012-devotions-et-rappels.md), 1.1, et [0015](decisions/0015-maquette-finale.md), « Textes ». Tables et forme des
fichiers : [modele-de-donnees.md](modele-de-donnees.md), « La bibliothèque » et « Fichiers de la bibliothèque ».

**Pourquoi à part.** Ces textes ont d'autres droits, d'autres sources et un autre rythme que le latin du missel. On en ajoute
ou on en retire un sans reconstruire la base de contenu, sans toucher à son empreinte ni à la comparaison avec Divinum Officium.

```
content/bibliotheque/<source>/          textes admis dans le dépôt : trois Bibles, la Chaîne d'or, les méditations
content/private/bibliotheque/<source>/  les autres textes, un dossier par source, ignorés par Git
content/sources/<source>.json           fiche, dans le dépôt : son statut décide si la source entre
   │  npm run contenu:bibliotheque
   ▼
content/build/bibliotheque.sqlite       bibliothèque publique : « libre » et « licence_ouverte »
   │  npm run contenu:app
   ▼
apps/mobile/assets/content/bibliotheque.db    ignorée par Git, livrée avec l'app
   │  installation sur le téléphone, contrôlée par MD5
   ▼
src/library/ : useLibrary()             Bible, messe, prières, chapelets, églises
```

**Les livres à lire ont leur base** (30 décembre 2026) : `livres.sqlite`, puis `livres.db`, lue par `useBookLibrary()`. Même chemin, même schéma,
mêmes contrôles, écrite par la même commande. Un livre ajouté ne réinstalle donc pas les Bibles. Raisons et mesures :
[livres.md](livres.md), « Une base à part ».
La recherche y lit sans index : les règles des mots (`search/word-match.ts`) et les tranches (`search/use-sliced-search.ts`) servent à la Bible et aux livres.
Elle a aussi les tables de renvois entre la Bible, la messe, les livres et la Chaîne d'or (`links/…`) : des adresses, calculées à la construction
(`content-builder/src/links/`), lues par `src/links/` et montrées par `src/screens/links/` ([livres.md](livres.md), « Renvois »).
La parole d'un Père de chaque jour y est aussi, une adresse encore (`links/quotes`), d'après `content-builder/daily-quotes.json` ; l'accueil la montre
(`src/screens/today/day-quote.tsx`).

**Dix sources seulement sont dans le dépôt** (ADR 0016, notes du 28 et du 29 décembre 2026) : les Bibles Fillion, Crampon (1894) et
Glaire, les deux parts de la Chaîne d'or, les méditations du chapelet, les explications de la messe par Dom Guéranger et le français de la messe, de trois vieux livres. Le propriétaire les admet une par une (`isVersioned`, `library-sources.ts`) ; des autres, le dépôt n'a que les fiches.

**Une seule construction, deux versions.** `npm run contenu:bibliotheque -- --prive` prend toutes les sources, quel que soit leur
statut, et écrit `content/private/bibliotheque.sqlite` : pour un essai sur son propre téléphone, jamais diffusée. Elle y ajoute ce que
le propriétaire a remis en fichiers (`content/private/bibles`, `content/private/chapelets`, lus par `owner-texts.ts`).

- **Contrat** : `packages/content-schema/src/library-schema.ts`, version 1. Le constructeur s'en sert. L'app recopie le numéro
  de version, avec un type qui refuse la compilation s'il diffère : l'index du paquet chargerait zod.
  `copy-content.mjs` lit version et tables dans le texte du fichier.
- **Construction** (`packages/content-builder/src/library/`) : `library-sources.ts` donne la liste des sources,
  `library-assembly.ts` les réunit. Rien n'est téléchargé.
  - **Ce qui manque n'arrête rien.** Une source sans texte sur ce poste, ou sans fiche, reste dehors ; la commande le dit. Dans la
    version publique, les textes d'une source au statut non publiable ne sont même pas ouverts.
  - **Une faute arrête tout** : fiche invalide, dossier inconnu, source dans les deux dossiers, fichier mal formé, texte donné deux fois, Bible sans verset, fiche
    absente pour les fichiers remis par le propriétaire. La base s'écrit dans un fichier provisoire, puis le remplace : à la première
    faute, l'ancienne reste.
- **Document `sources`** : la base dit elle-même d'où vient chaque texte. L'app en fait « Sources et licences ».
- **Dans un clone et en CI** : la bibliothèque n'a que les textes du dépôt. L'app garde le même dessin ; pour le reste, elle prend les
  textes de la base publique. Sans aucun texte, la bibliothèque serait valide et vide, et l'app se construirait encore.
- **Droits** : `verifier-droits` contrôle `content/build/bibliotheque.sqlite` et `livres.sqlite` : statut de chaque source d'après sa fiche, et aucun
  texte sans source. **Pas** la copie déjà dans l'app : voir [publication.md](publication.md).

Dans l'app (`apps/mobile/src/library/`) :

| Fichier | Rôle |
|---|---|
| `device-library.ts` | Les deux actifs livrés avec l'app, bibliothèque et livres. Absents, ils n'arrêtent pas Metro |
| `library-context.tsx` | `useLibrary()` rend la bibliothèque, ou `null` ; `useLibraryState()` dit où en est l'installation, et `retry` la relance. `useBookLibrary()` et `useBookLibraryState()` : les mêmes, pour les livres à lire |
| `open-library.ts` | Nom du fichier installé (`bibliotheque-<MD5>.db`), place demandée (160 Mo ; livres : 30 Mo) ; ouverture en lecture seule, version contrôlée ; garde 40 chapitres en mémoire |
| `rosary-texts.ts`, `read-fields.ts` | Textes du chapelet, contrôlés champ par champ : un document incomplet est refusé en entier |
| `psalm-numbers.ts` | Numéros des psaumes, de la Vulgate à l'hébreu et retour |

- L'installation est celle de la base de contenu (`content/install-content.ts`), avec un autre préfixe. Un préfixe ne touche jamais
  les fichiers de l'autre.
- Elle commence **après** celle du contenu : la messe n'attend pas les Bibles. Un échec n'arrête que ce qui a besoin d'elle :
  l'onglet Bible montre le psautier latin, le chapelet et les prières se disent en latin.
- Les textes d'un écran passent par `companion/use-texts.ts` : celui de la bibliothèque, sinon celui de la base publique, sinon rien.
  C'est ce qui garde le même dessin avec ou sans elle. Les Bibles, la lectio et les églises lisent la bibliothèque elle-même.

## L'app

Choix, raisons et limites : [ADR 0009](decisions/0009-architecture-de-l-app.md). Rôle de chaque dossier :
[README de l'app](../apps/mobile/README.md). Écrans et gestes :
[parcours-utilisateur.md](parcours-utilisateur.md). Couleurs, polices, tailles :
[design-system.md](design-system.md).

### Couches

Une couche n'importe que la sienne et celles du dessous (dossiers de `apps/mobile/src/`). Exceptions vers `screens/`, relevées par
un script le 28 décembre 2026 ; les autres sont du 26 :

- vers un module pur : `liturgy/color-lines.ts` et `day-line.ts` prennent leurs mots dans `ui/liturgical-words.ts` ;
  `devotions/prayer-blocks.ts` ses blocs dans `prayer-text/display-blocks.ts` ; `navigation/latest-place.ts` et
  `launch-address.ts` demandent la place à reprendre à `screens/mass/mass-place.ts` et `screens/office/hour-place.ts` ;
  `companion/public-rosaries.ts` prend les noms des mystères dans `screens/rosary/` ; `backup/` la forme des notes dans
  `screens/bible/bible-notes.ts` et `screens/books/book-notes.ts` ;
- vers un composant : `reading/page-lines.tsx` montre l'avis de `screens/installation/previous-version-notice`.

```
app/                                                    routes : adresse, écran, fournisseurs
screens/  sheets/                                       écrans et feuilles : ce qui se montre, ce qu'un geste fait
reading/  prayer-text/  light/  navigation/  ui/        dessin commun : page de lecture, texte, lampe, barres, pièces
listening/                                              lecture à voix haute : phrases, voix, lecteur, commandes
companion/                                              textes que les écrans montrent, examen, cahier, lectio
liturgy/  devotions/  search/  content/  preferences/   données : jour et messe, prières, recherche, base, réglages
library/  personal/  churches/  confession/             données : bibliothèque, écran « Moi », églises, coffre chiffré
reminders/  backup/                                     données : rappels (celui de confession seul sonne), fichier de sauvegarde
liturgy-engine  content-reader  text-markup             paquets @vigilia/*, partagés avec la CLI et le site
```

`theme/`, `layout/` et `accessibility/` servent à tout ce qui se dessine. `gravures/` : les images, et le choix de celle d'un jour
ou d'une heure. `device/` touche le téléphone : vibrations, presse-papiers, position, image à partager, voix (`speech-port.ts`).

La logique est à part du dessin : un module pur reçoit fichiers, base et horloge en argument, et n'importe ni React
Native ni Expo. Node le teste sans téléphone.

### Au lancement

1. Avant tout rendu, la fenêtre prend le fond du thème choisi. Les réglages se lisent de façon synchrone.
2. Le routeur demande où ouvrir l'app (`app/+native-intent.ts`). Ouverte par son icône, elle va droit à la messe ou
   au chapelet quitté depuis moins de trois heures, le plus récent des deux (`navigation/launch-resume.ts`, une seule fois
   par lancement). Une place périmée s'efface alors. Un lien garde son écran ; une adresse inconnue ouvre l'accueil
   (`app/+not-found.tsx`). Un lien touché pendant le démarrage est gardé (`navigation/early-address.ts`, premier module
   de l'app, chargé par `index.ts`), puis redit au routeur une fois les écrans posés : avant, le routeur le jetait.
3. La base installée porte son empreinte dans son nom, `contenu-<MD5>.db`. Si c'est celle de l'app, elle s'ouvre au
   premier rendu.
4. Sinon, l'écran d'installation : copie depuis l'app vers un fichier « .partiel », contrôle du MD5, renommage,
   ouverture. La version précédente n'est effacée qu'ensuite.
5. Une fois la base ouverte et le premier écran montré, l'index de recherche se construit par tranches, dans une base
   à part. Il ne se refait que si les textes changent. L'accueil prépare aussi la messe du jour quand le téléphone est libre
   (`screens/mass/use-mass-ahead.ts`) : son onglet la trouve prête.
6. La bibliothèque s'ouvre au même moment si elle est installée ; sinon elle s'installe, de la même façon, sous les
   écrans déjà ouverts. L'onglet Bible montre où elle en est.

### Un texte, de la base à l'écran

| Étape | Code | Ce qui en sort |
|---|---|---|
| Ouvrir | `content/open-content.ts` | Connexion en lecture seule (`query_only`), dans une transaction ; schéma contrôlé ; `CalendarData`, dont les en-têtes se lisent à la demande (`openCalendarData`), et `TextLookup` |
| Calculer | `liturgy/engine.ts`, sur `computeLiturgicalDay`, `planMass`, `composeMass`, `composeOrdinary` | Le jour, le plan, les propres, la messe entière. Derniers résultats gardés en mémoire |
| Décrire | `liturgy/day-view.ts` | Ce qu'un écran dit du jour : fête, classe, couleur, mémoires, messes |
| Lire les marques | `screens/mass/mass-passages.ts`, sur `parseMarkup` et `resolveTokens` | Blocs, et place de ce qui est omis. Un appel sans texte devient un bloc « absent » |
| Préparer | `prayer-text/display-blocks.ts` | Blocs à dessiner : lettrine, verset, strophe, rubrique ; phrase du lecteur d'écran |
| Une prière du catalogue | `devotions/prayer-blocks.ts`, sur `read-prayer.ts` et `prayer-catalogue.ts` | Les mêmes blocs, lus à des adresses fixes, sans jour ni messe. Aucun mot latin dans le code |
| Un chapitre de la Bible | `library/open-library.ts`, puis `screens/bible/shelf.ts`, `chapter-match.ts` et `verse-groups.ts` | Les versets d'une Bible, ou de deux qui se répondent. Pas de marques à lire : le texte est montré tel quel |
| Couper les lignes | `prayer-text/line-breaker.ts` | Fins de ligne à côté d'une lettrine, d'après les largeurs lues dans les polices |
| Dessiner | `reading/reading-page.tsx`, `prayer-text/prayer-block-view.tsx` | Un bloc par enfant du défilement ; langue `la` déclarée. Une longue page se monte par morceaux de trente blocs, un par image (`reading/page-stages.ts`, `books/chapter-stages.ts`) ; ouverte à une place, elle se monte d'abord jusqu'à elle |
| Faire écouter | `listening/spoken-text.ts`, `player.ts`, `voices.ts`, puis `device/speech-port.ts` | Les phrases du texte montré, chacune avec sa place : la voix du téléphone les dit une par une, la page les marque ([ecoute.md](ecoute.md)) |
| Dire la source | `sheets/text-provenance.ts` | Fichier, section, édition, licence et relecture, lus dans la base |

Rester rapide : ce qui a été mesuré, et les pièges, dans [performance.md](performance.md).

Lire les marques ne perd rien : `rawOf` rend le texte reçu, au caractère près. Un test le vérifie sur toute la base
latine (`packages/liturgy-cli/test-content/text-markup.test.ts`).

### Ce qui reste sur le téléphone

| Quoi | Où | S'efface |
|---|---|---|
| Textes, et bibliothèque | Documents de l'app, dossier `contenu` | Quand une nouvelle version est ouverte, chacune la sienne |
| Index de recherche | Cache de l'app, dossier `recherche` | À tout moment : il se refait |
| Réglages, neuvaines, dernière place dans la messe, dans l'office, dans le chapelet et dans chaque livre | `expo-sqlite/kv-store`, base `preferences` | Dans les réglages, contenu écrasé (`secure_delete`). Couper « Reprendre » oublie les places |
| Surlignages, signets et notes de la Bible (`bible-notes.v2`), écran « Moi » (`personal.v1`) | Même base `preferences` | Avec les réglages. Dans la sauvegarde depuis le 26 décembre 2026 |
| Signets, surlignages et notes des livres (`book-notes.v1`) | Même base `preferences` | Avec les réglages. Dans la sauvegarde depuis le 31 décembre 2026 |
| Lectio, commentaire choisi, rappel de confession, lieu d'où l'on cherche une église (`diary.v1`) | Même base `preferences` | Avec les réglages. Dans la sauvegarde depuis le 28 décembre 2026 |
| Examen, cahier, date de la dernière confession | Coffre chiffré, `vault/vault.db` dans les documents de l'app ; sa clé est dans le trousseau. Un build Android n'en a pas encore : tout reste dans `diary.v1`, en clair | La clé d'abord, puis les fichiers. Dans une sauvegarde seulement si la personne le demande |
| Derniers horaires reçus de Confessio (`churches-update.v1`) | Même base `preferences` | Avec les réglages. Hors de la sauvegarde |
| Copie d'une sauvegarde envoyée | Cache de l'app, dossier `sauvegarde` | Au retour dans l'app, après « Je me suis confessé », à l'ouverture suivante, à l'envoi suivant, et par « Effacer mes données » ; aussitôt si l'envoi échoue |
| Image d'un verset envoyée | Cache de l'app, dossier `images` | À l'envoi suivant, à l'ouverture suivante, et par « Effacer mes données » |

Seule la messe du jour garde une place, ou celle de demain si aucune place du jour n'attend
(`screens/mass/mass-place.ts`). À l'office : celle d'aujourd'hui ou de la veille, oubliée quand l'heure est lue jusqu'au bout
(`screens/office/hour-place.ts`, `use-hour-place.ts`). Les
avertissements du journal ne nomment ni le jour, ni la messe, ni l'heure.

L'app n'envoie rien de la personne. Elle ne parle qu'à un serveur, celui de Confessio, une fois par jour et seulement quand « Où se
confesser » s'ouvre, pour les horaires changés ; interrompue, la demande reprend à l'ouverture suivante. Elle ne porte qu'une date
(`churches/confessio-update.ts`). Une sauvegarde va dans un dossier choisi (Android) ou part par la feuille de partage, sur un geste de
la personne. Reste à couper la sauvegarde iCloud avant tout build iOS : [vie-privee.md](vie-privee.md).

## Comparaison et non-régression (`tools/reference`)

- `perl/dump-sections.pl` (code de Vigilia) charge `web/cgi-bin/DivinumOfficium/SetupString.pl` depuis
  la copie et fait résoudre chaque fichier latin par `setupstring`, version « Rubrics 1960 - 1960 ». Les six
  gabarits des heures, hors des dossiers de langue, sont lus bruts, par `do_read`.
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
  des pistes P13 et P14, 39 puis 42 depuis le 23 décembre 2026 (parties ajoutées, titre et rang ;
  ordinaire de la messe, phase 3). Classement dans `liturgy-classifications.json`, nombres attendus
  dans `liturgy-expected-counts.json` (versionnés, sans texte). Il lit la base par `node:sqlite`
  (version, table `temporal_substitutions`, commit, empreinte) ; depuis le lot P09, le côté du moteur
  l'ouvre aussi par `content-reader` (`readCalendarData`), et le contrôle des tables de transfert
  confronte les 70 tables de l'oracle aux règles du moteur.
  Depuis le lot P06, il contrôle aussi que la table égale les lignes 1960 de `Generale.txt` que lit
  l'oracle.
- `test:oracle` : tests de l'oracle sur quelques dates, et des deux lectures de `Generale.txt` face à
  `load_tempora` de Divinum Officium (Perl et copie exigés), hors de `npm test`.
- `liturgie:heures` (phase 5) : heures que le moteur compose en entier (les huit), face à l'oracle des
  heures, l'office choisi par le moteur, ou pris dans l'oracle (`--office oracle`) ; hors de la CI
  (`tools/reference/README.md`, « Heures entières »).
- `liturgie:mesurer` (lot P17) : durée du calcul d'un jour (office, plan et propres de la première
  messe), à froid et au chaud, dans un processus neuf par mode : Node, puis `node --jitless`. Le
  calcul des mesures est pur, horloge injectée (`src/liturgy/measure-engine.ts`). Sans WebAssembly,
  `--jitless` ne peut pas retirer les types : les sources sont préparées avant, puis servies par un
  chargeur (`stripped-sources.ts`, `stripped-sources-loader.mjs`). Rapport sans texte,
  `.cache/reference/liturgy/performance.json`. Résultats : [calendrier.md](calendrier.md),
  « Performance ». Avec `--hours` (phase 5, lot L17) : les huit heures de chaque jour (`src/liturgy/measure-hours.ts`),
  dans `performance-hours.json`, et le nombre de jours où chaque heure est entière. La charge du processeur
  (`processor-load.ts`) est écrite à côté des durées des deux mesures. Résultats : [office.md](office.md), 14.1.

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
| Vitest 5 | `test/` de chaque paquet, de `tools/reference` et de `apps/mobile` | `npm test` n'exige ni base, ni réseau, ni Perl. Dans l'app : les modules purs, avec un faux téléphone |
| Vitest 5 | `test-content/` de `content-builder`, `content-reader`, `liturgy-cli` et `apps/mobile` | `npm run test:contenu` (chaque paquet qui a ce script) : exige la base publique. `liturgy-cli` porte les tests du moteur avec la base (lot P09), et ceux de `text-markup` : ces deux paquets ne dépendent pas du lecteur, même en test |
| Jest (`jest-expo`, préréglage Android) et React Native Testing Library | `apps/mobile/test-ui/` | `npm run test:ui` : écrans et navigation ; exige la base publique. Un écran demande Babel et les simulacres d'Expo, que Vitest n'a pas. Ne voit ni la mise en page, ni les polices, ni la fluidité, ni la voix du lecteur d'écran |

## Intégration continue

`.github/workflows/ci.yml`, sur chaque pull request et chaque push sur `main` :

- **Qualité** (`quality`) : `npm ci`, refus de toute base versionnée, typecheck, lint, format, tests,
  droits et licences des dépendances (`verifier-droits`), alertes de sécurité
  (`npm audit --omit=dev --audit-level=high`).
- **Contenu** (`content`) : dossiers publics de Divinum Officium (mis en cache selon
  `divinum-officium.json`, clé `divinum-officium-public-…`), refus du français, base publique, refus
  d'une base privée, `test:contenu`, `test:ui` (écrans de l'app, avec cette base), droits, puis
  `npm run contenu:comparer -- --check` (version de Perl affichée d'abord) : écarts classés, nombres et textes
  marqués de `tools/reference/expected-counts.json`, sortie de Perl complète. Enfin l'app :
  `npm run contenu:app`, `expo export --platform android` (code compilé pour Hermes, base et polices comprises ; la
  bibliothèque y est vide : aucun de ses textes n'est dans le dépôt),
  puis `apps/mobile/scripts/measure-export.mjs --check` : échec au-dessus d'un plafond de
  `apps/mobile/export-budget.json`, ou si une base de l'export n'est pas publique. Ni les types ni les tests ne voient une erreur
  de Metro. L'export contient des textes : jamais en artefact. Étapes de l'app ajoutées en phase 3 ; **pas encore passées sur GitHub** au 23 décembre
  2026.
- **Liturgie** (`liturgy`, depuis la phase 2 ; ADR 0008, section 8.9) : copie de Divinum Officium
  restaurée du cache du job « Contenu » (lecture seule), refus du français, base publique, oracle
  2020-2050 (`npm run liturgie:oracle -- --from 2020 --to 2050 --propers --ordinary`), restauré puis sauvé
  dans le cache d'Actions sous l'empreinte de son manifeste (le manifeste décide de ce qui est recalculé ;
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
- **Protection de `main`** (lue par l'API de GitHub le 23 décembre 2026) : une PR demande l'approbation d'un
  propriétaire du code (`.github/CODEOWNERS`) ; un nouveau commit l'annule ; push forcé et suppression interdits. Les
  administrateurs en sont exemptés. La règle « CI verte obligatoire sur main » exige en plus les trois jobs verts
  (« Qualité », « Contenu », « Liturgie »), sans exception : renommer un job demande de changer cette règle.

## À venir

- `content/original/` : textes de l'association, relus (phase 7).
- Durée d'un jour et d'une messe sur un vrai téléphone : pas encore mesurée. `createLiturgicalEngine` (ADR 0008,
  section 3.5) n'est pas écrit : l'app garde elle-même ses derniers résultats (`liturgy/engine.ts`).
- Rappels des prières (phase 6), français de l'office (phase 7), verrou du carnet et coffre d'Android (phase 8).
- Site Astro dans `apps/website` (phase 11).
