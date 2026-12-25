# 0007. Schéma définitif du contenu, renommage et outil de comparaison

- Date : 2026-12-03
- Statut : **acceptée**. Décisions techniques déléguées par le propriétaire le 3 décembre 2026.
- Phase : 1, « Contenu latin et droits » (spécification, section 7).
- Liens : spécification, sections 0 ter, 3, 4 et 5 ; ADR [0003](0003-sqlite-embarque-et-liste-blanche-des-droits.md),
  [0005](0005-monorepo-npm-workspaces.md), [0006](0006-divinum-officium-reference-latine.md) ;
  [modele-de-donnees.md](../modele-de-donnees.md), [fidelite.md](../fidelite.md).

Cette note est un contrat. Deux lots de travail (section 9) l'appliquent sans se concerter. En cas de
doute, ce texte fait foi ; un écart se décide par une modification de cette note, pas en silence.

## Contexte

- Le code repris du prototype garde des noms français. Le schéma SQLite est celui du prototype.
- La spécification (section 5) veut, pour chaque texte : source, auteur, édition, lien, licence, statut,
  preuve, relecteur et date.
- L'ADR 0006 a montré que la base « latine » contient de l'anglais et l'ordinaire de 1970.
- L'outil de comparaison du prototype était jetable. Il faut le recréer et l'étendre au psautier, au
  martyrologe et à l'ordinaire.
- Fin de la phase 1 : la base se reconstruit en une commande, et `docs/fidelite.md` donne les chiffres.

## Décisions déjà tranchées (rappel)

| Sujet | Décision |
|---|---|
| ESLint | Version 9 (ADR 0005, point accepté) |
| Droits de `do-latin` | ADR 0006, option A : `licence_ouverte` pendant le développement, dépôt privé (public depuis le 18 décembre 2026 : note de l'ADR 0006) ; clarification auprès des mainteneurs de Divinum Officium avant toute publication (courrier du propriétaire) |
| Tri du contenu | ADR 0006, option A : exclusions par chemin dans `divinum-officium.json` (au moins `missa/Ordo/OrdoN` et `missa/Ordo/Ordo67`), sections `Comment` exclues, contrôle de langue dans `verifier-droits`. Le nouveau nombre de textes est accepté s'il s'explique exactement par les exclusions |
| Spécification, section 2 | Réécriture validée. Seule la ligne 1 de la section 10 (« Lis entièrement ce document, puis `REFLEXIONS.md` et le code de `socle-liturgique/` ») est à mettre à jour |
| Hook pre-commit | Non : la CI est le garde-fou |
| Noms imposés | Scripts npm `verifier-droits`, `contenu:sources`, `contenu:construire`, `test:contenu`. Valeurs de statut `libre`, `licence_ouverte`, `a_clarifier`, `autorisation_requise`. Tout le reste passe en anglais |

## Mesures préalables (vérifiées le 3 décembre 2026)

Scripts jetables, hors du dépôt, en lecture seule sur `.cache/reference/public-phase-0.sqlite`,
`.cache/reference/prive-phase-0.sqlite` et `.cache/divinum-officium` (Git avec `--no-lazy-fetch`).
Node 22.14.0, SQLite 3.47.2. Commit de Divinum Officium : `12159e7156102b5c1aad29c612beab281ea96ec5`.

| Mesure | Résultat |
|---|---|
| Base publique de phase 0 | 36 982 textes `la` (28 540 office, 8 442 messe), 205 dépendant du jour, 336 lignes de calendrier, 280 valeurs de `month_day` (279 jours et `01-00`) |
| Sections `Comment` | 42 (35 office, 7 messe), en anglais ou en latin. Une est dans un fichier `n` (`horas/Sancti/05-13n`) |
| Fichiers `missa/Ordo/` hors du rite romain de 1962 | `Ordo67`, `OrdoA`, `OrdoM`, `OrdoN`, `OrdoOP`, `OrdoS` : une ligne chacun. `Tabulae/data.txt` liste les « other missa Ordos » : Mozarabic, Sarum, Ambrosian, Dominican, Rubrics 1967, New Mass. La correspondance des noms est **déduite** des initiales et du contenu (rubriques anglaises dans `OrdoA` et `OrdoOP`, « Ritus initiales » dans `OrdoN`) |
| Fichiers `Sancti/MM-JJn` (premier niveau) | 60 (30 messe, 30 office), 271 lignes, aucune dépendant du jour, aucune ligne de calendrier. Ils servent la version « Rubrics 1960 - 2020 USA » (`Tabulae/Kalendaria/NC.txt`, ligne `;;Newcal` de `Tabulae/Transfer/e.txt`). Aucun renvoi depuis `Kalendaria/1954.txt`, `1955.txt`, `1960.txt`, ni depuis les fichiers lus par l'import (seul `horas/Latin/SanctiM/12-12b`, non lu, y renvoie). Titres souvent en anglais (« First Martyrs of the Church of Rome ») |
| Renvois vers les fichiers `Ordo*` ci-dessus | Aucun |
| Section `texte` (fichier sans en-tête) | 216 lignes : 205 psautier, 10 `missa/Ordo`, 1 `missa/Tempora` |
| Doublons | Aucun sur (domaine, fichier, section, condition, langue). 34 clés ont plusieurs variantes |
| Schéma v1 (section 2) | Créé en mémoire par `node:sqlite` : contraintes, clé étrangère, vue, `user_version` et empreinte fonctionnent. Les 10 insertions fautives essayées sont refusées |
| Contrôle de langue | Section 4.4 |
| Variantes (phase 0) | 34 clés à plusieurs variantes : la variante `''` y a toujours la plus petite position. 57 clés n'ont qu'une variante, conditionnelle. 308 lignes dépendent du jour : 205 par leur contenu, 106 par leur condition de variante, 3 les deux |
| `setupstring` de Divinum Officium | Avec la résolution par défaut, il **supprime** `__preamble` (SetupString.pl, `delete $sections{'__preamble'}`) : `Psalm1.txt` rend 0 section. Avec `'resolve@' => 0` (`RESOLVE_NONE`), il rend `__preamble`. Essayé avec le Perl de Git pour Windows (5.38.2) et `web/cgi-bin/DivinumOfficium/` seul |
| Extraction Perl complète (section 6.3, script jetable) | 10 s, 36 904 lignes, 14,3 Mo sur la sortie standard ; 216 `__preamble`, autant que de sections `texte` en phase 0. Copie intacte après coup (`git --no-lazy-fetch status` vide) |
| Aperçu de la comparaison sur la base de phase 0 (script jetable, règles de la section 6.4) | Propres et communs, hors `__preamble` : 31 366 identiques, 8 différents, 144 dépendant du jour, 79 non résolus (mesure du 1er décembre retrouvée). Psautier : 824 identiques, 2 différents, 65 dépendant du jour. Martyrologe : 3 995 identiques, 2 dépendant du jour. Ordinaire de la messe : 108 identiques, 7 dépendant du jour. Prières communes de l'office : 266 identiques, 3 dépendant du jour. Appendice : 23 identiques, 11 dépendant du jour. Chiffres indicatifs, à refaire par l'outil |

## 1. Renommage

### 1.1 Règles

- Code, identifiants, noms de fichiers de code, champs JSON, tables et colonnes : en anglais, selon les
  tables ci-dessous.
- **Restent tels quels** :
  - les scripts npm imposés (voir plus haut) et l'option `--prive`, citée par la spécification ;
  - les valeurs de statut de droits ;
  - `content/private/prive.sqlite`, cité par la spécification (sections 0 bis et 2) ;
  - la marque `⟦manquant Fichier:Section⟧` dans le contenu : la changer modifierait 20 textes ;
  - les noms de dossiers et de fichiers de Divinum Officium (`Latin`, `Francais`, `Sancti`…) ;
  - les termes latins précis, et les fichiers `.md` (en français) ;
  - les messages affichés à l'utilisateur : en français.
- Variables locales, paramètres et fonctions internes non listés : en anglais, au choix de l'auteur,
  verbe + complément, booléens en question.
- Un fichier suivi se renomme par `git mv`, pour garder l'historique.
- Le renommage ne change **aucun texte** de la base. Seule exception : la section `texte` devient
  `__preamble` (section 2.4).
- Aucune correction du moteur de résolution pendant le renommage. Un défaut trouvé est noté, puis corrigé
  dans une PR à part, avec la liste des textes changés (section 7).

### 1.2 Fichiers

| Ancien | Nouveau | Remarque |
|---|---|---|
| `packages/content-builder/src/textes.ts` | `packages/content-builder/src/divinum-officium-corpus.ts` | `git mv` |
| `packages/content-builder/src/import.ts` | `packages/content-builder/src/build-content-database.ts` | `git mv` ; ne garde que la ligne de commande |
| — | `packages/content-builder/src/content-database-builder.ts` | Nouveau : logique de construction, testable, sans `process.exit` |
| — | `packages/content-builder/src/rebuild-content.ts` | Nouveau : `npm run contenu` (section 5) |
| — | `packages/content-builder/src/content-exclusions.ts` | Nouveau : règles de tri (section 4) |
| — | `packages/content-builder/src/language-check.ts` | Nouveau : contrôle de langue (section 4.4) |
| — | `packages/content-builder/src/content-fingerprint.ts` | Nouveau : empreinte (section 2.3) |
| — | `packages/content-builder/language-check-exceptions.json` | Nouveau : `{ "exceptions": [] }` |
| `packages/content-builder/src/verifier-droits.ts` | `packages/content-builder/src/verify-rights.ts` | `git mv` ; le script npm garde son nom |
| `packages/content-builder/test/verifier-droits.test.ts` | `packages/content-builder/test/rights-verification.test.ts` | `git mv` |
| `packages/content-builder/test-contenu/` | `packages/content-builder/test-content/` | `git mv` du dossier |
| `packages/content-builder/test-contenu/base-publique.test.ts` | `packages/content-builder/test-content/public-database.test.ts` | `git mv` |
| `content/sources/actifs.json` | `content/sources/assets.json` | `git mv` |
| `content/sources/do-francais.json` | `content/sources/do-french.json` | `git mv` ; `id` devient `do-french` |

Noms inchangés (le contenu, lui, change) : `conditions.ts`, `divinum-officium.ts`,
`fetch-divinum-officium.ts`, `paths.ts`, `rights-verification.ts`, `text-sources.ts`,
`dependency-licenses.ts`, `do-latin.json`, `public.sqlite`.

À suivre dans la même PR : `include` de `packages/content-builder/tsconfig.json` (`test-contenu` →
`test-content`), les chemins cités dans les messages et commentaires.

### 1.3 `@vigilia/liturgy-engine` (`src/conditions.ts`)

Les nouveaux noms suivent ceux de `SetupString.pl`, que le code porte.

| Ancien | Nouveau | Genre |
|---|---|---|
| `Verite` | `ConditionTruth` | type exporté (`boolean \| null`) |
| `VERSION` | `DEFAULT_RUBRICS_VERSION` | constante exportée (`'Rubrics 1960 - 1960'`) |
| `Contexte` | `ConditionContext` | type exporté |
| `Contexte.version` | `ConditionContext.rubricsVersion` | champ |
| `Contexte.sujets` | `ConditionContext.subjects` | champ |
| `SUJETS` | `CONDITION_SUBJECTS` | interne (Perl `%subjects`) |
| `STATIQUES` | `RUBRICS_VERSION_SUBJECTS` | interne |
| `PREDICATS` | `NAMED_PREDICATES` | interne (Perl `%predicates`) |
| `terme` | `evaluateConditionTerm` | fonction interne |
| `vero` | `evaluateCondition` | fonction exportée (Perl `vero`) |
| `POIDS` | `STOPWORD_WEIGHTS` | interne (Perl `%stopword_weights`) |
| `ARRIERE` | `BACKSCOPED_STOPWORDS` | interne (Perl `%backscoped_stopwords`) |
| `PORTEE` | `SCOPE_PATTERN` | interne (Perl `$scope_regex`) |
| `COND` | `CONDITIONAL_PATTERN` | constante exportée (Perl `$conditional_regex`) |
| `LIGNE_COND` | `CONDITIONAL_LINE_PATTERN` | interne |
| `VIDE` | `BLANK_LINE_PATTERN` | interne (Perl `$blankline_regex`) |
| `NULLE`, `LIGNE`, `BLOC`, `NID` | `SCOPE_NULL`, `SCOPE_LINE`, `SCOPE_CHUNK`, `SCOPE_NEST` | internes (mêmes noms en Perl) |
| `Cadre` | `ConditionalFrame` | type interne |
| valeurs 0, 1, 2 du cadre | `COND_NOT_YET_AFFIRMATIVE`, `COND_AFFIRMATIVE`, `COND_DUMMY_FRAME` | constantes internes (Perl) |
| `traiterLignes` | `processConditionalLines` | fonction exportée (Perl `process_conditional_lines`) |
| résultat `{ lignes, dynamique }` | `{ lines, isDayDependent }` | type de retour |

### 1.4 `@vigilia/content-builder`

`src/divinum-officium-corpus.ts` (ex-`textes.ts`) :

| Ancien | Nouveau | Genre |
|---|---|---|
| `Section` | `CorpusSection` | type exporté |
| `Section.nom` | `name` | champ |
| `Section.condition` | `variantCondition` | champ |
| `Section.lignes` | `lines` | champ |
| `Section.dynamique` | `isDayDependent` | champ |
| `ENTETE` | `SECTION_HEADER_PATTERN` | interne |
| `REF` | `INCLUSION_PATTERN` | interne (Perl `$InclusionRegex`) |
| `12` (profondeur des renvois) | `MAX_INCLUSION_DEPTH` | constante interne |
| `Corpus` | `DivinumOfficiumCorpus` | classe exportée |
| `cache` | `parsedFiles` | champ privé |
| `manquants` | `missingReferences` | champ public en lecture |
| `substitutionsRefusees` | `rejectedSubstitutions` | champ public en lecture |
| `racine` | `webRoot` | champ et paramètre du constructeur |
| `langue` | `languageFolder` | champ et paramètre du constructeur |
| `lire(domaine, fichier)` | `readFile(domain, file)` | méthode |
| `ou(domaine, fichier)` | `selectDomainForFile(domain, file)` | méthode |
| `sections(domaine, fichier, vus)` | `listSections(domain, file, visitedFiles)` | méthode |
| `resoudre(domaine, fichier, s, prof)` | `resolveSection(domain, file, section, depth)` | méthode ; résultat `{ text, isDayDependent }` |
| `substituer(texte, subs)` | `applySubstitutions(text, substitutions)` | méthode |
| `ancrer` | `anchorInclusion` | fonction interne |
| `analyser` | `parseSections` | fonction exportée |
| `'__preamble'` écrit en dur | `PREAMBLE_SECTION_NAME` | importée de `@vigilia/content-schema` |
| `` `⟦manquant ${f}:${n}⟧` `` | `` `${MISSING_REFERENCE_MARKER_PREFIX}${f}:${n}⟧` `` | préfixe importé de `@vigilia/content-schema`, valeur inchangée |

`src/import.ts`, réparti entre `build-content-database.ts` (ligne de commande) et
`content-database-builder.ts` (logique) :

| Ancien | Nouveau | Genre |
|---|---|---|
| `arreter` | `exitWithError` | fonction de la ligne de commande |
| `lireOuArreter` | `runOrExit` | fonction de la ligne de commande |
| `prive` | `isPrivateBuild` | variable |
| `inconnus` | `unknownArgs` | variable |
| `depot` | `cacheDirectory` | variable |
| `usage` | `scope` (`DivinumOfficiumScope`) | variable |
| `probleme` | `cacheProblem` | variable |
| `CORPUS` | `config.corpora` | déplacé dans `divinum-officium.json` |
| `sansFiche` | `sourceIdsWithoutSheet` | variable |
| `retenues` | `selectedSources` | variable |
| `www` | `webRoot` | variable |
| `cible` | `databasePath` | variable |
| `db` | `database` | variable |
| `insSource` | `insertSource` | requête préparée |
| `DOSSIERS` | `config.includedFolders` | déplacé dans `divinum-officium.json` |
| `ins` | `insertText` | requête préparée |
| `kal` | `calendarEntriesByMonthDay` | variable |
| `insJour` | `insertCalendarEntry` | requête préparée |
| `['1570', …, '1960']` | `KALENDARIUM_EDITIONS` | constante exportée, valeurs inchangées |
| `bilan` | `report` (type `ContentBuildReport`) | variable |
| clés du bilan `textes`, `dependantsDuJour`, `renvoisManquants`, `substitutionsRefusees`, `exemples`, `joursAuCalendrier`, `base` | `textCount`, `dayDependentTextCount`, `missingReferenceCount`, `rejectedSubstitutions`, `missingReferenceExamples`, `calendarDayCount`, `databasePath` | champs JSON du rapport |

Nouvelles fonctions exportées par `src/index.ts` (signatures exactes, utilisées par le lot 2) :

```ts
export function buildContentDatabase(options: ContentBuildOptions): ContentBuildReport;
export type ContentBuildOptions = {
  config: DivinumOfficiumConfig;       // divinum-officium.json validé
  cacheDirectory: string;              // .cache/divinum-officium
  sources: TextSource[];               // fiches validées
  scope: DivinumOfficiumScope;         // 'public' | 'private'
  databasePath: string;
  builtAt: string;                     // AAAA-MM-JJTHH:MM:SSZ
  vigiliaCommit: string;               // section 2.2
  repositoryRoot?: string;             // ajouté à l'application : chemin relatif du rapport
};
export function matchExclusionRule(exclusions: ContentExclusions, key: SectionKey): ExclusionMatch | null;
export type SectionKey = { domain: TextDomain; file: string; section: string };
export type ExclusionMatch = {
  kind: 'file' | 'sectionName' | 'section'; reason: string;
  element: string;                     // ajouté à l'application : « missa/Ordo/OrdoN », « Comment »…
};
export function checkTextLanguage(text: string): LanguageCheckResult;
export type LanguageCheckResult = {
  wordCount: number; englishMarkerCount: number; frenchMarkerCount: number;
  suspectedLanguage: 'en' | 'fr' | null;
};
export function computeContentFingerprint(database: DatabaseSync): string; // « sha256:<64 hex> »
```

`ContentBuildReport` (aussi écrit dans `content/build/public-report.json` ou
`content/private/prive-report.json`, à côté de la base, donc ignoré par Git) :

```ts
type ContentBuildReport = {
  databaseKind: 'public' | 'private';
  databasePath: string;                // relatif à la racine, avec « / »
  schemaVersion: number;
  divinumOfficiumCommit: string;
  contentFingerprint: string;
  corpora: {
    sourceId: string; language: string;
    textCount: number; dayDependentTextCount: number;
    missingReferenceCount: number;     // même calcul qu'en phase 0 : tous les renvois résolus
    missingReferenceExamples: string[]; // 25 au plus
    rejectedSubstitutions: string[];
    textsWithMissingReferenceMarker: number;
    excludedTextCounts: { file: number; sectionName: number; section: number };
  }[];
  calendarEntryCount: number;
  calendarDayCount: number;
  languageCheck: { checkedTextCount: number; flaggedTexts: FlaggedText[] }; // textes « la » seulement
};
type FlaggedText = {
  domain: TextDomain; file: string; section: string; variantCondition: string; language: string;
  suspectedLanguage: 'en' | 'fr'; markerCount: number; wordCount: number; // repères de la langue soupçonnée
};
```

`ensureDivinumOfficiumCache` (`divinum-officium.ts`) : une copie au bon commit, non modifiée, à qui
manquent des **dossiers publics** est complétée par `git sparse-checkout add`, comme pour le français
aujourd'hui (résultat `'completed'`). Le dossier n'est jamais supprimé. Test ajouté.

### 1.5 `@vigilia/content-schema` et `@vigilia/content-reader`

| Fichier | Ancien | Nouveau |
|---|---|---|
| `asset-manifest.ts` | `ASSET_MANIFEST_FILE_NAME = 'actifs.json'` | même nom, valeur `'assets.json'` |
| `text-source.ts` | `SOURCE_ID_PATTERN` (interne) | exporté |
| `text-source.ts` | — | `RESERVED_SOURCE_IDS = ['assets']` |
| `database-schema.ts` | — | `CONTENT_DATABASE_SCHEMA_VERSION = 1` |
| `database-schema.ts` | — | `TEXT_DOMAINS = ['missa', 'horas']`, type `TextDomain` |
| `database-schema.ts` | — | `CONTENT_METADATA_NAMES` (section 2.2) |
| `database-schema.ts` | — | `PREAMBLE_SECTION_NAME = '__preamble'` |
| `database-schema.ts` | — | `MISSING_REFERENCE_MARKER_PREFIX = '⟦manquant '` |
| `database-schema.ts` | `PUBLIC_DATABASE_LANGUAGES = ['la']` | inchangé (le français entre en phase 7) |
| `content-reader` `index.ts` | `TextDomain` (local) | importé de `@vigilia/content-schema` : dépendance `"@vigilia/content-schema": "0.0.0"` ajoutée, puis `npm install` |
| `content-reader` | `TextLanguage` | `LanguageCode` |
| `content-reader` | `StoredText.condition` | `variantCondition` ; ajout de `position`, `reviewer`, `reviewedOn` (relecture **du texte**) |
| `content-reader` | `findTexts` « dans l'ordre de la base » | dans l'ordre de `position` croissante (section 2.8) |
| `content-reader` | `FixedCalendarEntry.order` | `position` ; ajout de `sourceId` |
| `content-reader` | — | `ContentDatabaseMetadata`, `TextProvenance`, `readMetadata()`, `readTextProvenance(textKey)` |

`content-reader` reste une interface sans implémentation (phase 2). Correspondance colonne → propriété :
`snake_case` → `camelCase`, `is_day_dependent` 0/1 → booléen, `authors` et `languages` JSON → tableaux,
`schema_version` et `text_count` → nombres.

### 1.6 Champs JSON

Fiche de source (`content/sources/<id>.json`) :

| Ancien | Nouveau |
|---|---|
| `id` | `id` |
| `nom` | `name` |
| `auteurs` | `authors` |
| `edition` | `edition` |
| `lien` | `url` |
| `licence` | `license` |
| `statut` | `rightsStatus` |
| `preuve` | `proof` |
| `note` | `note` |
| `relecture` | `review` (relecture de la **fiche**, section 3) |
| `relecture.relecteur` | `review.reviewer` |
| `relecture.date` | `review.reviewedOn` |
| — | `repositoryRightsStatus` (facultatif, section 3) |
| — | `digitalFile` (obligatoire, section 3) |

Manifeste des actifs : fichier `actifs.json` → `assets.json` ; `actifs` → `assets` ; `chemin` → `path` ;
`origine` → `origin` ; `licence` → `license` ; `statut` → `rightsStatus` ; `preuve` → `proof` ;
`sha256` → `sha256`. Les valeurs ne changent pas.

`divinum-officium.json` : champs existants inchangés ; champs ajoutés en section 4.1.

### 1.7 Tables et colonnes SQLite

| Phase 0 | Version 1 |
|---|---|
| `sources` | `sources` |
| `sources.nom` | `sources.name` |
| `sources.statut` | `sources.rights_status` |
| `sources.id`, `sources.note` | inchangées |
| — | `sources.authors`, `edition`, `url`, `license`, `proof`, `digital_file`, `reviewer`, `reviewed_on` |
| `textes` | `texts` |
| `textes.domaine` | `texts.domain` |
| `textes.fichier` | `texts.file` |
| `textes.section` | `texts.section` (valeur `texte` → `__preamble`) |
| `textes.condition` | `texts.variant_condition` |
| `textes.ordre` | `texts.position` |
| `textes.langue` | `texts.language` |
| `textes.dynamique` | `texts.is_day_dependent` |
| `textes.contenu` | `texts.content` |
| `textes.id`, `textes.source_id` | `texts.id`, `texts.source_id` |
| — | `texts.reviewer`, `texts.reviewed_on` |
| index `textes_cle` | contrainte `UNIQUE` (son index) et index `texts_by_source` |
| `calendrier` | `calendar_entries` |
| `calendrier.jour` | `calendar_entries.month_day` |
| `calendrier.ordre` | `calendar_entries.position` |
| `calendrier.fichier` | `calendar_entries.file` |
| `calendrier.titre` | `calendar_entries.title` |
| `calendrier.rang` | `calendar_entries.rank` |
| — | `calendar_entries.source_id` |
| — | table `metadata`, vue `text_provenance` |

### 1.8 Scripts npm

| Racine | Paquet | Fichier lancé |
|---|---|---|
| `contenu` (nouveau) | `@vigilia/content-builder`, `contenu` | `src/rebuild-content.ts` |
| `contenu:sources` | `@vigilia/content-builder`, `contenu:sources` (ex-`sources`) | `src/fetch-divinum-officium.ts` |
| `contenu:construire` | `@vigilia/content-builder`, `contenu:construire` (ex-`construire`) | `src/build-content-database.ts` |
| `verifier-droits` | `@vigilia/content-builder`, `verifier-droits` | `src/verify-rights.ts` |
| `test:contenu` | `@vigilia/content-builder`, `test:contenu` | `vitest run --dir test-content` |
| `contenu:comparer` (nouveau) | `@vigilia/reference-comparison`, `contenu:comparer` | `src/compare-with-divinum-officium.ts` |
| `contenu:non-regression` (nouveau) | `@vigilia/reference-comparison`, `contenu:non-regression` | `src/check-non-regression.ts` (logique : `compareContentDatabases` de `@vigilia/content-builder`) |

La racine délègue par le même nom, avec `--` à la fin pour passer les options
(`"contenu": "npm run contenu -w @vigilia/content-builder --"`). Les nouveaux scripts suivent la famille
`contenu:` en français, pour la cohérence de ce que tape le propriétaire. Leurs options nouvelles sont en
anglais (`--base`, `--check`, `--reference`, `--candidate`).

### 1.9 `.github/workflows/ci.yml`

| Ancien | Nouveau |
|---|---|
| identifiant de job `qualite` | `quality` |
| identifiant de job `contenu` | `content` |
| variables shell `bases`, `fichier`, `dossier` | `databases`, `file`, `folder` |

Les `name:` affichés (« Qualité », « Contenu ») **ne changent pas** : ce sont les noms que viserait une
protection de `main`. Constaté à l'application : la protection de branche n'est pas disponible pour ce
dépôt privé avec l'offre gratuite de GitHub (API, HTTP 403). Aucune vérification n'est donc imposée par
GitHub ; on regarde la CI avant de merger. (Le dépôt est public depuis le 18 décembre 2026, et `main` protégée
depuis le 23 : une approbation est demandée, aucun contrôle de CI n'est obligatoire ; voir
[architecture.md](../architecture.md), « Intégration continue ».)

## 2. Schéma SQLite, version 1

Source de vérité : `CONTENT_DATABASE_SCHEMA_SQL` dans `packages/content-schema/src/database-schema.ts`,
construit à partir de `RIGHTS_STATUSES`, `TEXT_DOMAINS` et `CONTENT_DATABASE_SCHEMA_VERSION`. Même schéma
pour la base publique et la base privée.

### 2.1 SQL

```sql
CREATE TABLE metadata (
  name TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL
);

CREATE TABLE sources (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  authors TEXT NOT NULL CHECK (json_valid(authors) AND json_type(authors) = 'array'),
  edition TEXT NOT NULL,
  url TEXT NOT NULL,
  license TEXT NOT NULL,
  rights_status TEXT NOT NULL
    CHECK (rights_status IN ('libre', 'licence_ouverte', 'a_clarifier', 'autorisation_requise')),
  proof TEXT NOT NULL,
  digital_file TEXT NOT NULL,
  note TEXT NOT NULL,
  reviewer TEXT,
  reviewed_on TEXT CHECK (reviewed_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  CHECK ((reviewer IS NULL) = (reviewed_on IS NULL))
);

CREATE TABLE texts (
  id INTEGER PRIMARY KEY,
  domain TEXT NOT NULL CHECK (domain IN ('missa', 'horas')),
  file TEXT NOT NULL,
  section TEXT NOT NULL,
  variant_condition TEXT NOT NULL DEFAULT '',
  language TEXT NOT NULL CHECK (language GLOB '[a-z][a-z]' OR language GLOB '[a-z][a-z][a-z]'),
  position INTEGER NOT NULL CHECK (position >= 0),
  is_day_dependent INTEGER NOT NULL CHECK (is_day_dependent IN (0, 1)),
  content TEXT NOT NULL CHECK (trim(content) <> ''),
  source_id TEXT NOT NULL REFERENCES sources(id),
  reviewer TEXT,
  reviewed_on TEXT CHECK (reviewed_on GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  CHECK ((reviewer IS NULL) = (reviewed_on IS NULL)),
  UNIQUE (domain, file, section, variant_condition, language)
);
CREATE INDEX texts_by_source ON texts(source_id, language);

CREATE TABLE calendar_entries (
  month_day TEXT NOT NULL CHECK (month_day GLOB '[0-1][0-9]-[0-3][0-9]'),
  position INTEGER NOT NULL CHECK (position >= 0),
  file TEXT NOT NULL,
  title TEXT NOT NULL,
  rank TEXT NOT NULL,
  source_id TEXT NOT NULL REFERENCES sources(id),
  PRIMARY KEY (month_day, position)
);

CREATE VIEW text_provenance AS
SELECT t.id AS text_id, t.domain, t.file, t.section, t.variant_condition, t.language,
       s.id AS source_id, s.name AS source_name, s.authors, s.edition, s.url, s.license,
       s.rights_status, s.proof, s.digital_file,
       t.reviewer AS text_reviewer, t.reviewed_on AS text_reviewed_on,
       s.reviewer AS source_reviewer, s.reviewed_on AS source_reviewed_on
FROM texts AS t JOIN sources AS s ON s.id = t.source_id;

PRAGMA user_version = 1;
```

Sens des colonnes :

| Colonne | Sens |
|---|---|
| `sources.*` | Copie de la fiche : `authors` en tableau JSON ; `digital_file` depuis `digitalFile` ; `reviewer`, `reviewed_on` depuis `review` (relecture de la fiche, pas des textes) |
| `texts.id` | Numéro interne, valable pour **une** construction. Jamais stocké hors de la base (section 2.5) |
| `texts.domain` | `missa` ou `horas` |
| `texts.file` | Chemin relatif au dossier de langue, sans `.txt`, avec « / » (ex. `Sancti/10-07`) |
| `texts.section` | Nom de section (ex. `Introitus`) ; `__preamble` pour un fichier sans en-tête (psaumes, ordinaire) |
| `texts.variant_condition` | Condition de l'en-tête de section, gardée parce qu'elle dépend du jour ; `''` pour la variante sans condition. Indépendante de `is_day_dependent` (section 2.8) |
| `texts.language` | Code de langue (`la`, `fr`), donné par le corpus (section 4.1) |
| `texts.position` | Rang de la section dans la liste `listSections` du fichier, compté **avant** le retrait des sections vides et des exclusions, comme en phase 0 |
| `texts.is_day_dependent` | 1 si le contenu garde des conditions à évaluer selon le jour (`processConditionalLines`) |
| `texts.content` | Texte résolu : héritages et renvois remplacés, conditions de 1960 appliquées. Le `CHECK` ne refuse pas un contenu fait seulement de sauts de ligne (`trim()` de SQLite n'ôte que les espaces) ; la construction écarte déjà ces sections (`trim` de JavaScript) |
| `texts.reviewer`, `reviewed_on` | Relecture humaine de **ce** texte (ligne à ligne). `NULL` : brouillon, ou texte de référence non relu. `NULL` partout en phase 1 ; remplies en phase 7 (section 2.5) |
| `calendar_entries.*` | Fêtes fixes de 1960, comme en phase 0 ; `source_id` = `calendarSourceId` (section 4.1). `rank` : valeur brute de la table (section 2.8) |
| `text_provenance` | Ce que la spécification exige pour chaque texte : source, auteurs, édition, lien, licence, statut, preuve, fichier numérique, relecteur et date. La relecture du texte et celle de la fiche restent **séparées** : une fiche relue ne fait pas d'un texte un texte relu |

### 2.2 Table `metadata`

Une ligne par nom, valeurs en texte. `CONTENT_METADATA_NAMES` liste ces noms, dans cet ordre :

| `name` | `value` |
|---|---|
| `schema_version` | `1` (égal à `PRAGMA user_version`) |
| `database_kind` | `public` ou `private` |
| `built_at` | Date de construction, UTC, à la seconde : `2026-12-03T21:47:00Z` |
| `vigilia_commit` | `git rev-parse HEAD` du dépôt Vigilia, suivi de `+modified` si `git status --porcelain --untracked-files=no` n'est pas vide ; `unknown` si Git échoue |
| `divinum_officium_repository` | `repositoryUrl` de `divinum-officium.json` |
| `divinum_officium_commit` | `commit` de `divinum-officium.json` |
| `languages` | Tableau JSON trié des langues présentes dans `texts` (ex. `["la"]`) |
| `text_count` | Nombre de lignes de `texts`, en décimal |
| `content_fingerprint` | Empreinte du contenu (section 2.3) |

### 2.3 Empreinte du contenu

- SHA-256 en UTF-8, écrit `sha256:` suivi de 64 caractères hexadécimaux minuscules.
- Entrée : pour chaque table, dans cet ordre, une ligne `#<table>\n`, puis une ligne par enregistrement,
  `JSON.stringify(valeurs)` suivi de `\n` :
  - `sources` : `id, name, authors, edition, url, license, rights_status, proof, digital_file, note, reviewer, reviewed_on`, triées par `id` ;
  - `texts` : `domain, file, section, variant_condition, language, position, is_day_dependent, content, source_id, reviewer, reviewed_on` (sans `id`), triées par `domain, file, section, variant_condition, language` ;
  - `calendar_entries` : `month_day, position, file, title, rank, source_id`, triées par `month_day, position`.
- Tri par `ORDER BY` de SQLite, collation `BINARY`. Valeurs telles que `node:sqlite` les rend : chaîne,
  nombre ou `null`.
- `metadata` n'entre pas dans l'empreinte. Deux constructions des mêmes entrées ont donc la même
  empreinte, même si `built_at` diffère.
- L'empreinte du **fichier** (pour l'app, phase 3) est calculée après coup, sur le fichier fini. Elle
  n'est pas dans la base.

### 2.4 Règles d'écriture

1. Supprimer la base cible, l'ouvrir, `PRAGMA foreign_keys = ON`, exécuter `CONTENT_DATABASE_SCHEMA_SQL`.
2. Tout écrire dans une transaction : `metadata` en dernier, après le calcul de l'empreinte.
3. `COMMIT`, puis `VACUUM` (il garde `user_version`).
4. Ordre d'insertion, donc des `id` : corpus dans l'ordre de `corpora` ; domaines dans l'ordre de
   `TEXT_DOMAINS` ; dossiers dans l'ordre de `includedFolders` ; dans chaque dossier, fichiers triés par
   chemin **avec « / »** (tri JavaScript par défaut, après remplacement de `\` par `/`) ; sections dans l'ordre de
   `listSections`. Les `id` sont alors les mêmes sous Windows et sous Linux. En phase 0, le tri portait
   sur des chemins Windows : les `id` ne se comparent pas d'une phase à l'autre.
5. Pour chaque section : résoudre ; si le texte résolu est vide (après `trim`), l'ignorer ; sinon, si
   une exclusion s'applique (section 4.3), la compter ; sinon, l'insérer.
6. Un fichier dont `listSections` est vide (aucune section propre ni héritée) donne une seule ligne,
   section `PREAMBLE_SECTION_NAME` (`__preamble`), à la position 0, si son préambule résolu n'est pas
   vide. C'est le nom de la clé dans `setupstring_parse_file` de Divinum Officium. Attention :
   `setupstring` supprime cette clé, sauf avec `'resolve@' => 0` (mesure préalable). La comparaison
   l'obtient ainsi (section 6.3), sans table de correspondance.
7. Une violation de `UNIQUE` arrête la construction avec la clé fautive. Aucune ligne n'est écartée en
   silence.

### 2.5 Variantes, langues et traductions

- **Variante conditionnelle** : même `(domain, file, section, language)`, `variant_condition` différente.
  `''` est la variante sans condition. Un texte qui dépend du jour garde ses conditions dans `content`
  (`is_day_dependent = 1`) ; le moteur les évalue à l'affichage (phase 2).
- **Plusieurs langues** : une ligne par langue, même clé sans la langue. L'app joint le latin et la
  traduction par `(domain, file, section, variant_condition)`.
- **Une seule source par texte et par langue** (contrainte `UNIQUE`). Plusieurs sources dans une même
  langue restent possibles, pour des textes différents (lectures d'une source, psaumes d'une autre) :
  deux corpus de même langue sont admis, chacun limité par `includedPaths` (section 4.1). Une clé
  produite par deux corpus arrête la construction (section 2.4, point 7).
- **Remplacer une traduction** : nouvelle fiche dans `content/sources/`, puis, dans
  `divinum-officium.json`, changer le `sourceId` d'un corpus ou ajouter un corpus limité par
  `includedPaths`, et reconstruire. Le schéma, le lecteur et l'app ne changent pas : chaque ligne porte
  sa source. Seule une source d'un format **nouveau** (autre que celui de Divinum Officium) demande un
  importeur, une fois par format.
- **Relecture d'un texte (phase 7)** : un texte sans `reviewer` est un brouillon. En phase 7,
  `verifier-droits` refusera dans la base publique tout texte d'une autre langue que `la` sans relecture
  **du texte** (la relecture de la fiche ne suffit pas). Le fichier versionné des relectures notera
  l'empreinte SHA-256 du texte relu ; la construction ne recopie une relecture que si l'empreinte
  correspond : un texte changé redevient brouillon. Format décidé en phase 7.
- **Clé stable** : `(domain, file, section, variant_condition, language)`. Les données de l'utilisateur
  (notes, signets, position de lecture) l'utilisent, jamais `texts.id`.

### 2.6 Recherche

- Pas de FTS5 dans la base : `node:sqlite` de Node 22.14 ne l'a pas (« no such module: fts5 »).
- L'app (phase 3) construit l'index dans une base à elle, inscriptible, à partir de `texts.id` et
  `texts.content`. Elle le reconstruit à **chaque remplacement** de la base (empreinte du fichier
  différente), pas seulement quand `content_fingerprint` change : `texts.id` ne vaut que pour une
  construction, et un autre ordre d'insertion donne d'autres `id` pour la même empreinte. La base de
  contenu reste en lecture seule.

### 2.7 Migrations

- **Base de contenu** : jamais migrée sur place. Elle est reconstruite de zéro, puis remplacée entière
  dans l'app (phase 3 : copie, contrôle de l'empreinte du fichier, échange atomique, retour arrière).
- Un lecteur vérifie `PRAGMA user_version`. S'il ne connaît pas cette version, il s'arrête avec un
  message clair ; il ne lit jamais « au mieux ».
- Changer le schéma : une ADR (ou une modification de celle-ci), `CONTENT_DATABASE_SCHEMA_VERSION` + 1,
  le SQL, les lecteurs, `docs/modele-de-donnees.md`, les tests, la lecture de l'outil de non-régression
  (section 7), dans la même PR. Puis reconstruire et comparer à la base précédente.
- **Données de l'utilisateur** : seconde base, migrations SQL testées depuis chaque version publiée
  (phase 3 et suivantes). Une clé qui disparaît (exclusion, nouveau commit de Divinum Officium) laisse
  une annotation orpheline : l'app la montre comme « texte introuvable », sans la supprimer.

### 2.8 Ce que la version 1 donne aux phases suivantes, et ce qu'elle ne donne pas

Phase 2 (calendrier et messe) :

- **Choix d'une variante**, à porter de `setupstring_parse_file` (SetupString.pl : un en-tête dont la
  condition est vraie remplace la section de même nom lue avant lui). Parmi les lignes de même
  `(domain, file, section, language)`, garder celle de plus grande `position` dont `variant_condition`
  est vraie (`evaluateCondition`) ; `''` est toujours vraie ; aucune vraie : la section n'existe pas ce
  jour-là. Puis, si `is_day_dependent`, appliquer `processConditionalLines` au contenu. À confirmer par
  la comparaison jour par jour. **Complété le 4 décembre** (Application, plus bas) : jamais sur
  `__preamble`, conditions avant renvois, renvois gardés résolus ensuite ; algorithme à jour dans
  `docs/modele-de-donnees.md`.
- **Textes dépendant du jour** : `is_day_dependent` ne compte que les conditions **dans** le contenu.
  Une ligne dépend aussi du jour si `variant_condition <> ''`. Phase 0 : 308 lignes en tout, dont 205
  par le contenu (le chiffre de la spécification, section 4) ; 57 clés n'ont qu'une variante,
  conditionnelle. À remesurer sur la base de phase 1 et à écrire dans `docs/modele-de-donnees.md`.
- **Calendrier** : `calendar_entries` donne les fêtes fixes de 1960 (chaîne 1570 → 1960 des
  `Kalendaria`). `rank` est la valeur brute de la table, pas la classe : en phase 0, `1` à `6`, `1.5`,
  `''` (2 lignes) et ` Mart"` (`11-11`, position 1 : `Kalendaria/1570.txt` met un `=` entre guillemets,
  que l'import coupe ; défaut gardé tel quel en phase 1, section 1.1). La classe vient de la section
  `[Rank]` du fichier, dans `texts`. Les titres ne passaient pas par le contrôle de langue : en phase 0,
  `05-26` position 1 est en anglais (`S. Eleutherius pope and martyr`). Depuis le 4 décembre, ils y
  passent ; ce titre est gardé, noté dans `calendarTitles` (Application, plus bas). Son sort : phase 2.
- **Absents de la version 1** : tables de transfert (`Tabulae/Transfer`, `Tabulae/Stransfer`), tables
  `Tabulae/Tempora` (propres locaux), `Tabulae/data.txt`, et le choix du fichier `Tempora` d'une date
  (calcul du moteur). Le moteur reste sans I/O : ces données passeront par `content-reader`, avec une
  version 2 du schéma (section 2.7), décidée en phase 2. Rien dans la version 1 ne l'empêche.

Phase 5 : le psautier de Pie XII (dossier `web/www/horas/Latin-Bea` de Divinum Officium, absent de la
copie) aurait la même clé que celui de la Vulgate, en `la` : la contrainte `UNIQUE` le refuse. Il faudra
une dimension de clé de plus, par une ADR de la phase 5.

Phase 7 : relecture par texte, brouillons, plusieurs sources par langue : section 2.5.

## 3. Fiches de sources et manifeste des actifs

Emplacement : `content/sources/`. Le manifeste y reste (`content/sources/assets.json`) : tout ce qui
touche aux droits est dans un seul dossier, déjà le seul admis sous `content/`. L'identifiant `assets`
est donc réservé aux fiches.

```ts
const nonEmptyText = () => z.string().trim().min(1);

export const sourceReviewSchema = z.strictObject({
  reviewer: nonEmptyText(),
  reviewedOn: z.iso.date(),                       // AAAA-MM-JJ
});

export const textSourceSchema = z.strictObject({
  id: z.string().regex(SOURCE_ID_PATTERN).refine((id) => !RESERVED_SOURCE_IDS.includes(id)),
  name: nonEmptyText(),
  authors: z.array(nonEmptyText()).min(1),
  edition: nonEmptyText(),
  url: z.url({ protocol: /^https?$/ }),
  license: nonEmptyText(),
  rightsStatus: z.enum(RIGHTS_STATUSES),          // application : base publique si libre ou licence_ouverte
  repositoryRightsStatus: z.enum(RIGHTS_STATUSES).optional(),
  proof: nonEmptyText(),
  digitalFile: nonEmptyText(),                    // fichier numérique : origine, conditions, preuve
  note: nonEmptyText(),
  review: sourceReviewSchema.optional(),          // relecture de la fiche (analyse des droits)
});

export const declaredAssetSchema = z.strictObject({
  path: z.string().refine(isRepositoryRelativePath),
  origin: nonEmptyText(),
  license: nonEmptyText(),
  rightsStatus: z.enum(RIGHTS_STATUSES),          // verifier-droits exige un statut publiable
  proof: nonEmptyText(),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
});

export const assetManifestSchema = z
  .strictObject({ assets: z.array(declaredAssetSchema) })
  .superRefine(/* un chemin n'apparaît qu'une fois, message « path déclaré deux fois » */);
```

- `rightsStatus` vaut pour l'**application** (base publique). `repositoryRightsStatus` vaut pour le
  **dépôt public** (spécification, section 5 : « note les deux séparément »). Absent, rien de cette source
  ne peut être versionné. En phase 1 aucun texte n'est versionné : le champ n'est pas encore contrôlé. Il
  le sera avec `content/original/` (phase 7).
- `digitalFile` répond à la spécification, section 5 : « Contrôle du fichier numérique autant que de
  l'œuvre ». Il dit quel fichier numérique est utilisé (numérisation, OCR, saisie), qui l'a produit, à
  quelles conditions, et où elles sont écrites. `rightsStatus` tient compte de l'œuvre **et** du fichier.
- `review` est la relecture humaine de la **fiche** (analyse des droits) : qui l'a validée, quand. Ce
  n'est pas la relecture des textes (section 2.5).
- Pour un actif, le fichier est à la fois dans le dépôt et dans l'app : un seul statut suffit.
- `do-latin.json` : la note est mise à jour (ADR 0006 acceptée, option A, le 3 décembre 2026 ; tri
  appliqué selon cette ADR) ; la phrase sur les numérisations passe de `note` à `digitalFile`, qui vaut :
  « Fichiers texte du dépôt Divinum Officium. Selon web/www/horas/Help/credits.html, le latin vient
  d'abord d'une numérisation du Bréviaire romain de Ratisbonne (1888) par l'University of St Michael's
  College de Toronto, annoncée pour un usage personnel, éducatif et non commercial, puis a été adapté sur
  des bréviaires de 1943 à 1962 ; la Vulgate accentuée a été fournie par l'abbaye Saint-Joseph de
  Clairval. Conditions de ces numérisations à clarifier avant toute publication (ADR 0006, option A). »
  Aucun autre champ ne change de valeur.
- `do-french.json` (ex-`do-francais.json`) : `id` = `do-french` ; `digitalFile` vaut « Fichiers texte du
  dépôt Divinum Officium, dossiers Francais. Origine des fichiers numériques non indiquée texte par texte
  (web/www/horas/Help/credits.html). » ; le reste à l'identique.

## 4. Tri du contenu

### 4.1 Nouveaux champs de `divinum-officium.json`

```json
{
  "repositoryUrl": "…inchangé…",
  "commit": "…inchangé…",
  "publicSparseCheckoutPaths": ["…inchangés…", "/web/cgi-bin/horas/", "/web/cgi-bin/missa/"],
  "privateSparseCheckoutPaths": ["…inchangés…"],
  "corpora": [
    { "languageFolder": "Latin", "language": "la", "sourceId": "do-latin" },
    { "languageFolder": "Francais", "language": "fr", "sourceId": "do-french" }
  ],
  "calendarSourceId": "do-latin",
  "includedFolders": {
    "missa": ["Commune", "Sancti", "Tempora", "Ordo"],
    "horas": ["Commune", "Sancti", "Tempora", "Psalterium", "Martyrologium", "Appendix"]
  },
  "exclusions": {
    "files": [ { "reason": "…", "paths": ["missa/Ordo/OrdoN"] } ],
    "sectionNames": [ { "reason": "…", "names": ["Comment"] } ],
    "sections": [ { "reason": "…", "path": "horas/Sancti/04-23", "section": "Lectio94" } ]
  }
}
```

Les deux chemins `cgi-bin` (code Perl, MIT) sont ajoutés par le lot 2 (section 9). Validation zod, dans
`divinum-officium.ts` :

- `corpora` : au moins un ; `languageFolder` `^[A-Za-z-]+$` ; `language` `^[a-z]{2,3}$` (deux corpus
  peuvent avoir la même langue) ; `sourceId` au format des identifiants de fiche, unique dans `corpora`.
- `includedPaths` (facultatif, par corpus) : liste non vide de chemins `domaine/chemin` (même format que
  les chemins d'exclusion). Le corpus ne lit alors que les fichiers de `includedFolders` égaux à l'un de
  ces chemins ou placés dessous (frontière à « / »). Absent : tous. Un chemin qui ne retient aucun
  fichier arrête la construction, comme une exclusion sans effet. Aucun en phase 1.
- `calendarSourceId` : une fiche qui existe et qui est retenue par la construction ; sinon la
  construction échoue (pas de calendrier vide en silence).
- `includedFolders` : objet strict `{ missa, horas }`, chaque liste non vide, noms sans `/`.
- Chemin d'exclusion : `^(missa|horas)/` puis un chemin relatif (`isRepositoryRelativePath`), sans `.txt`
  final, sensible à la casse.
- `names` et `section` : chaînes d'au moins un caractère, **sans** `trim` (une section s'appelle « ` ` »).
- `reason` : texte non vide, en français.
- Doublons refusés : un chemin une fois dans tous les `files`, un nom une fois, un couple
  `(path, section)` une fois.

### 4.2 Listes exactes

`files`, premier groupe. Raison : « Ordinaire de la messe de 1970 (OrdoN) et variante de 1967 (Ordo67) :
hors des livres de 1962, droits non analysés. ADR 0006, option A. »

```json
["missa/Ordo/OrdoN", "missa/Ordo/Ordo67"]
```

`files`, deuxième groupe. Raison : « Ordinaires d'autres rites (ambrosien, mozarabe, dominicain, de
Sarum, d'après Tabulae/data.txt) : hors du rite romain de 1962, comme les dossiers d'autres rites que
l'import ne lit pas (SanctiM, SanctiOP, SanctiCist…). Rubriques en anglais dans OrdoA et OrdoOP. »

```json
["missa/Ordo/OrdoA", "missa/Ordo/OrdoM", "missa/Ordo/OrdoOP", "missa/Ordo/OrdoS"]
```

`files`, troisième groupe. Raison : « Fêtes de la version « Rubrics 1960 - 2020 USA » de Divinum Officium
(suffixe n, Kalendaria/NC.txt) : hors des livres de 1962, droits des textes postérieurs non analysés,
titres souvent en anglais. Aucun calendrier de 1960 ne s'en sert (recherche au commit épinglé). »

```json
[
  "missa/Sancti/01-03n", "missa/Sancti/01-06n", "missa/Sancti/03-23n", "missa/Sancti/04-28n",
  "missa/Sancti/05-13n", "missa/Sancti/05-16n", "missa/Sancti/05-18n", "missa/Sancti/05-21n",
  "missa/Sancti/05-22n", "missa/Sancti/06-03n", "missa/Sancti/06-22n", "missa/Sancti/06-30n",
  "missa/Sancti/07-06n", "missa/Sancti/07-09n", "missa/Sancti/07-24n", "missa/Sancti/08-02n",
  "missa/Sancti/08-07n", "missa/Sancti/08-09n", "missa/Sancti/08-13n", "missa/Sancti/08-14n",
  "missa/Sancti/09-09n", "missa/Sancti/09-20n", "missa/Sancti/09-23n", "missa/Sancti/09-26n",
  "missa/Sancti/10-19n", "missa/Sancti/10-25n", "missa/Sancti/11-03n", "missa/Sancti/11-24n",
  "missa/Sancti/12-09n", "missa/Sancti/12-12n",
  "horas/Sancti/01-06n", "horas/Sancti/03-23n", "horas/Sancti/04-28n", "horas/Sancti/05-13n",
  "horas/Sancti/05-16n", "horas/Sancti/05-18n", "horas/Sancti/05-21n", "horas/Sancti/05-22n",
  "horas/Sancti/06-03n", "horas/Sancti/06-22n", "horas/Sancti/06-30n", "horas/Sancti/07-06n",
  "horas/Sancti/07-09n", "horas/Sancti/07-24n", "horas/Sancti/07-26n", "horas/Sancti/08-02n",
  "horas/Sancti/08-07n", "horas/Sancti/08-09n", "horas/Sancti/08-13n", "horas/Sancti/09-09n",
  "horas/Sancti/09-20n", "horas/Sancti/09-23n", "horas/Sancti/09-26n", "horas/Sancti/10-19n",
  "horas/Sancti/10-25n", "horas/Sancti/11-03n", "horas/Sancti/11-13n", "horas/Sancti/11-24n",
  "horas/Sancti/12-09n", "horas/Sancti/12-12n"
]
```

Les deux derniers groupes vont **au-delà du minimum** décidé (« au moins OrdoN et Ordo67 ») : c'est un
choix documenté, pour la même raison que OrdoN. Le retirer : supprimer le groupe et reconstruire. Ne sont
**pas** exclus : `horas/Commune/C10n` (commun, pas une fête) et `horas/Sancti/Brasilia/12-12n` (propre
local, atteint par `Tabulae/Tempora/Brasilia.txt` pour la version 1960).

`sectionNames`. Raison : « Notes de travail de Divinum Officium, en anglais ou en latin : pas un texte
liturgique. ADR 0006, option A. »

```json
["Comment"]
```

`sections`, une entrée par section :

| `path` | `section` | Raison |
|---|---|---|
| `horas/Sancti/04-23` | `Lectio94` | Leçon en anglais dans le dossier Latin (« The martyr George… ») |
| `horas/Sancti/Bavaria/Monacensis/04-23` | `Lectio94` | La même leçon, héritée de `Sancti/04-23` (`@Sancti/04-23`) |
| `horas/Psalterium/Special/Matutinum Special` | ` ` (une espace) | Section `[ ]` : note de travail en anglais (« Invit monastic same as Trid… ») |

### 4.3 Application

- Les exclusions valent pour **toutes les bases et tous les corpus** (latin et français). La base privée
  garde ainsi le même latin que la base publique.
- `files` : `domain/file` strictement égal au chemin. `sectionNames` : nom de section strictement égal,
  casse comprise (`Comment` ne vise ni `comment`, ni `Aproniani-Commentariensis`, ni le fichier
  `Psalterium/Comment`). `sections` : chemin et section strictement égaux, toutes variantes comprises.
- Priorité pour le compte : `file`, puis `sectionName`, puis `section`. Une ligne est comptée une fois,
  sous la première règle qui la vise.
- Une exclusion retire une **ligne**, pas un contenu. Un fichier exclu reste lisible par les renvois
  (`@`) des autres fichiers. Au commit épinglé, aucun fichier lu ne renvoie à un fichier exclu (vérifié
  par recherche) ; si un texte retenu embarquait un passage exclu, le contrôle de langue le signalerait.
- **Chaque élément de règle doit compter au moins une ligne** : chaque chemin de `files`, chaque nom de
  `sectionNames`, chaque entrée de `sections`. « Compter » au sens du point précédent : un élément dont
  toutes les lignes sont déjà comptées par une règle prioritaire est sans effet. Le compte porte sur
  tous les corpus lus par **cette** construction (le latin seul pour la base publique). Sinon la
  construction échoue : « Exclusion sans effet : … (faute de frappe, règle redondante, ou commit de
  Divinum Officium changé ?) ». C'est ce qui garantit que le nouveau nombre s'explique exactement.
  Vérifié sur la base de phase 0 : les 66 chemins de `files` comptent chacun au moins une ligne (277 en
  tout), `Comment` en compte 41 hors de ces fichiers, et chaque entrée de `sections` une.
- `verifier-droits` refuse aussi toute ligne de la base publique visée par une règle (base construite
  avant un changement de la liste).
- Une règle `sections` vaut pour toutes les langues. `horas/Sancti/04-23 [Lectio94]` (anglais dans le
  dossier `Latin`) retire donc aussi de la base privée la vraie leçon **française** de cette clé.
  Perte acceptée (relecture du 4 décembre) : la base privée ne sert qu'au développement, et le français
  n'est pas publiable. Un champ `language` par règle se décidera en phase 7, avec les traductions.

### 4.4 Contrôle de langue

But : attraper un texte non latin étiqueté `la`. Ce n'est pas une preuve de latinité.

Méthode, `checkTextLanguage(text)` :

1. `normalized = text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()` ;
2. `words = normalized.match(/\p{L}+/gu) ?? []` ;
3. `englishMarkerCount` et `frenchMarkerCount` : nombre d'**occurrences** de `words` présentes dans
   chaque liste (un mot répété compte autant de fois qu'il apparaît) ;
4. une liste est **déclenchée** si `compte >= 10`, ou si `compte >= 2` et `compte / words.length >= 0.10` ;
5. `suspectedLanguage` : `'en'` ou `'fr'` selon la liste déclenchée ; les deux, la plus forte (`'en'` à
   égalité) ; aucune, `null`.

Constantes : `LANGUAGE_CHECK_MIN_MARKER_COUNT = 2`, `LANGUAGE_CHECK_MIN_MARKER_RATIO = 0.1`,
`LANGUAGE_CHECK_ABSOLUTE_MARKER_COUNT = 10`.

`ENGLISH_MARKER_WORDS` (64 mots) :

```
the and of to that with this which when from be by on are was were been they them their there not or
but shall will who after into upon its our your she should would said then than these those what where
here all priest priests bishop bishops pope virgin virgins martyrs companions abbot deacon king queen
hermit lady saint saints feast sunday
```

`FRENCH_MARKER_WORDS` (56 mots, sans accents puisque la normalisation les retire) :

```
le la les du un pour sur avec que qu pas vous nous ils elle elles sont cette ces aux au ou il lui leur
leurs son sa ses mais comme dont car ce sans tout tous toute toutes notre votre seigneur dieu eglise
esprit gloire pere fils ainsi soit celui ceux etre ete avoir fait
```

Écartés exprès, car ce sont aussi des formes latines : *a, an, as, at, do, for, has, have, his, i, in,
is, it, me, more, o, sit* (anglais) ; *a, de, des, dans, en, est, et, me, ne, non, nos, par, plus, qui,
se, si, te, tu, une, vos* (français). Mesurés puis retirés : `he` (lettre hébraïque *He* des Lamentations
et du psaume 118) et `une` (vocatif de *unus* : « Une et Trine », `horas/Sancti/01-30`).

Faux positifs connus, gardés dans les listes car une seule occurrence ne déclenche rien : `or` (« or. »,
abréviation d'*oratio*), `be` (« Be + nedico »), `its` (coquille pour *iis*), `sur` (le désert de Sur),
`la` et `le` (de La Salle, Le Gras), `que` et `pas` (mots coupés), `and` dans un titre latin
(`missa/Sancti/06-12o`).

Mesures du prototype (3 décembre 2026, mêmes listes et seuils) :

| Base | Résultat |
|---|---|
| Phase 0 publique, sans les 6 `Ordo*` ni `Comment` (36 934 textes) | 49 déclenchés, tous en anglais : 46 `[Officium]`/`[Rank]` de fichiers `n`, 2 `Lectio94`, 1 section `[ ]`. Aucun faux positif |
| Phase 0 publique, toutes les exclusions de 4.2 (36 661 textes) | **0** déclenché |
| Phase 0 privée, textes `fr` (19 891) | 15 032 déclenchés (75,6 %). Manqués : 4 871 textes de moins de 20 mots, 189 plus longs, dont des textes **latins** du dossier `Francais` (ex. `missa/Sancti/08-26pl`, `Lectio`) |

Mise en œuvre :

- La construction calcule le contrôle sur chaque texte `la` inséré et liste les textes déclenchés dans
  le rapport (`languageCheck.flaggedTexts`). Elle n'exclut rien d'elle-même.
- `verifier-droits` le refait sur la base publique. Un texte déclenché est un problème, sauf exception.
- Exceptions : `packages/content-builder/language-check-exceptions.json`,
  `{ "exceptions": [{ "domain", "file", "section", "variantCondition", "language", "reason" }] }`, objet
  strict. Vide en phase 1. Une exception qui ne vise aucun texte de la base publique est un problème.
- Un texte déclenché se traite ainsi : non latin, une entrée `sections` (ou `files`) ; latin, une
  exception avec sa raison. Jamais de correction du texte.
- Message : « content/build/public.sqlite : horas/Sancti/04-23 [Lectio94] (la) ressemble à de
  l'anglais (46 mots repères sur 142). Exclure la section dans divinum-officium.json, ou, si c'est du
  latin, l'ajouter à language-check-exceptions.json avec la raison. »

### 4.5 Chiffres attendus

Déduits de la base de phase 0 par simulation (même commit, mêmes règles) :

| Base | Avant | Exclus | Après |
|---|---|---|---|
| Publique, `la` | 36 982 | 321 : 277 par fichier (6 `Ordo*`, 271 `n`), 41 `Comment`, 3 sections | **36 661** |
| Publique, `la`, dépendant du jour | 205 | 5 (dans les `Ordo*` et les `Comment`) | **200** |
| Publique, section `__preamble` | 216 (`texte`) | 5 (`Ordo*`) | 211 |
| Calendrier | 336 lignes, 280 valeurs de `month_day` (279 jours et `01-00`) | 0 | 336 lignes, 280 valeurs |
| Privée, `la` | 36 982 | 321 | 36 661 |
| Privée, `fr` | 19 891 | 161 : 160 par fichier (`n`), 1 section | 19 730 |

Un autre chiffre arrête la phase : on cherche pourquoi avant de continuer.

## 5. Reconstruction en une commande

- `npm run contenu` : récupère la copie au commit épinglé si besoin (`ensureDivinumOfficiumCache`,
  dossiers publics), puis construit `content/build/public.sqlite`, écrit le rapport et l'affiche.
  `npm run contenu -- --prive` fait de même avec le français et `content/private/prive.sqlite` (jamais en
  CI).
- `npm run contenu` = `contenu:sources` puis `contenu:construire`, dans un seul processus, avec les mêmes
  fonctions (`ensureDivinumOfficiumCache`, `buildContentDatabase`) : aucune logique propre. Les deux
  commandes de construction écrivent le même rapport, au même endroit, et l'affichent.
- `npm run contenu:sources` et `npm run contenu:construire` restent séparés. `contenu:construire` ne
  télécharge jamais : copie absente ou incomplète, il s'arrête et dit quelle commande lancer.
- Ni l'une ni l'autre ne lance `verifier-droits` : un texte déclenché par le contrôle de langue figure
  au rapport, mais la construction réussit ; c'est `verifier-droits` qui échoue.
- Codes de sortie : 0 succès ; 1 échec (message en français).
- La CI garde ses deux étapes (`contenu:sources`, puis `contenu:construire`), pour sauver le cache entre
  les deux.

## 6. Outil de comparaison : `tools/reference/`

### 6.1 Rôle et place

- Comparer les textes de la base à ceux que produit le moteur Perl de Divinum Officium, version
  « Rubrics 1960 - 1960 », au même commit. Plus tard (phase 2), le calendrier et la messe jour par jour.
- **Workspace** `@vigilia/reference-comparison` dans `tools/reference/`. La racine ajoute `"tools/*"` aux
  `workspaces`, puis `npm install` (aucun paquet externe nouveau). `typecheck`, `lint` et `test` de la
  racine le couvrent.
- Dépendances : `@vigilia/content-builder` et `@vigilia/content-schema`, en `"0.0.0"`.
- Perl (`perl/dump-sections.pl`) interroge le moteur. TypeScript (`src/`) lit la base, compare et écrit
  les rapports. Le script Perl est le nôtre (MPL-2.0), repris de `.cache/brouillons/dump.pl`. Il charge
  `web/cgi-bin/DivinumOfficium/SetupString.pl` depuis la copie (MIT), sans le copier.
- Perl : `perl` du PATH ; sous Windows, à défaut, `usr/bin/perl.exe` du dossier de Git pour Windows
  (déduit de `git --exec-path`). Absent : message qui renvoie à `scripts/setup-windows.ps1`.
- Sortie de Perl : environ 14 Mo (mesure préalable). La lire **en flux** (`spawn`) ou avec un
  `maxBuffer` d'au moins 64 Mio : la valeur par défaut d'`execFileSync` (1 Mio) échoue.

### 6.2 Entrées

- La copie `.cache/divinum-officium`, au commit épinglé. L'extraction n'a besoin que de
  `web/cgi-bin/DivinumOfficium/`, déjà présent (vérifié). `cgi-bin/horas` et `cgi-bin/missa` servent
  dès la phase 1 à **vérifier** comment Divinum Officium lit les fichiers sans en-tête (psaumes :
  `web/cgi-bin/horas/specials/psalmi.pl` ; ordinaire de la messe) : tant que ce n'est pas lu, les
  chiffres du psautier et de l'ordinaire sont **supposés** comparables, et `docs/fidelite.md` le dit.
  Ils servent ensuite à la phase 2. Lu à l'application : Divinum Officium affiche ces fichiers depuis
  le fichier brut, par `do_read` (`horasscripts.pl`, `sub psalm` ; `missa/ordo.pl`, `sub getordinarium`),
  pas par `setupstring`. L'outil compare donc aussi chaque `__preamble` au fichier brut
  (`src/raw-preamble-check.ts`) : 211 sur 211 identiques aux espaces près. Le traitement des lignes
  conditionnelles à l'affichage reste à établir : phase 3 pour l'ordinaire de la messe, phase 5 pour les
  psaumes (corrigé le 23 décembre 2026 : la phase 2 ne lit aucun de ces fichiers).
- La base à comparer : `--base <chemin>`, par défaut `content/build/public.sqlite`. Schéma 0 (phase 0) ou
  1, détecté par `PRAGMA user_version` et la présence de `textes` ou `texts`.
- `includedFolders` et `exclusions` de `divinum-officium.json`.
- `tools/reference/classifications.json` (versionné, section 6.5).

### 6.3 Interface du script Perl

- Lancé avec pour dossier courant la racine de la copie : `perl <chemin>/dump-sections.pl missa:Commune
  missa:Sancti … horas:Appendix` (un argument par dossier de `includedFolders`).
- Réglages de `dump.pl` : `$version = 'Rubrics 1960 - 1960'`, `$main::langfb = 'English'`,
  `$datafolder = "web/www/$domaine"`, `$missa` à 1 pour la messe, caches vidés à chaque domaine,
  avertissements muets.
- Parcourt `web/www/<domaine>/Latin/<dossier>` récursivement, fichiers `.txt` triés (ordre des octets),
  appelle `setupstring('Latin', $fichier)`.
- Si ce résultat n'a **aucune** clé, rappelle `setupstring('Latin', $fichier, 'resolve@' => 0)` et ne
  garde que sa clé `__preamble`. `0` est `RESOLVE_NONE` de SetupString.pl, écrit en chiffre : la
  constante n'existe qu'après le `require`, trop tard pour un mot nu. Sans ce rappel, aucun psaume ni
  aucun ordinaire de la messe ne sort (`setupstring` supprime `__preamble`). Les renvois `@` du préambule
  ne sont alors pas résolus : un texte qui en garde un tombe en `unresolved-by-reference` (aucun des 216
  préambules au commit épinglé, d'après l'aperçu).
- Écrit en UTF-8 une ligne par section non vide : `domaine \t fichier sans .txt \t section \t texte`,
  espaces de fin retirés, sauts de ligne du texte remplacés par U+001F.
- Lecture côté TypeScript : couper aux **trois premières** tabulations seulement (`indexOf`), le texte
  peut en contenir. Pas de `split('\t', 4)`, qui tronque.
- Ne lit que la copie, n'écrit rien sur le disque.

### 6.4 Comparaison

Normalisation « aux espaces près », celle de `cmp.py` : remplacer `[ \t]+` par une espace, puis
`\s*\n\s*` par `\n`, puis `trim`. On compte aussi les textes identiques sans normalisation.

Statut de chaque clé `(domaine, fichier, section)`, côté Vigilia les lignes `la`, dans cet ordre (celui
de `cmp.py`, qui redonne la mesure du 1er décembre) :

1. Clé présente chez eux, texte de référence non résolu (contient `is missing!`, ou une ligne qui
   commence par `@`) : `unresolved-by-reference`, quel que soit notre côté.
2. Présente chez eux, absente chez nous : `excluded` si une règle de la section 4 la vise ; sinon
   `missing-from-vigilia`.
3. Présente chez nous, absente chez eux : `absent-from-reference`.
4. Plusieurs variantes chez nous, ou une variante `is_day_dependent` : `day-dependent`, non comparée.
5. Égaux après normalisation : `identical` (et `identical-exactly` si égaux sans normalisation).
6. Sinon : `different`.

« Comparables » = `identical` + `different`.

Périmètres, par préfixe, le premier qui convient :

| `scope` | Libellé | Préfixe |
|---|---|---|
| `mass-ordinary` | Ordinaire de la messe | `missa/Ordo/` |
| `office-ordinary` | Prières communes de l'office | `horas/Psalterium/Common/` |
| `psalter` | Psautier | `horas/Psalterium/` |
| `martyrology` | Martyrologe | `horas/Martyrologium/` |
| `propers-and-commons` | Propres et communs | `missa/` ou `horas/`, puis `Commune/`, `Sancti/` ou `Tempora/` |
| `appendix` | Appendice | `horas/Appendix/` |

L'ordinaire de l'office au sens strict (gabarits des heures, `web/www/horas/Ordinarium/`, 6 fichiers)
n'est ni dans la copie ni dans la base. Il viendra en phase 5, après accord pour le télécharger. En
phase 1, « ordinaire de l'office » désigne `Psalterium/Common/` (Pater, Ave, Credo, Confiteor…).

> Note du 24 décembre 2026 : les six gabarits sont dans la copie et dans la base. Voir « Gabarits des heures »,
> après « Application ».

### 6.5 Classement des écarts

`tools/reference/classifications.json`, objet strict :

```json
{
  "classifications": [
    {
      "domain": "horas",
      "file": "Sancti/…",
      "section": "…",
      "status": "different",
      "category": "divinum-officium-bug",
      "explanation": "Phrase courte en français, sans recopier le texte.",
      "vigiliaTextSha256": "…",
      "referenceTextSha256": "…"
    }
  ]
}
```

- `status` : `different` ou `missing-from-vigilia`.
- `category` : `vigilia-bug` (bug chez nous), `divinum-officium-bug` (bug chez eux),
  `documented-choice` (choix documenté), `owner-decision` (dépend d'une règle de rubrique ou d'un choix
  de contenu : citer la règle, le propriétaire tranche).
- Empreintes SHA-256 des textes **normalisés**, `null` pour un texte absent. Un classement dont une
  empreinte ne correspond plus, ou dont la clé n'a plus ce statut, est **périmé**.
- Ce fichier ne contient jamais de texte liturgique.
- Un `vigilia-bug` se corrige dans une PR à part (section 1.1). Aucune règle de rubrique n'est tranchée
  par l'outil ni par l'auteur du classement.

### 6.6 Sorties

- `.cache/reference/fidelity/summary.json` : date, commit de Divinum Officium, base lue, son empreinte,
  version de Perl, et pour chaque périmètre et au total le nombre de clés par statut, et d'écarts par
  catégorie (dont `unclassified`).
- `.cache/reference/fidelity/differences.json` : chaque écart avec les deux textes, la position du
  premier caractère différent et un extrait autour. Listes des clés `missing-from-vigilia`,
  `absent-from-reference` et `unresolved-by-reference`.
- `.cache/reference/fidelity/report.md` (ajouté à l'application) : le même contenu, à lire.
- Jamais versionnés : ils contiennent des textes. `.cache/` est ignoré par Git. Ne jamais toucher à
  `.cache/reference/public-phase-0.sqlite` ni à `prive-phase-0.sqlite`.
- La console n'affiche que des chiffres et des clés.
- `docs/fidelite.md` reçoit les chiffres par périmètre, la date, le commit et l'empreinte de la base.

### 6.7 Mesures à faire en phase 1

1. Sur `public-phase-0.sqlite`, périmètre `propers-and-commons`, **hors clés `__preamble`** (`cmp.py`
   les ignorait ; il y en a une, `missa/Tempora`) : refaire la mesure du 1er décembre (attendu :
   31 366 identiques sur 31 374 comparables, 144 dépendant du jour, 79 non résolues ; retrouvé par
   l'aperçu du 3 décembre). Un autre résultat s'explique dans `docs/fidelite.md` avant de continuer.
   Relister les 8 écarts.
2. Sur la nouvelle base : tous les périmètres. Classer chaque écart.

### 6.8 Mode `--check` et CI

- `npm run contenu:comparer -- --check` : n'écrit que `summary.json`, n'affiche que chiffres et clés.
  Code 1 s'il reste un écart `different` ou `missing-from-vigilia` non classé, ou un classement périmé ;
  code 2 si la comparaison n'a pas pu se faire (Perl absent, base absente).
- CI : une étape à la fin du job « Contenu », après `verifier-droits` :
  `npm run contenu:comparer -- --check`. Perl est fourni par l'image `ubuntu-latest` (**supposé**,
  à vérifier au premier passage). Aucun rapport n'est publié comme artefact.
- **Complété le 4 décembre** (Application, plus bas) : nombres attendus versionnés
  (`tools/reference/expected-counts.json`, code 1 s'ils changent) et sortie de Perl contrôlée (code 2).
- Les tests unitaires de l'outil tournent dans `npm test`, sans Perl, sans base, sans réseau.

## 7. Non-régression

`npm run contenu:non-regression` compare deux bases **texte par texte**. Par défaut :
`--reference .cache/reference/public-phase-0.sqlite --candidate content/build/public.sqlite`. En local
seulement : la base de phase 0 n'existe pas en CI. Base de référence absente : code 2.

- Lecture des deux schémas vers une forme commune. Schéma 0 : `domaine` → `domain`, `fichier` → `file`,
  `section` (`texte` → `__preamble`), `condition` → `variantCondition`, `ordre` → `position`,
  `langue` → `language`, `dynamique` → `isDayDependent`, `contenu` → `content`, `source_id` → `sourceId`
  (`do-francais` → `do-french`).
- Clé : `(domain, file, section, variantCondition, language)`. Les `id` ne sont pas comparés.
- Pour chaque clé de la référence absente du candidat : `excluded` avec sa règle
  (`matchExclusionRule`), sinon `missing`.
- Clé du candidat absente de la référence : `added`.
- Clé commune : `content` identique **octet pour octet**, et mêmes `position`, `isDayDependent`,
  `sourceId` ; sinon `changed`.
- Calendrier : chaque ligne `(month_day, position, file, title, rank)` identique.
- Sources : différences listées pour information (la note de `do-latin` change), sans échec.
- Sortie : `.cache/reference/non-regression/summary.json` (chiffres) et `details.json` (clés et textes
  des lignes `missing`, `added`, `changed`). Code 0 seulement si `missing`, `added` et `changed` sont
  vides et le calendrier identique.
- Résultat attendu pour la base publique : 36 661 identiques, 321 `excluded` (277 `file`, 41
  `sectionName`, 3 `section`), 211 clés renommées `texte` → `__preamble`, 0 `missing`, 0 `added`,
  0 `changed`, 336 lignes de calendrier identiques.
- Base privée (`--reference .cache/reference/prive-phase-0.sqlite --candidate
  content/private/prive.sqlite`), en local, pour information : 161 `excluded` en `fr`.

## 8. Plan de tests

Toujours sans réseau ni vraie base dans `npm test`. Dépôts et arborescences jetables dans le dossier
temporaire du système, comme `test/git-repository.ts`.

`@vigilia/liturgy-engine` : tests existants, renommés.

`@vigilia/content-schema` :

- fiches : nouveaux champs acceptés ; anciens noms (`nom`, `statut`…) refusés comme champs inconnus ;
  `digitalFile` obligatoire et non vide ; `review` complet ou absent ; `id` `assets` refusé ;
  `repositoryRightsStatus` facultatif, valeur contrôlée ;
- manifeste : nouveaux champs ; chemin en double ; statut inconnu ; empreinte mal formée.

`@vigilia/content-builder`, `test/` :

| Fichier | Ce qu'il vérifie |
|---|---|
| `content-database-schema.test.ts` | Le SQL s'exécute ; `user_version` = 1 ; refus : clé en double, domaine inconnu, contenu vide, source inconnue, relecteur sans date, date mal formée, langue mal formée, statut inconnu, auteurs non JSON, jour mal formé ; la vue rend la relecture du texte et celle de la fiche séparément (une fiche relue ne remplit pas `text_reviewer`) |
| `divinum-officium-corpus.test.ts` (nouveau, rien n'existait) | Mini-arborescence : héritage `@Parent`, renvoi `@Fichier:Section`, substitution `s/…/…/`, sélection de lignes, marque `⟦manquant`, variante gardée si la condition dépend du jour, section écartée si fausse pour 1960, fichier sans en-tête → `__preamble`, titre de `[Officium]` dans `[Rank]` |
| `content-exclusions.test.ts` | Priorité `file` > `sectionName` > `section` ; égalité exacte et sensible à la casse ; `Comment` ne vise ni `Aproniani-Commentariensis` ni `Psalterium/Comment` ; section « ` ` » |
| `divinum-officium.test.ts` (étendu) | Nouveaux champs validés ; chemins avec `.txt`, `\`, domaine inconnu, doublons refusés ; deux corpus de même langue admis, même `sourceId` refusé ; complétion d'une copie à qui manque un dossier public |
| `content-database-builder.test.ts` | Base construite depuis une mini-copie : lignes, positions, comptes par règle, exclusion sans effet → erreur, exclusion entièrement couverte par une règle prioritaire → erreur, source non publiable absente de la base publique et présente dans la privée, `calendarSourceId` non retenu → erreur, deux corpus de même langue limités par `includedPaths` → base construite, clé commune → erreur claire, chemin `includedPaths` sans fichier → erreur, `metadata` complète, deux constructions → mêmes `id` et même empreinte |
| `content-fingerprint.test.ts` | Ordre d'insertion indifférent ; un caractère changé change l'empreinte ; `metadata` ignorée |
| `language-check.test.ts` | Anglais et français déclenchés ; latin non déclenché : « Une et Trine », « Be + nedico », lettre *He*, « de la Salle », « ad Sur » ; seuils : 1 repère non, 2 sur 20 mots oui, 2 sur 21 non, 10 sur 1 000 oui |
| `rights-verification.test.ts` (renommé) | Nouveaux champs et messages ; base publique de schéma 0 → problème « reconstruire » ; empreinte stockée ≠ recalculée → problème ; fiche dans la base ≠ fiche du dépôt → problème ; texte déclenché → problème ; exception honorée ; exception sans texte → problème ; ligne visée par une exclusion → problème |

`@vigilia/content-builder`, `test-content/` (`npm run test:contenu`, exige la base) : 36 661 textes `la`,
200 dépendant du jour, 280 valeurs de `month_day` (279 jours et `01-00`) et 336 lignes de calendrier ; aucun texte `fr` ni non publiable ;
`schema_version` = 1 et commit égal à celui de `divinum-officium.json` ; aucune ligne visée par une
exclusion ; contrôle de langue : 0 texte déclenché ; empreinte recalculée = empreinte stockée ;
introït du 7 octobre ; aucun renvoi cassé dans les fêtes du calendrier.

`@vigilia/reference-comparison`, `test/` : normalisation (cas de `cmp.py`) ; lecture des lignes Perl
(tabulation dans le texte gardée, U+001F) ; statuts sur des entrées synthétiques, dont l'ordre
« non résolu avant absent » et une clé `__preamble` ; classements
périmés ; détection du schéma 0 ou 1 sur des bases en mémoire ; non-régression : `excluded` expliqué,
`added`, `changed` et `missing` détectés. Aucun appel à Perl.

À la main, fin de phase : `npm run contenu`, `npm run contenu:comparer`,
`npm run contenu:non-regression`, une construction privée en local, puis `typecheck`, `lint`,
`format:check`, `test`, `test:contenu`, `verifier-droits`.

## 9. Répartition en deux lots

Les deux lots travaillent sur la branche `feature/phase-1-contenu-latin`. Fichiers partagés : modifier
par remplacements ciblés, jamais en réécrivant tout le fichier.

| Lot | Contenu | Fichiers |
|---|---|---|
| 1. Renommage, schéma, construction, droits | Sections 1 à 5, tests de la section 8 hors `tools/` | `packages/**` ; `content/sources/**` ; `language-check-exceptions.json` ; dans `package.json` racine, les scripts `contenu`, `contenu:sources`, `contenu:construire`, `verifier-droits`, `test:contenu` ; dans `divinum-officium.json`, tout sauf les deux chemins `cgi-bin` ; `docs/modele-de-donnees.md`, `docs/architecture.md`, `docs/sources-et-droits.md`, ADR 0005 et 0006, `README.md`, `CHANGELOG.md`, `CLAUDE.md`, la ligne de la section 10 de la spécification |
| 2. Comparaison et non-régression | Sections 6 et 7, tests de `tools/` | `tools/reference/**` ; dans `package.json` racine, `"tools/*"` et les scripts `contenu:comparer`, `contenu:non-regression` ; les deux chemins `cgi-bin` de `divinum-officium.json` ; `.github/workflows/ci.yml` (étape de comparaison et identifiants de la section 1.9 ; seul lot à toucher ce fichier) ; `docs/fidelite.md` ; dans `CLAUDE.md`, les lignes des deux nouvelles commandes et les pièges de Perl |

`package-lock.json` n'appartient à aucun lot et ne se modifie jamais à la main : chaque lot lance
`npm install` à la racine après avoir changé un `package.json` (lot 1 : dépendance de `content-reader`,
section 1.5 ; lot 2 : `"tools/*"` et le nouveau workspace). Le dernier `npm install` fait foi ; `npm ci`
doit passer avant la fin de la phase.

Ordre :

- Le lot 2 écrit son code et ses tests en parallèle, contre les noms de cette note. Sa mesure sur
  `public-phase-0.sqlite` (6.7, point 1) ne dépend pas du lot 1.
- Le lot 2 ajoute les chemins `cgi-bin` et lance `npm run contenu:sources` **après** la complétion des
  dossiers publics du lot 1 (section 1.4). Jamais de suppression ni de modification de la copie à la main.
- Mesures sur la nouvelle base et non-régression : après le lot 1.

## 10. Documentation à mettre à jour

- `docs/modele-de-donnees.md` : schéma v1, métadonnées, empreinte, variantes, langues, migrations, tri,
  contrôle de langue, chiffres de la section 4.5 (mesurés, pas recopiés).
- `docs/architecture.md`, `docs/sources-et-droits.md`, `docs/fidelite.md`, les `README.md` des paquets
  et de `tools/reference/`.
- ADR 0005 (ESLint : acceptée) et 0006 (statut acceptée, options A et A, renvoi à cette note).
- `CLAUDE.md` : phase en cours, commandes, emplacements, dette de la phase 1 soldée, décisions ouvertes.
- `CHANGELOG.md`, `README.md`.
- Spécification, section 10, ligne 1 : « Lis entièrement ce document, puis
  `docs/reflexions-initiales.md` et le code des paquets décrits en section 2. » Rien d'autre dans ce
  document.

## Application (3 et 4 décembre 2026)

Les deux lots sont faits sur la branche `feature/phase-1-contenu-latin`. Les chiffres de la section 4.5
et la mesure 6.7 (point 1) sont retrouvés exactement. Le code fait foi ; écarts avec cette note :

| Section | Prévu | Fait |
|---|---|---|
| 1.2, 1.8, 7 | Non-régression dans `@vigilia/reference-comparison` | Le script y est (`tools/reference/src/check-non-regression.ts`). La logique est dans `packages/content-builder/src/content-database-comparison.ts` (`compareContentDatabases`, `readComparableDatabase`, `detectContentDatabaseSchema`), exportée et réutilisée |
| 1.2 | Liste des nouveaux fichiers | En plus, dans `packages/content-builder/` : `src/command-line.ts` (options, arrêt en erreur, affichage du rapport, partagés par les scripts), `src/errors.ts` (`describeError`, message d'une erreur, partagé par les scripts et exporté), `src/language-check-exceptions.ts`, `src/content-database-comparison.ts`, `test/content-fixtures.ts`, `test/content-database-comparison.test.ts` |
| 1.4 | Types de la construction | `ExclusionMatch.element` (comptes par élément de règle) et `ContentBuildOptions.repositoryRoot` (facultatif) en plus |
| 1.1 | Pas de correction du moteur pendant le renommage ; PR à part | Le renommage et le tri ont d'abord été vérifiés seuls : 0 texte changé face à la phase 0. Puis 7 écarts trouvés par l'outil (substitutions des renvois : les 7 lignes « corrigé » du tableau « Écarts et classement » de `docs/fidelite.md`) ont été corrigés sur la **même branche**, avec 9 tests et la liste des 66 textes changés (11 dans leur contenu, 55 par des espaces de fin de ligne). Les 3 écarts non corrigés du même tableau (`Bavaria/06-05 [Officium]` et `[Rank]`, `Brasilia/07-09-ReginaPacis [Rank]`) restent classés `vigilia-bug`, pour une PR à part |
| 2.1 | `CHECK (trim(content) <> '')` | `trim()` de SQLite n'ôte que les espaces : un contenu fait de sauts de ligne passerait. La construction l'écarte avant |
| 6.2 | Lire `cgi-bin/horas` et `cgi-bin/missa` | Lu : Divinum Officium affiche psaumes et ordinaire par `do_read`. Contrôle ajouté : `tools/reference/src/raw-preamble-check.ts` |
| 6.6 | `summary.json`, `differences.json` | `report.md` en plus. `summary.json` donne aussi l'empreinte SHA-256 du fichier et des diagnostics de Perl |
| 7 | Résultat attendu | Retrouvé avant la correction. Depuis, la référence par défaut (phase 0) donne le code 1, attendu : 66 `changed` après la correction des substitutions, puis 249 au 4 décembre (66 + 188 des renvois gardés, de la seconde relecture et de la relecture des corrections, 5 textes communs), 0 `missing`, 0 `added`. Pour un prochain changement, prendre pour référence une copie de la base d'avant ce changement |
| 7 | Contrôles | En plus : `presentButExcluded`, une clé du candidat visée par une règle de tri |
| 1.9, 6.8 | Vérifications obligatoires sur `main` | Indisponibles alors, dépôt privé (offre gratuite de GitHub). `main` protégée depuis le 23 décembre 2026, sans contrôle de CI obligatoire |
| 1.1, 2.5, 2.8 | Pas de correction du moteur pendant le renommage | Relecture du 4 décembre, même branche : **renvois gardés**. Un texte garde son renvoi non développé (`@Fichier:Section[:substitutions]`) et devient dépendant du jour si sa section a des lignes conditionnelles, si la cible a plusieurs variantes ou une variante conditionnelle, si la cible a des lignes conditionnelles, ou si le commun pascal (`C1`-`C3` → `C1p`-`C3p`) change la cible. Non-régression face à la base d'avant : 169 `changed` (85 déjà dépendant du jour, 84 fixes devenus dépendant du jour), 0 `missing`, 0 `added`. 284 dépendant du jour au lieu de 200 ; empreinte `sha256:67dae89f…`. « Aucun texte modifié » était faux pour un texte : `horas/Sancti/01-06 [Ant Matutinum]` perdait une antienne que Divinum Officium rend en 1960 (corrigé, ligne suivante). Tests dans `test/divinum-officium-corpus.test.ts` et `test-content/public-database.test.ts` |
| 1.1, 2.5 | Idem | Seconde relecture du 4 décembre, même branche. (1) Cible hors des dossiers lus (`SanctiM/`), dans une section gardée brute : développée comme en phase 0 si elle est fixe, tient en une ligne et n'est pas changée par `processConditionalLines` (`expandOutsideTarget`) ; sinon gardée. `01-06 [Ant Matutinum]` retrouve son texte d'avant ; 12 renvois restent gardés dans `Tempora/Nat07` à `Nat12 [Responsory2]`, que `(sed rubrica 1960)` ôte toujours (test pour `feria` 1 à 7). Les développer tous aurait changé la portée des conditions (Perl : 4 lignes pour `Nat07` ; rejeu sur le texte développé : 28). (2) Renvoi d'une section `Commemoratio…` de l'office vers `Commemoratio` ou `Octava` absente, le fichier ayant `nom 1` à `nom 3` : gardé sans marque, comme `getrefs` le résout à l'affichage (`orationes.pl`, l. 997-1002 ; `isResolvedByGetrefs`) ; 8 textes de Passau deviennent dépendant du jour. (3) Un renvoi écrit après une condition (`(feria 2) @:Feria2 Ant 2`, 16 lignes) reste non ancré, comme chez Divinum Officium (`SetupString.pl`, l. 353-358) ; `test:contenu` vérifie aussi ses cibles. Non-régression face à la base `67dae89f…` : 9 `changed` (01-06 et les 8 de Passau), 0 `missing`, 0 `added`, aucun texte français ; face à la base d'avant les renvois gardés : 176. 292 dépendant du jour, 11 textes latins avec la marque `⟦manquant` (19 avant), empreinte `sha256:597321c5…`. La section 8 (`test-content`, « 200 dépendant du jour ») est donc dépassée : 292, puis 304 (ligne suivante) |
| 1.1, 2.5 | Idem | Relecture des corrections, 4 décembre, même branche. Dans une section `[Commemoratio…]` de l'office, un renvoi `@Fichier:…Oratio…` (objet sans « commemoratio » ni « octava ») est construit à l'affichage par `getrefs` (`orationes.pl`, l. 1026-1135 : antienne `Ant $ind`, verset `Versum $ind`, `$Oremus`, oraison) ; développé à la lettre, il ne donnait que l'oraison, en texte fixe. Il est gardé tel quel, sans marque, si le fichier visé existe dans l'office (`isOratioBuiltByGetrefs`) : 12 textes latins deviennent dépendant du jour, égaux aux espaces près à la sortie de `setupstring` (vérifié avec Perl) ; 8 textes français, dont `Sancti/09-11bmv [Commemoratio 2]`, qui perd sa marque. Non-régression face à la base `597321c5…` : 12 `changed` (base privée : 12 latins et 8 français), 0 `missing`, 0 `added` ; face à la base d'avant les renvois gardés : 188. 304 dépendant du jour, 11 textes latins avec la marque, empreinte `sha256:1f7470f6…`. Statuts de la comparaison inchangés (ces clés étaient `unresolved-by-reference`) |
| 1.1, 1.3, 2.5, 6.8 | Idem | Seconde relecture des corrections, 4 décembre, même branche. (1) Cible hors de la base : `isSingleFixedLine` refuse aussi une ligne vide pour Perl (rien, des espaces, ou « _ » seul : `$blankline_regex`). Développée, elle arrêtait un bloc « versus » ou « omittitur » que le renvoi n'arrête pas (corpus synthétique : Perl rend `Gamma`, le rejeu du texte stocké `Alpha`, `Gamma`). `BLANK_LINE_PATTERN` est donc exporté par `@vigilia/liturgy-engine` (section 1.3 : « interne »). (2) `isReadByGetrefs` n'exige plus un renvoi écrit avec son fichier : `setupstring_parse_file` ancre `@:X` au fichier lu avant `getrefs` (`SetupString.pl`, l. 352-357). `@:Oratio` était développé en simple oraison et `@:Octava` marqué `⟦manquant` ; les deux sont gardés, ancrés, comme la sortie de `setupstring`. `test:contenu` accepte de même `@:X`. Ces deux défauts étaient latents : aucun texte changé (empreintes `sha256:1f7470f6…` et, base privée, `5c9f18ed…`, inchangées). (3) `expected-counts.json` fige aussi, par périmètre, le nombre de textes de Vigilia par statut de leur clé (`vigiliaTextCounts`) : un texte retiré d'une clé `reported-missing-by-reference` ou `unresolved-by-reference` ne change aucun statut et passait `--check` (copie de la base sans 3 textes, 2 de Passau et `Tempora/Epi1-0 [Commemoratio]` : code 0 avant, d'après la relecture ; code 1 maintenant, vérifié). Statuts et autres nombres inchangés. Tests : 3 de plus dans `content-builder`, 1 dans `tools/reference` |
| 2.8 | Choix de la variante, puis `processConditionalLines` | Jamais sur `__preamble` (lu par `do_read` chez Divinum Officium : le rejeu ôte des lignes aux 52 préambules marqués). Conditions avant renvois. Les 26 clés masquées par une section propre conditionnelle attendent une variante de repli (`docs/fidelite.md`) |
| 4.4 | Contrôle de langue des textes | Étendu aux titres de `calendar_entries` (rapport de construction, `verifier-droits`, `test:contenu`). Exceptions dans `calendarTitles` de `language-check-exceptions.json` ; une seule, `05-26` position 1, sans correction du titre |
| 6.4 | Statut `unresolved-by-reference` | Séparé en deux : `reported-missing-by-reference` (« is missing! », 35 clés, que notre repli messe ↔ office remplit pour 26) et `unresolved-by-reference` (ligne « @ », 44 clés) |
| 6.4, 6.6 | Statuts seulement | Deux sous-comptes, sans changer aucun statut (4 décembre) : « identiques sous condition » (`conditionalIdenticalCount` : clé `identical` dont la seule variante a une condition, vraie dans le contexte sans jour ; 25) et textes non comparés qui portent la marque `⟦manquant` (`uncomparedMissingMarkerTextCount` et liste dans `summary.json` ; 11). La règle 4 reste telle quelle : `variant_condition` ne rend pas une clé « dépendant du jour » pour l'outil. Colonne « dont sous condition » dans `report.md` |
| 6.8 | Code 1 si écart non classé ou classement périmé ; code 2 si Perl ou la base manquent | En plus (4 décembre) : `tools/reference/expected-counts.json`, versionné, sans texte (par périmètre : nombre de clés par statut, nombre d'identiques sous condition, et liste des textes marqués non comparés, clé → statut ; schéma zod strict, `src/expected-counts.ts`). `--check` rend 1 si un nombre change, ou si un texte marqué entre, sort ou change de statut (une marque déplacée d'un texte à un autre passait avec le seul nombre : relecture des corrections). `--update-expected-counts` le réécrit, base publique seulement (code 2 avec une autre `--base`). Code 2 aussi si Perl ne rend aucune section, si le nombre de sections annoncé n'est pas celui lu, ou si un diagnostic (`warningCount`, `unitSeparatorCount`, `engineErrorLength`) manque ou ne vaut pas 0. Vérifié : une sortie de Perl vide ou partielle, qui rendait 0, rend maintenant 1 ou 2. Les autres messages de Perl sur la sortie d'erreur sont affichés sans faire échouer. Nombres mesurés sous Windows ; les mêmes sous `ubuntu-latest` : **supposé** |
| 2.2, 2.3, 4.3 | `verifier-droits` : schéma, empreinte, fiches, exclusions de la base publique | En plus (4 décembre) : objets de `sqlite_master` (type, nom, table, SQL aux espaces près) égaux à ceux d'une base vide créée par `CONTENT_DATABASE_SCHEMA_SQL`, et `metadata` exactement `CONTENT_METADATA_NAMES`, avec `schema_version` = `user_version`, `database_kind` = `public`, `languages` et `text_count` égaux à ceux de `texts`, `divinum_officium_commit` égal à `divinum-officium.json`. L'empreinte ne couvrait que trois tables : une table ajoutée (même pleine de français) ou une vue remplacée passait. Puis (relecture des corrections) : `PRAGMA freelist_count` = 0 et taille du fichier = `page_count` × `page_size` ; une table française supprimée sans `VACUUM`, ou des octets ajoutés en fin de fichier, passaient. `built_at`, `vigilia_commit`, `divinum_officium_repository` : non contrôlés |
| 1.4 | Messages de `divinum-officium.ts` | Git introuvable dans le PATH : nouvel état `gitNotFound`, message « Git introuvable… Ne supprime pas ce dossier », au lieu de conseiller la suppression de la copie. Même message au téléchargement |
| 2.1, 2.8 | `calendar_entries` : fêtes fixes, `month_day` au format `MM-JJ` | Une ligne `01-00` (`Sancti/01-00`, « Sanctissimi Nominis Iesu », `Kalendaria/1939.txt`, ligne 3) : convention de Divinum Officium pour une fête sans date fixe, gardée telle quelle et documentée (`docs/modele-de-donnees.md`, `docs/calendrier.md`, commentaire de `FixedCalendarEntry.monthDay`). Le jour où la placer : question de rubriques, phase 2 |
| Spec, section 2 | « Réécriture validée. Seule la ligne 1 de la section 10 est à mettre à jour » ; section 10 : « Rien d'autre dans ce document » | Écart, sur décision déléguée : la section 2 de `PROMPT_CLAUDE_CODE.md` est aussi modifiée. L'en-tête de colonne « Emplacement actuel » devient « Emplacement en fin de phase 0 », et un paragraphe renvoie à la section 1.2 de cette note pour les nouveaux noms. Raison : après le renommage, « Emplacement actuel » devenait faux. Aucune autre ligne du document n'est touchée |
| Spec 0 ter | Fonctions de moins de 40 lignes | Après découpage (relecture du 4 décembre), plus aucune fonction de `packages/*/src` ni de `tools/reference/src` ne dépasse 40 lignes (audit par l'API du compilateur TypeScript). `buildContentDatabase` (199 lignes) est découpée en `selectBuildInputs`, `insertSources`, `insertTexts`, `insertCalendarEntries`, `writeMetadata`… ; empreinte inchangée (`0820722c…`) avant les renvois gardés |

Pas testé à cette date : une exécution de la CI de la phase 1 (Perl sur `ubuntu-latest`, et les
nombres de `expected-counts.json` sous Linux), `npm ci`, un téléchargement réel depuis GitHub.

## Gabarits des heures (note du 24 décembre 2026)

Le propriétaire a accepté le téléchargement de `web/www/horas/Ordinarium/` : `Completorium`, `Laudes`,
`Matutinum`, `Minor`, `Prima`, `Vespera` (six fichiers, 8 874 octets, commit épinglé). L'accord ne couvre que
ces six fichiers. Décisions techniques, déléguées :

- **Configuration, pas de nom dans le code.** Nouveau champ facultatif d'un corpus,
  `languageIndependentFolders` (« domaine/dossier », par exemple `horas/Ordinarium`). Il désigne un dossier de
  `web/www/<domaine>`, hors des dossiers de langue. zod refuse un dossier déclaré deux fois, même par deux corpus,
  ou déjà lu par `includedFolders`. Seul le corpus latin le porte : une base privée n'a pas ces textes en double.
- **Forme en base**, sans changer le schéma : `(horas, Ordinarium/<Heure>, __preamble, '', la)`, position 0,
  texte brut, `is_day_dependent = 1`. Raison : Divinum Officium garde les conditions jusqu'à l'affichage
  (`horas.pl`, l. 587-610) ; les trancher à la construction cacherait la règle au moteur.
- **Conditions.** La règle de la section 2.8, « jamais `processConditionalLines` sur un `__preamble` », a cette
  seule exception : Divinum Officium passe les gabarits à `process_conditional_lines`.
- **Comparaison** : périmètre à part, `hour-templates`, texte brut face à `do_read`. Dans « Prières communes de
  l'office », le nombre aurait mêlé deux façons de lire.
- Non-régression face à la base d'avant (`836bc43e…`) : 6 `added`, 0 `missing`, 0 `changed`, 36 661 identiques.
  Nouvelle empreinte : `d29ade9c…`. Mesures : `docs/fidelite.md`.
- Effet sur les caches : `divinum-officium.json` change, donc la CI retélécharge la copie une fois.

## Conséquences

- Les noms du code et des données sont en anglais ; la dette de la phase 0 est soldée.
- Chaque texte porte sa provenance complète par la vue `text_provenance`.
- La base publique perd 321 textes, tous expliqués par une règle nommée.
- Une base dit d'où elle vient (commits, date) et ce qu'elle contient (empreinte).
- La fidélité au moteur Perl se mesure en une commande, et la CI la surveille.
- Coût : un workspace de plus, Perl requis pour la comparaison.
- La clé du cache de la CI est l'empreinte de tout `divinum-officium.json` : changer une exclusion
  relance un téléchargement complet des dossiers publics. Sans danger, seulement plus lent.
- Limites connues de la version 1, à lever par ADR dans leur phase : tables de transfert (phase 2),
  psautier de Pie XII (phase 5), format des relectures (phase 7). Section 2.8.

## Points laissés au propriétaire (non bloquants pour la phase 1)

- Propres locaux (`Sancti/Bavaria`, `Sancti/Urbis`, `Sancti/Brasilia`, `aliquibus locis`…) : gardés,
  comme en phase 0. Question « propres diocésains » de la spécification.
- Autres contenus postérieurs à 1962 hors des fichiers `n` : la comparaison jour par jour de la phase 2
  dira quels fichiers le moteur de 1960 atteint vraiment.
- Le dossier `Francais` contient des textes latins (ex. `missa/Sancti/08-26pl`) : à traiter en phase 7.
- Fichiers techniques gardés dans la base (`Psalterium/tts`, `Psalterium/Revtrans`,
  `Psalterium/Common/Translate`, `Psalterium/Comment`) : leur usage sera vu en phases 3 et 5.
- Gabarits des heures `web/www/horas/Ordinarium/` : téléchargement à demander en phase 5. (Accordé et fait le
  24 décembre 2026.)
- Questions de rubriques relevées par la comparaison, non tranchées : « non rubrica 1960 », que notre
  moteur garde comme dépendant du jour et que Divinum Officium lit toujours fausse (10 clés) ; le sens
  voulu de la condition « (196) », sans sujet, de `horas/Sancti/Brasilia/07-09-ReginaPacis [Rank]`.
  Voir `docs/fidelite.md`.
- Relevées par la seconde relecture du 4 décembre, non tranchées : les commémoraisons de
  `Tempora/Bavaria/Passaviensis` (`Nat1-0`, `Nat29` à `Nat31`) s'appliquent-elles en 1960 ? À quel jour
  placer la fête `01-00` (« Sanctissimi Nominis Iesu ») en 1960 (`docs/calendrier.md`) ?
