# Modèle de données

Ce document décrit deux schémas : la **base de contenu** (version 2, le latin du missel et du bréviaire), et la
**bibliothèque** (version 1, les Bibles et les textes du chapelet, 26 décembre 2026 : section « La bibliothèque »).

Base de contenu : dernier changement le 24 décembre 2026 (lot L0 : six gabarits des heures,
empreinte `sha256:d29ade9c…` ; schéma inchangé). Schéma **version 2**. La version 1 est décidée par
[l'ADR 0007](decisions/0007-schema-definitif-du-contenu.md) (section 2). La version 2 ajoute la table
`temporal_substitutions` ([ADR 0008](decisions/0008-moteur-du-calendrier-et-de-la-messe.md),
section 4.4).

Source de vérité : `CONTENT_DATABASE_SCHEMA_SQL` dans
`packages/content-schema/src/database-schema.ts`. Ce document le décrit ; en cas d'écart, le code fait foi.

## Les deux bases de contenu

| Base | Chemin | Commande | Contenu | Git |
|---|---|---|---|---|
| Publique | `content/build/public.sqlite` | `npm run contenu` (ou `contenu:construire`) | Latin des sources publiables | Ignorée |
| Privée | `content/private/prive.sqlite` | `npm run contenu -- --prive` (ou `contenu:construire -- --prive`) | Latin et français, toutes sources | Ignorée, **jamais diffusée** |

- Même schéma pour les deux. Reconstruites de zéro à chaque commande.
- Chaque construction écrit aussi un rapport à côté de la base : `public-report.json` ou
  `prive-report.json` (chiffres par corpus, exclusions, renvois introuvables, contrôle de langue).
- Aucune base n'est versionnée : `.gitignore`, `verifier-droits` et la CI le contrôlent.
- Les Bibles n'y sont pas : elles ont leur propre base, « La bibliothèque », plus bas.

## Schéma SQL, version 2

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

CREATE TABLE temporal_substitutions (
  from_file TEXT PRIMARY KEY NOT NULL CHECK (from_file GLOB 'Tempora/?*'),
  to_file TEXT NOT NULL CHECK (to_file GLOB 'Tempora/?*' AND to_file <> from_file),
  source_id TEXT NOT NULL REFERENCES sources(id)
) STRICT;

CREATE VIEW text_provenance AS
SELECT t.id AS text_id, t.domain, t.file, t.section, t.variant_condition, t.language,
       s.id AS source_id, s.name AS source_name, s.authors, s.edition, s.url, s.license,
       s.rights_status, s.proof, s.digital_file,
       t.reviewer AS text_reviewer, t.reviewed_on AS text_reviewed_on,
       s.reviewer AS source_reviewer, s.reviewed_on AS source_reviewed_on
FROM texts AS t JOIN sources AS s ON s.id = t.source_id;

PRAGMA user_version = 2;
```

Les listes des `CHECK` viennent du code : `RIGHTS_STATUSES` et `TEXT_DOMAINS`. `PRAGMA user_version`
vaut `CONTENT_DATABASE_SCHEMA_VERSION`.

Limite connue : `trim()` de SQLite n'ôte que les espaces. Un contenu fait seulement de sauts de ligne
passerait le `CHECK`. La construction écarte déjà ces sections (`trim` de JavaScript).

### `metadata`

Une ligne par nom (`CONTENT_METADATA_NAMES`), valeurs en texte :

| `name` | `value` |
|---|---|
| `schema_version` | `2`, égal à `PRAGMA user_version` |
| `database_kind` | `public` ou `private` |
| `built_at` | Date de construction, UTC, à la seconde (`2026-12-03T22:34:01Z`) |
| `vigilia_commit` | `git rev-parse HEAD` du dépôt, suivi de `+modified` si un fichier suivi est modifié ; `unknown` si Git échoue |
| `divinum_officium_repository` | `repositoryUrl` de `divinum-officium.json` |
| `divinum_officium_commit` | `commit` de `divinum-officium.json` |
| `languages` | Tableau JSON trié des langues de `texts` (`["la"]`) |
| `text_count` | Nombre de lignes de `texts` |
| `content_fingerprint` | Empreinte du contenu (plus bas) |

### `sources`

Une ligne par fiche de `content/sources/` retenue pour cette base : copie de la fiche. Seules les sources de ses propres textes et de
son calendrier y entrent (`divinum-officium.json`) ; celles de la bibliothèque ont leur place dans son document `sources`.

| Colonne | Contenu |
|---|---|
| `id` | Identifiant de la fiche (`do-latin`) |
| `name`, `edition`, `url`, `license`, `proof`, `note` | Champs de même nom de la fiche |
| `authors` | Tableau JSON |
| `rights_status` | Statut de droits. Base publique : `libre` ou `licence_ouverte` seulement |
| `digital_file` | Champ `digitalFile` : le fichier numérique utilisé et ses conditions |
| `reviewer`, `reviewed_on` | Relecture de la **fiche** (champ `review`), `NULL` sinon |

### `texts`

Une ligne par section de fichier de Divinum Officium, après résolution, et par langue.

| Colonne | Contenu |
|---|---|
| `id` | Numéro interne, valable pour **une** construction. Jamais stocké hors de la base |
| `domain` | `missa` (messe) ou `horas` (office) |
| `file` | Chemin relatif au dossier de langue, sans `.txt`, avec « / » (`Sancti/10-07`). Gabarit d'une heure : relatif au dossier du domaine (`Ordinarium/Laudes`) |
| `section` | Nom de section (`Introitus`) ; `__preamble` pour un fichier sans en-tête (psaumes, ordinaire de la messe, gabarits des heures) |
| `variant_condition` | Condition de l'en-tête de section, gardée parce qu'elle dépend du jour ; `''` sinon |
| `language` | Code de langue du **corpus** (`la`, `fr`), pas du texte (voir « Tri du contenu ») |
| `position` | Rang de la section dans le fichier, compté avant le retrait des sections vides et des exclusions |
| `is_day_dependent` | `1` si le contenu garde des conditions ou des renvois à résoudre selon le contexte : le jour, ou le domaine qui lit le texte (renvoi de domaine, depuis le lot P04 de la phase 2). Voir « Variantes et textes dépendant du jour » |
| `content` | Texte résolu : héritages et renvois remplacés. Dans un texte dépendant du jour, lignes conditionnelles brutes et renvois gardés (`@Fichier:Section[:substitutions]`, ou tels quels après une condition) |
| `source_id` | Fiche de la source (`sources.id`) |
| `reviewer`, `reviewed_on` | Relecture humaine de **ce** texte. `NULL` partout en phase 1 (phase 7) |

Dossiers lus (`includedFolders` de `packages/content-builder/divinum-officium.json`) :

| Domaine | Dossiers |
|---|---|
| `missa` | `Commune`, `Sancti`, `Tempora`, `Ordo` |
| `horas` | `Commune`, `Sancti`, `Tempora`, `Psalterium`, `Martyrologium`, `Appendix` |

**Gabarits des heures** (`languageIndependentFolders` du corpus latin, depuis le 24 décembre 2026) : six
textes, `horas/Ordinarium/` `Completorium`, `Laudes`, `Matutinum`, `Minor` (tierce, sexte, none), `Prima` et
`Vespera`. Ils donnent l'ordre des parties d'une heure : titres « # », appels « $ » et « & », conditions.
Leur dossier est `web/www/horas/Ordinarium`, hors des dossiers de langue : Divinum Officium les lit une
fois, pour toutes les langues. Ils entrent donc avec le corpus latin seul, jamais une seconde fois avec le
français.

- Une ligne par fichier : `section = '__preamble'`, `language = 'la'`, `position = 0`.
- Texte **brut** : rien n'est tranché, même pour 1960. Seule la fin de ligne du fichier est ôtée. Remettre un
  saut de ligne redonne le fichier, octet pour octet (`test:contenu`, empreintes SHA-256).
- `is_day_dependent = 1` : des lignes conditionnelles restent. En 1960, le jour ne change pourtant aucune
  ligne non vide ([fidelite.md](fidelite.md), « Gabarits des heures »).
- Un en-tête de section dans un tel fichier arrête la construction : il serait lu autrement.

**Clé stable** : `(domain, file, section, variant_condition, language)`, contrainte `UNIQUE`. Les
données de l'utilisateur (notes, signets) s'y réfèrent, jamais à `id`. Deux corpus qui produiraient la
même clé arrêtent la construction : aucune ligne n'est écartée en silence.

**Renvoi introuvable** : le texte garde la marque `⟦manquant Fichier:Section⟧`
(`MISSING_REFERENCE_MARKER_PREFIX`), sans rien inventer. Aucun de ces textes ne fait partie d'une fête
du calendrier (test `test:contenu`). Mesure du 4 décembre 2026 :

- 11 textes latins la contiennent : 9 que Divinum Officium dit aussi introuvables (« … is missing! »)
  et `horas/Commune/C12`, `C12Q [Special Completorium]`, dépendant du jour. Liste : rapport de
  construction et [fidelite.md](fidelite.md).
- Historique : 20 en phase 0 ; 19 après les renvois gardés (`horas/Commune/C12N [Special Completorium]`
  garde son renvoi, la marque reste dans la cible) ; 11 depuis la règle `Octava` de `getrefs` (plus
  bas), qui rend leur renvoi à 8 textes de `Tempora/Bavaria/Passaviensis`.
- Base privée : 28 textes français (29 avant la règle `…:Oratio` de `getrefs`, qui rend son renvoi à
  `horas/Sancti/09-11bmv [Commemoratio 2]`). Un cas connu, non traité : `horas/Sancti/01-06 [Ant
  Matutinum]` (pas de fichier `Francais/SanctiM/01-06` au commit épinglé).

**Repli entre domaines** : une cible absente du domaine du texte est cherchée dans l'autre (messe ↔
office, `findInclusionTarget`). Divinum Officium ne le fait pas dans `setupstring` : il écrit
« … is missing! ». 26 textes latins sont remplis ainsi (voir [fidelite.md](fidelite.md)).

### `calendar_entries`

Les fêtes fixes du calendrier de 1960, par clé `MM-JJ` de `Tabulae/Kalendaria`. Pas de temps
liturgique, pas de transfert.

| Colonne | Contenu |
|---|---|
| `month_day` | Jour au format `MM-JJ`, sauf `01-00` (plus bas) |
| `position` | 0 pour la fête principale, puis les suivantes |
| `file` | Propre à lire (`Sancti/10-07`) |
| `title` | Titre, tel que dans la table |
| `rank` | Valeur brute de Divinum Officium, pas la classe de 1960 |
| `source_id` | Fiche du calendrier (`calendarSourceId`, `do-latin`) |

Construction : `Tabulae/Kalendaria/1570.txt`, puis 1888, 1906, 1939, 1954, 1955 et 1960
(`KALENDARIUM_EDITIONS`). Chaque fichier ne note que ses changements ; `XXXXX` retire une fête.

Valeurs de `rank` : `1` à `6`, `1.5`, `''` (2 lignes) et ` Mart"` (1 ligne, `11-11` position 1 :
`Kalendaria/1570.txt` met un `=` entre guillemets, que la lecture coupe). Défaut gardé tel quel.

**`01-00` n'est pas une date.** Une ligne a `month_day = '01-00'`, position 0 : `Sancti/01-00`,
« Sanctissimi Nominis Iesu », rank `5`. Elle vient de `Kalendaria/1939.txt`, ligne 3
(`01-00=01-00=Sanctissimi Nominis Iesu=5=`), et 1954, 1955 et 1960 ne la retirent pas. C'est la
convention de Divinum Officium pour une fête sans date fixe ; le `CHECK` de `month_day` l'admet. La
valeur est gardée telle quelle : un lecteur qui demande un vrai jour (`listFixedCalendarEntries('01-02')`)
ne la trouve pas. Le moteur place cette fête (règle T1, lot P09) selon l'entrée `holyNamePlacement` du
[registre](decisions-rubriques.md) : lecture CR n. 17a, même issue que Divinum Officium, provisoire, à
valider par le propriétaire. Ce qu'en font les tables de Divinum Officium :
[calendrier.md](calendrier.md).
Les 280 valeurs distinctes de `month_day` sont donc 279 jours et `01-00`.

Les titres passent par le contrôle de langue (rapport de construction et `verifier-droits`). Un seul est
déclenché : `05-26` position 1 (`Sancti/05-26o`), en anglais dans `Tabulae/Kalendaria`. Il est gardé
sans correction et noté, avec sa raison, dans `calendarTitles` de
`packages/content-builder/language-check-exceptions.json`. Son sort : il reste dans la base tel quel, et
rien ne le montre. Le moteur et la ligne de commande ne se servent pas de la colonne `title` : ils
prennent les titres dans `[Rank]` et `[Officium]` du fichier, en latin pour `Sancti/05-26o`
(**vérifié**, 23 décembre 2026). Le calendrier de l'app fait de même (`apps/mobile/src/liturgy/day-view.ts`).
Montrer cette colonne, ou écarter ce titre, se demande d'abord au propriétaire.

### `temporal_substitutions`

Depuis la version 2 (lot P06). Les remplacements de fichiers du temporal valables en 1960 :
`Tabulae/Tempora/Generale.txt`, lignes gardées par `load_tempora` de Divinum Officium
(`Directorium.pm`, l. 99-126) pour « Rubrics 1960 - 1960 ». Un jour dont le fichier du temporal
est `from_file` lit `to_file` à sa place, à la messe comme à l'office (`horascommon.pl`, l. 141-157).

| Colonne | Contenu |
|---|---|
| `from_file` | Fichier du temporal remplacé (`Tempora/Quad6-0`) |
| `to_file` | Fichier lu à sa place (`Tempora/Quad6-0r`) |
| `source_id` | Fiche du calendrier (`calendarSourceId`, `do-latin`) ; la fiche cite le fichier |

Construction (`packages/content-builder/src/temporal-substitutions.ts`) :

- marque d'ordre des octets ôtée, lignes coupées sur `\r?\n` (`do_read`) ;
- une ligne est gardée si sa version est fausse pour Perl (`!$ver` : absente, vide ou « 0 »), ou si
  elle contient « 1960 » (motif sans `\b` : « 1960 Newcal » compte) ;
- une clé répétée garde sa dernière valeur ;
- une clé ni `Tempora/…` ni `MM-JJ` n'est jamais lue par Divinum Officium. Elle est écartée et notée
  au rapport (`temporalSubstitutions.excluded`) : `C05-18=Votive/Coronatio`, ligne 1 ;
- la construction s'arrête sur une clé `MM-JJ`, une valeur à plusieurs fichiers (« ~ »), une valeur
  hors du temporal, ou un `to_file` sans texte de la fiche dans l'un des deux domaines. Aucun de ces
  cas n'existe au commit épinglé.

25 lignes au commit épinglé, égales aux lignes 1960 que lit l'outil de l'oracle (contrôle croisé de
`liturgie:comparer`). Les deux lectures suivent le même algorithme, écrit deux fois : ce contrôle ne
dit pas qu'elles sont fidèles à Divinum Officium. `npm run test:oracle` les confronte à
`get_from_directorium` de Divinum Officium (`tools/reference/test-oracle/temporal-substitutions.test.ts`).

### `text_provenance`

Vue qui donne, pour chaque texte, ce que la spécification exige : source, auteurs, édition, lien,
licence, statut, preuve, fichier numérique, relecteur et date. La relecture du texte (`text_reviewer`)
et celle de la fiche (`source_reviewer`) restent **séparées** : une fiche relue ne fait pas d'un texte
un texte relu.

## Construction

`packages/content-builder/src/content-database-builder.ts`, fonction `buildContentDatabase` :

1. Supprime la base cible, `PRAGMA foreign_keys = ON`, exécute le schéma.
2. Écrit tout dans une transaction : sources, textes, calendrier, remplacements du temporal (après les
   textes : chaque `to_file` doit en avoir), puis `metadata`, après l'empreinte.
3. `COMMIT`, puis `VACUUM`. En cas d'erreur, la base à moitié écrite est supprimée.

Ordre d'insertion, donc des `id` : corpus de `corpora`, domaines `missa` puis `horas`, dossiers de
`includedFolders` puis de `languageIndependentFolders`, fichiers triés par chemin avec « / », sections dans
l'ordre du fichier. Les gabarits des heures ferment donc le corpus latin. Les `id`
sont donc les mêmes sous Windows et sous Linux (**supposé** pour Linux : la CI construit la base, mais
ne compare pas les `id`).

## Empreinte du contenu

- `sha256:` suivi de 64 caractères hexadécimaux (`computeContentFingerprint`).
- Entrée : `sources`, `texts` (sans `id`), `calendar_entries` et `temporal_substitutions` (depuis la
  version 2, triée par `from_file`), chacune triée par sa clé, une ligne JSON par enregistrement.
  Détail : ADR 0007, section 2.3. Une base au schéma 1 n'a pas d'empreinte dans ce format.
- `metadata` n'y entre pas : deux constructions des mêmes entrées ont la même empreinte, quelle que
  soit la date.
- `verifier-droits` recalcule l'empreinte de la base publique et refuse un contenu modifié après coup.
  L'empreinte ne couvre pas le reste de la base : il compare donc aussi les objets de `sqlite_master`
  (tables, index, vues, déclencheurs, avec leur SQL) à ceux de `CONTENT_DATABASE_SCHEMA_SQL`, et
  contrôle `metadata` : exactement les noms de `CONTENT_METADATA_NAMES`, `schema_version` égal à
  `user_version`, `database_kind` = `public`, `languages` et `text_count` égaux à ceux de `texts`,
  `divinum_officium_commit` égal au commit de `divinum-officium.json`. `built_at`, `vigilia_commit` et
  `divinum_officium_repository` ne sont pas contrôlés. Détail : [sources-et-droits.md](sources-et-droits.md).
- L'empreinte du **fichier** n'est pas dans la base. L'app s'en sert (phase 3) : Metro donne le MD5 de la base livrée,
  l'installation le compare à celui du fichier reçu, et le met dans son nom, `contenu-<MD5>.db`
  (`apps/mobile/src/content/install-content.ts`).

## Variantes et textes dépendant du jour

- **Variante** : même `(domain, file, section, language)`, `variant_condition` différente. `''` est la
  variante sans condition.
- **Dépendance au jour** : un texte dépend du jour si `is_day_dependent = 1`, **ou** si
  `variant_condition <> ''`. Les deux se comptent à part.
- `is_day_dependent = 1` quand la construction ne peut pas tout résoudre sans le jour. Elle garde alors
  les lignes conditionnelles telles quelles, et chaque renvoi **non développé**. Un renvoi est gardé si :
  1. sa section a ses propres lignes conditionnelles (toute la section est gardée brute) ;
  2. la cible a plusieurs variantes, ou une variante conditionnelle ;
  3. la cible a des lignes conditionnelles ;
  4. dans l'office, le commun pascal change la cible (règle exacte à l'étape 3 plus bas), ou le
     fichier pascal n'a pas la section ;
  5. c'est un **renvoi de domaine** (plus bas) : la messe le résoudrait autrement que l'office.
  Sinon le renvoi est développé, comme avant. Une section **héritée** (préambule « @Parent ») est aussi
  gardée, en renvoi « @Parent:Section », quand la messe hérite un autre texte (**héritage de domaine**,
  plus bas). Un renvoi gardé n'apparaît que dans un texte
  `is_day_dependent = 1` (test `test:contenu`). Le nom de la colonne est resté : « jour » s'entend
  « contexte » (jour ou domaine), sans nouvelle colonne (ADR 0008, section 4.5). Code :
  `resolveSection`, `keepRawSection`, `keepRawInclusion`, `isDayDependentInclusion` et
  `isDomainDependentInclusion` dans `packages/content-builder/src/divinum-officium-corpus.ts`.
- **Renvoi de domaine** (lot P04 de la phase 2, ADR 0008, section 4.5, point 2). La messe lit dans
  `horas` tout fichier dont le nom correspond à `Comment.txt` ou `C\d`, ou qui manque dans `missa`
  (`setupstring_layers`, `SetupString.pl` l. 570-573). Un renvoi écrit dans ce fichier est ensuite
  résolu par `setupstring`, qui repart du dossier du lecteur (`get_loadtime_inclusion`, l. 514-540).
  Exemple : `horas/Commune/C10b [Oratio]` vaut `@Sancti/01-01`. Pour la messe, Divinum Officium prend
  l'oraison de `missa/Sancti/01-01` ; pour l'office, celle de `horas/Sancti/01-01`, qui diffère par
  ses accents. Règle de la construction : un renvoi d'un texte de l'office que la messe lit est gardé
  (ancré, `@Fichier:Section[:substitutions]`) si la messe lit le fichier visé dans un autre domaine
  que l'office, et que sa cible y donne un autre texte (ou une cible dépendant du jour). Le moteur le
  résout dans le domaine du lecteur. Liste au commit épinglé (`domainReferences` du rapport de
  construction, au lieu où le renvoi est écrit, avec les héritages de domaine plus bas ; test
  `test:contenu`, liste figée) : 18 renvois écrits, dans 24 textes latins, aucun français :
  - `Commune/C10b`, `C10n [Oratio]` (héritiers de `Commune/C10`) et `Sancti/07-16sab [Oratio]`
    (« Sanctæ Mariæ Sabbato ») ;
  - 13 sections de `Commune/C12`, `C12N`, `C12Q` (petit office de la Vierge : sections de l'office
    seulement ; pour l'office, le moteur rend le même texte qu'avant) ;
  - 7 textes de propres locaux (`Sancti/Bavaria/…`, `Sancti/Urbis/…`, `Sancti/aliquibus locis/08-22`),
    dont 4 en-têtes (`[Rule]`, `[Name]`), et `Tempora/Quad5-5Feriarc [Oratio 2]` (fichier prévu pour
    les tables de transfert selon son `[Comment]` ; aucune table de la copie ne le cite).
  Deux autres textes de l'office que la messe lit gardaient déjà un tel renvoi pour `getrefs`
  (`Tempora/Epi1-0g [Commemoratio]`, `Quad5-5Feriarc [Commemoratio 2]`).
- **Héritage de domaine** (relecture du lot P04, ADR 0008, section 4.5, point 2). Un fichier hérite
  des sections par son préambule (« @Parent ») : `$sections{$_} ||= …` (`SetupString.pl`
  l. 796-802). Divinum Officium lit ce parent depuis le dossier du lecteur (`setupstring($calledlang,
  …)`, `$datafolder`, l. 555). Exemple : `horas/Sancti/Urbis/05-03` (« @Sancti/05-03 », absent de
  `missa`) hérite pour l'office l'oraison de `horas/Sancti/05-03` (« Inventióne passiónis »), pour la
  messe celle de `missa/Sancti/05-03` (« Inventióne, passiónis »). La construction cherche donc le
  parent depuis le domaine demandé (`listSections`). Règle (`findDomainDependentParent`) : une
  section héritée par un fichier de l'office que la messe lit, venue du même parent dans les deux
  domaines, sans variante pour l'office, dont la messe hérite un autre texte (ou un texte dépendant du
  jour), est stockée comme la seule ligne `@Parent:Section`, `is_day_dependent = 1`. Le moteur la
  résout dans le domaine du lecteur ; Divinum Officium donne le même texte à un renvoi et à un
  héritage (`get_loadtime_inclusion` lit le parent par le même `setupstring`, l. 531). Notée dans
  `domainReferences`. Au commit épinglé (**vérifié**, liste figée dans `test:contenu`) : 138 sections
  latines de 89 fichiers (64 `[Rule]`, 29 `[Oratio]`, 25 `[Name]`, 13 `[Rank]`, 7 `[Officium]`),
  2 françaises (`horas/Tempora/Quad2-0t [Officium]`, `[Oratio]`). Une chaîne se suit :
  `Urbis/06-28t` → `Urbis/07-03` → `Sancti/07-03`. Fichiers touchés : propres locaux, fichiers
  d'autres versions (1570, DA, M1963, C1951…), `Tempora/XPRex` (que rien ne cite dans la copie) et
  l'office votif `Commune/Votiva/V4` (choisi par l'utilisateur, `horascommon.pl` l. 1879-1903) ;
  aucun ne sert au calendrier général de 1960.
- **Limites de l'héritage de domaine** (**vérifié** au commit épinglé, non corrigées : mêmes genres
  de fichiers, plus `Tempora/Quad5-5Feriarc`, que rien ne cite ; hors de la phase 2, ADR 0008,
  section 1.2) :
  - 373 sections de 61 fichiers que seule la messe hérite (`Introitus`, `Lectio`, `Secreta`…) ne
    sont pas en base : la base n'a de ces fichiers que la vue de l'office. Dont, utiles à la messe :
    `Tempora/Quad5-5Feriarc [Rule]`, `[Oratio]`, les `[Oratio]` de `Tempora/Bavaria/Passaviensis/Nat29`
    à `Nat31`, `[Name]` de `Monacensis/11-20` et `Passaviensis/11-13`, les `[Commemoratio Oratio]`,
    `Secreta`, `Postcommunio` de `Passaviensis/12-26`, `Sancti/Quad5-6-Septem`, `Tempora/Epi1-0g`,
    `Quad5-5Feriarc`, et `Sancti/10-DP [Rank1960]` ;
  - 1 217 sections que seul l'office hérite gardent le texte de l'office, que la messe n'a pas. Dont,
    de noms que la messe lit : `[Name]` de `Bavaria/03-27`, `Ratisbonensis/11-15`, `Urbis/10-07t` ;
    `[Oratio]` de `Passaviensis/01-02` ; `[Rule]` et `[Oratio]` de `Urbis/06-30octt` et
    `Urbis/07-02oct` ; `aliquibus locis/Quad4-5-SanguisDNJC [Officium]` (titre de `[Rank]`). Les autres
    sont des sections de l'office (leçons, répons, hymnes…), dont `Urbis/11-09 [Commemoratio 5]`,
    `Tempora/Epi1-0g [Commemoratio]` et `Quad5-5Feriarc [Commemoratio 2]` : la messe lit
    `Commemoratio Oratio`, `Secreta`, `Postcommunio` (`missa/propers.pl` l. 491), pas ces noms ;
  - 5 `[Rank]` propres prennent leur titre (« Safeguard [Rank] », l. 845-848) d'un `[Officium]`
    hérité qui diffère selon le domaine : `Spirensis/07-20o`, `Urbis/04-22`, `Urbis/06-30octt`,
    `Urbis/11-12`, `aliquibus locis/Quad4-5-SanguisDNJC`. La base garde le titre de l'office. Le
    moteur, qui réapplique le titre après avoir résolu `[Officium]` dans le domaine du lecteur, corrige
    les 4 premiers ; pas le dernier, dont la messe n'a pas d'`[Officium]` (`missa/Sancti/07-01`) ;
  - parent différent selon le domaine, ou section à variantes pour l'office : aucun cas ; la règle
    les laisse alors sans renvoi (test unitaire).
- **Ligne échappée « ~ »** (lot P04, ADR 0008, section 4.5, point 3). Divinum Officium écrit `~(` pour
  une parenthèse qui n'est pas une condition, et `process_conditional_lines` ôte un « ~ » en tête de
  ligne (`SetupString.pl` l. 464). Une section gardée brute garde ses « ~ » d'origine : le moteur les
  ôte par `processConditionalLines`, comme Divinum Officium. Mais une section déjà traitée pour 1960,
  qui devient dépendante du jour par un renvoi gardé, a perdu ses « ~ » : la passe du moteur lirait
  ses parenthèses comme des conditions. La construction remet donc un « ~ » devant chaque ligne que
  les conditions changeraient (`escapeFixedText` de `@vigilia/liturgy-engine`, fichier
  `src/text/escapes.ts`), jamais dans un `__preamble`. Au commit épinglé : 3 lignes, toutes dans
  `missa/Tempora/Quad6-6 [Prelude]` (`~(Tunc, detecto Calice, dicit:)~`,
  `~(Deinde disjunctis manibus dicit:)`, `~(Extensis manibus prosequitur:)`) ; aucune en français.
- **Deux formes de renvoi gardé** :
  - une ligne qui commence par `@` est **ancrée** : `@Fichier:Section[:substitutions]`, fichier et
    section toujours écrits, substitutions telles que dans le fichier ;
  - un renvoi écrit après une condition, sur la même ligne (`(feria 2) @:Feria2 Ant 2`), est gardé
    **tel quel**, non ancré : `@:Section` vise le fichier de la ligne, `@Fichier` sans section vise la
    section de la ligne. Divinum Officium fait de même : `setupstring_parse_file` n'ancre que les
    lignes qui commencent par « @ » (`SetupString.pl`, l. 353-358) ; après les conditions,
    `get_loadtime_inclusion` résout `@:X` dans le fichier qu'il lit (l. 514-531). Ne pas les ancrer à
    la construction : ce serait un écart avec Divinum Officium. 16 lignes : 12 dans
    `horas/Psalterium/Special/Major Special [Feria Ant 2]` et `[Feria Ant 3]`, 4 dans
    `horas/Commune/C12` et `C12Q [Special Completorium]`. Leurs cibles sont toutes dans la base.
- **Cible hors de la base** (fichier absent des dossiers lus de tous les corpus de la langue, par exemple
  `SanctiM/`), dans une section gardée brute : le renvoi est **développé**, comme en phase 0, si la cible
  est fixe, tient en une seule ligne **non vide**, et que `processConditionalLines` la laisse telle
  quelle (une ligne non vide en remplace une autre, le renvoi : la portée des conditions ne change pas,
  « sed » n'ôte que la ligne qui précède). Sinon il reste gardé : développer plusieurs lignes, ou une
  ligne vide pour Perl (rien, des espaces, ou « _ » seul : `$blankline_regex`, `BLANK_LINE_PATTERN`
  de `@vigilia/liturgy-engine`), changerait ce que rend Divinum Officium ; une ligne vide arrête un bloc
  « versus » ou « omittitur », pas le renvoi. Code : `expandOutsideTarget` et `isSingleFixedLine`.
  Mesure du 4 décembre 2026 :
  - `horas/Sancti/01-06 [Ant Matutinum]` : `@SanctiM/01-06:AntMatutinumM:2` (une ligne) est développé.
    Le texte est celui d'avant les renvois gardés. Divinum Officium garde cette antienne en 1960 tous
    les jours sauf l'Épiphanie (Perl lancé par la relecture, le 13 janvier). En français, le fichier
    `Francais/SanctiM/01-06` n'existe pas : la marque reste, comme avant.
  - 12 renvois restent gardés vers `SanctiM/01-07` (`Responsory2`, `Responsory3`), dans
    `horas/Tempora/Nat07` à `Nat12 [Responsory2]`. En 1960, `(sed rubrica 1960)` les remplace
    toujours par `@Sancti/01-06:Responsory2` : `test:contenu` le vérifie pour `feria` 1 à 7. Développés,
    ils auraient rendu 28 lignes de répons au lieu des 4 que rend Divinum Officium (Perl, `Nat07`).
- **Renvoi résolu à l'affichage** (`getrefs`) : dans l'office, `setupstring` ne développe pas les
  renvois d'une section `[Commemoratio…]` (`SetupString.pl`, l. 815). `getrefs`
  (`web/cgi-bin/horas/specials/orationes.pl`, l. 966-1135) les lit ensuite selon l'heure. Deux cas
  repris, pour un renvoi d'une section de l'office dont le nom commence par « Commemoratio », écrit avec
  ou sans son fichier : `setupstring_parse_file` ancre `@:X` en `@<fichier lu>:X` (`SetupString.pl`,
  l. 352-357) avant que `getrefs` le lise, et Vigilia l'ancre de même au fichier de la section
  (`isReadByGetrefs`). Au commit épinglé, aucun renvoi relatif de ce genre n'est retenu en 1960 (le
  seul, `Sancti/12-26 [Commemoratio 3]`, est sous `(rubrica cisterciensis)`) :
  1. **`Octava`** (l. 997-1002) : pour une section `Commemoratio` ou `Octava`, `getrefs` essaie ce
     nom, puis « nom indice » (indice de l'heure), puis l'autre indice. Repris : renvoi vers une section
     nommée exactement `Commemoratio` ou `Octava` (sans casse), absente du fichier visé, qui a
     `nom 1`, `nom 2` ou `nom 3`. Code : `isResolvedByGetrefs`. 10 renvois, dans 8 textes de
     `horas/Tempora/Bavaria/Passaviensis` (`Nat1-0`, `Nat29`, `Nat30`, `Nat31`, sections
     `Commemoratio`, `Commemoratio 2`, `Commemoratio 3`), vers `Sancti/12-25:Octava` ou
     `Sancti/12-26:Octava`. Que ces commémoraisons de Passau s'appliquent en 1960 : question de
     rubriques, non tranchée (`CLAUDE.md`, « Décisions ouvertes ») ;
  2. **`…:Oratio`** (l. 1026-1135) : pour un objet qui contient « oratio » (mais ni « commemoratio »
     ni « octava », traités avant), `getrefs` écrit l'antienne `Ant $ind` et le verset `Versum $ind`
     du fichier visé (à défaut, ceux de son commun `ex` ou `vide`, ou du psautier pour un fichier du
     temps), puis `$Oremus` et l'oraison (aucune si l'objet contient `proper`) ; au temps pascal,
     `C2p` ou `C3p` au lieu de `C2` ou `C3` (l. 994). Développé à la lettre, le renvoi ne donnerait
     que l'oraison. Repris : fichier visé autre que `Feria` et présent dans l'office, objet fait de
     lettres, chiffres et espaces (motif de `getrefs`). Code : `isOratioBuiltByGetrefs`. 12 renvois,
     dans 12 textes latins (`Tempora/Epi1-0`, `Pasc3-0`, `Quad5-5Feria`… ; `Sancti/11-03sec`) ;
     8 textes français.

  Le renvoi est alors gardé tel quel, sans marque `⟦manquant`, comme dans la sortie de `setupstring`,
  et le texte devient dépendant du jour. Les autres renvois de ces sections sont développés comme
  ailleurs. À la messe, rien à faire : aucun de ces 20 textes n'y est lu (**mesuré**, 2020-2050). Pour
  l'office, le moteur les développe selon le côté de l'heure depuis le lot L4 de la phase 5
  (`src/office/texts/inserted-references.ts`, `expandInsertedReferences` ; [office.md](office.md), 6.1) :
  séparateurs `_` et octave déjà commémorée compris ; pas le fichier `Feria`, qu'aucun renvoi ne vise.
- Toute autre cible introuvable garde la marque `⟦manquant …⟧`, même dans une section gardée brute.

**Algorithme de la phase 2** (porté de `SetupString.pl` pour la messe au lot P13 : `src/text/`,
`text-resolution.ts`, `kept-references.ts`, `text-conditions.ts` ; règles dans
[messe.md](messe.md), « Composition des propres ». Confirmé par la comparaison jour par jour : 0 écart
de fidélité sur les dix sections des propres, 11 592 messes de 2020-2050, 273 sections identiques aux
lignes vides près. L'office (heures) le reprend depuis le lot L4 de la phase 5, avec `TextReader.office` :
conditions de l'heure, commun pascal, renvois des mémoires laissés à `getrefs` ; [office.md](office.md),
section 6.1. Aucune décision de rubriques ici, hors du point `nonRubrica1960Condition`) :

1. **Variante** (`setupstring_parse_file`) : parmi les lignes de même `(domain, file, section,
   language)`, garder celle de plus grande `position` dont la condition est vraie. `''` l'est
   toujours. Aucune vraie : pas de section ce jour-là. À la messe (lot P13), la condition se juge avec
   le contexte complet du jour (`createTextConditionContext` : `tempore` porté de `get_tempus_id`,
   `die` de `get_dayname_for_condition`, `missa`, `feria`, `officio`, `commune`…), par
   `evaluateTextCondition` : une condition inconnue n'est pas vraie, et « non rubrica 1960 » passe par
   le point de décision `nonRubrica1960Condition` (fausse, comme DO). Exception connue : 26 clés où
   une section propre conditionnelle masque la section héritée ([fidelite.md](fidelite.md)), à corriger
   par une variante de repli.
2. **Conditions** : si `is_day_dependent`, appliquer `processConditionalLines` au contenu, **avant**
   les renvois. Il ôte aussi le « ~ » de tête des lignes échappées (plus haut), une seule fois. **Jamais
   sur un psaume, l'invitatoire ni l'ordinaire de la messe** : Divinum Officium les lit par `do_read`,
   et `processConditionalLines` ôterait des titres et des versets à ces 52 préambules marqués (ex.
   `Psalm223` perd son titre et son premier verset). **Seule exception parmi les `__preamble`** : les six
   gabarits `horas/Ordinarium/`, que Divinum Officium passe à `process_conditional_lines` à chaque heure
   (`horas.pl`, l. 597). L'ordinaire de la messe se lit brut depuis la phase 3
   ([messe.md](messe.md), « Ordinaire de la messe ») ; le traitement des psaumes s'établit en phase 5.
3. **Renvois gardés** : résoudre chaque renvoi restant comme la construction (héritage, repli
   messe ↔ office, substitutions), puis appliquer à la cible les étapes 1 et 2. Après l'étape 2, il
   peut rester un renvoi relatif venu d'une ligne `(condition) @:Section` : le résoudre dans le fichier
   du texte, comme Divinum Officium. Les renvois gardés pour `getrefs` (section `Commemoratio…` vers
   `Octava` ou `Commemoratio`, ou vers un objet `…Oratio…`) se résolvent à l'affichage, selon l'heure
   (`orationes.pl`, l. 966-1135). Un renvoi de domaine se résout dans le domaine du lecteur : pour la
   messe, chercher le fichier visé selon `setupstring_layers` (dossier `missa`, sauf `C\d`,
   `Comment.txt` ou fichier absent).
   À la messe (lot P13), le domaine de lecture suit `setupstring_layers` à chaque renvoi, depuis le
   domaine du lecteur (`findTextReadingDomain`), et le commun pascal ne s'applique pas (`!$missa`).
   Dans l'office, en temps pascal (`$dayname[0]` contient « Pasc »), remplacer d'abord les noms de
   commun dans le fichier visé, selon `get_loadtime_inclusion` (`SetupString.pl`, l. 521-527) :
   - le remplacement est `s/(C[123][abcd]*)(?![p\d])/$1p/g` : `C1`, `C2`, `C3` et leurs formes à
     suffixe (`C2a` → `C2ap`), sauf si suivis de « p » ou d'un chiffre ;
   - pas pour les sections dont le nom contient `Hymnus`, `Oratio`, `Lectio`, `Secreta`, `Postcommunio`
     ou `Versum` ;
   - pas si le nom du fichier **appelant** le plus externe (`$callerfname`) contient `C1`, `C2` ou `C3`
     (test `/C[123]/` : `C10` à `C12Q` compris, pas seulement les communs `C1` à `C3`).
   Code de la construction : `isChangedByPaschalCommon`, même expression.

Chiffres de la base publique (latin), mesurés le 10 décembre 2026 (après le lot P04 et sa relecture) ; les
lignes qui comptent les gabarits des heures, le 24 décembre 2026 :

| Mesure | Valeur |
|---|---|
| Lignes `is_day_dependent = 1` | 471 (465 avant les gabarits des heures, 200 avant les renvois gardés, 284 avant les règles de `getrefs`, 292 avant la règle `…:Oratio`, 304 avant les renvois de domaine, 327 avant les héritages de domaine) |
| dont avec au moins une ligne `@` gardée | 349 (188 avant les renvois de domaine, 211 avant les héritages) |
| dont avec un renvoi gardé, toutes formes | 351 (190, 213) |
| dont `__preamble` | 58 (52 avant les gabarits des heures) |
| Lignes de renvoi gardé | 473 : 457 commencent par `@`, 16 suivent une condition (311 avant les renvois de domaine, 335 avant les héritages) |
| dont renvois de domaine | 24 lignes, dans 24 textes (18 renvois distincts) |
| dont héritages de domaine | 138 lignes `@Parent:Section`, chacune seule dans son texte |
| dont vers un fichier hors de la base (`SanctiM/01-07`) | 12, dans 6 textes |
| dont résolues à l'affichage (`getrefs`) | 22 : 10 `Octava`, dans 8 textes ; 12 `…:Oratio`, dans 12 textes |
| Lignes échappées « ~ » | 3, dans `missa/Tempora/Quad6-6 [Prelude]` |
| Lignes avec `variant_condition <> ''` | 106 |
| Les deux à la fois | 9 |
| Lignes qui dépendent du jour, en tout | 568 (562 avant les gabarits des heures, 401 avant les renvois de domaine, 424 avant les héritages) |
| Clés à plusieurs variantes | 34 |
| Clés à une seule variante, conditionnelle | 57 |

## Lecture par le moteur

Depuis le lot P05 de la phase 2 ([ADR 0008](decisions/0008-moteur-du-calendrier-et-de-la-messe.md),
sections 4.2 et 4.3). Le moteur ne lit pas la base : `@vigilia/content-reader` lui donne deux objets,
dont les types sont dans `packages/content-schema/src/engine-data.ts`.

| Objet | Fonction | Ce qui est lu |
|---|---|---|
| `CalendarData`, instantané immuable lu une fois | `readCalendarData(rows)` | `PRAGMA user_version` ; `metadata.content_fingerprint` ; tout `calendar_entries`, groupé par `month_day`, par `position` ; `temporal_substitutions`, exigée dès le schéma 2 (sans elle : `corrupt`) ; une base au schéma 1, ouverte par un appelant qui l'admet, rend une carte vide ; pour chaque fichier latin des deux domaines, les noms de ses sections (triés, sans doublon) et le texte des sections `Rank`, `Rule`, `Officium`, `Name`, `Commemoratio…` (`CALENDAR_SECTION_PATTERN`), variantes par `position` ; toutes les sections latines de `horas/Psalterium/Comment` |
| Le même, pour l'app | `openCalendarData(rows)` | Les en-têtes d'un fichier se lisent quand le moteur les demande (`headers.get`), puis se gardent ; tout le reste à l'ouverture, comme ci-dessus. Un jour en demande une dizaine. Parcourir `headers`, ou demander leur nombre, les lit tous |
| `TextLookup`, lecture à la demande | `createTextLookup(rows)` | `findVariants(domaine, fichier, section, langue)` : variantes par `position`, tableau vide si absente ; `hasFile(domaine, fichier)` : au moins un texte **latin** du fichier dans ce seul domaine (ce n'est pas `checklatinfile` de Divinum Officium : voir plus bas). Chaque réponse est gardée en mémoire |

- Latin seulement pour l'instantané et `hasFile` : le calendrier ne lit pas les traductions. La base
  privée a 8 fichiers français sans latin ; ils n'existent pas pour `hasFile`.
- `sectionNames` : un nom présent veut dire qu'au moins une variante est dans la base, pas que la
  section existe un jour donné. Les 57 « clés à une seule variante, conditionnelle » du tableau
  ci-dessus n'existent, pour Divinum Officium, que si leur condition est vraie (SetupString.pl,
  l. 334-347). L'existence un jour donné se décide sur les variantes.
- `hasFile` est le test élémentaire, dans un seul domaine. `checklatinfile` de Divinum Officium
  (SetupString.pl, l. 961-982), que le moteur composera (lot P09), vaut pour la messe
  `hasFile('missa', f) || hasFile('horas', f)`, et seulement `hasFile('horas', f)` si le nom contient
  « C1 » ; dans l'office, `hasFile('horas', f)`. 594 fichiers `Sancti/` ou `Tempora/` ont du latin dans
  `horas` et aucun dans `missa`. Le repli de lecture de la messe vers l'office est décidé par
  `setupstring_layers` (l. 570-573), selon la langue demandée, pas par `checklatinfile`.
- Un texte n'est jamais réécrit : la variante est rendue telle que la base la garde, conditions et
  renvois gardés compris (le moteur les résout).
- Valeur d'un autre type que prévu, domaine inconnu, empreinte absente : `ContentDatabaseError` de
  code `corrupt`. Dans Node, `openContentDatabase` (`@vigilia/content-reader/node`) ouvre en lecture
  seule et refuse un fichier absent (`missing`), une autre version (`wrong-schema-version`), une base
  qu'un autre programme écrit (`busy`, par exemple une construction) ou une base sans `metadata`,
  `texts` ou `calendar_entries` (`corrupt`).
- Mesures du 10 décembre 2026 (base publique, Windows, Node 22.14.0) : 3 215 fichiers (2 189 de
  l'office, 1 026 de la messe), 36 612 noms de sections, 7 779 sections du motif (7 781 variantes,
  380 530 caractères), 18 sections de `Psalterium/Comment`. `readCalendarData` : 80 à 95 ms au
  premier appel, 60 à 80 ms ensuite. Le texte des sections du motif se lit par un parcours de toute
  la table : la base n'a pas d'index sur `section`. L'app ne fait plus ce parcours : 1,4 ms à l'ouverture, au
  lieu de 73, sous Hermes ([performance.md](performance.md)). Un test compare les deux, fichier par fichier.
- Les tests sans base utilisent `createMemoryCalendarData` et `createMemoryTextLookup` : mêmes règles,
  textes donnés dans l'ordre de la base.

## Langues et traductions

- **Plusieurs langues** : une ligne par langue, même clé sans la langue. L'app joindra le latin et la
  traduction par `(domain, file, section, variant_condition)` (phase 7 ; la base publique n'a que le latin).
- **Une seule source par texte et par langue**. Deux corpus de même langue restent possibles, chacun
  limité par `includedPaths`.
- **Remplacer une traduction** : nouvelle fiche dans `content/sources/`, puis changer le `sourceId` d'un
  corpus ou ajouter un corpus limité par `includedPaths`, et reconstruire. Le schéma ne change pas.
- **Relecture** (phase 7) : un texte sans `reviewer` est un brouillon. La base publique n'admet que le
  latin (`PUBLIC_DATABASE_LANGUAGES`) jusque-là.

## Tri du contenu

La langue d'un texte vient de son corpus (dossier `Latin` → `la`), pas du texte. Des règles d'exclusion,
dans `divinum-officium.json`, écartent ce qui n'est pas du latin de 1962 (ADR 0006, option A ; détail :
ADR 0007, section 4) :

| Règle | Éléments | Lignes latines écartées |
|---|---|---|
| `files` : ordinaire de 1970 et variante de 1967 | `missa/Ordo/OrdoN`, `missa/Ordo/Ordo67` | 2 |
| `files` : ordinaires d'autres rites | `missa/Ordo/OrdoA`, `OrdoM`, `OrdoOP`, `OrdoS` | 4 |
| `files` : fêtes « Rubrics 1960 - 2020 USA » | 60 fichiers `Sancti/MM-JJn` (30 messe, 30 office) | 271 |
| `sectionNames` | `Comment` | 41 |
| `sections` | `horas/Sancti/04-23 [Lectio94]`, `horas/Sancti/Bavaria/Monacensis/04-23 [Lectio94]`, `horas/Psalterium/Special/Matutinum Special [ ]` | 3 |
| **Total** | 70 éléments | **321** |

- Les exclusions valent pour toutes les bases et tous les corpus.
- Priorité du compte : `file`, puis `sectionName`, puis `section`. Une ligne est comptée une fois.
- Chaque élément doit écarter au moins une ligne, sinon la construction échoue. Le nouveau nombre de
  textes s'explique donc exactement.
- Une exclusion retire une ligne, pas un contenu : un fichier exclu reste lisible par les renvois `@`.
- Les règles `sections` ne distinguent pas la langue. `horas/Sancti/04-23 [Lectio94]` est en anglais
  dans le dossier `Latin` ; la règle retire aussi, de la base privée, la vraie leçon **française** de
  cette clé (« Le martyr Georges porte chez les Orientaux le titre… », présente dans
  `prive-phase-0.sqlite`). Perte acceptée et écrite (ADR 0007, section 4.3) : la base privée ne sert
  qu'au développement. Un champ `language` par règle se décidera en phase 7, avec les traductions.
- **Contrôle de langue** : chaque texte `la` et chaque titre du calendrier sont comparés à des mots
  repères anglais (64) et français (56). Le rapport liste les textes et titres déclenchés ;
  `verifier-droits` échoue sur la base publique, sauf exception notée dans
  `packages/content-builder/language-check-exceptions.json` (`exceptions` pour les textes : vide ;
  `calendarTitles` pour les titres : `05-26` position 1). Une exception qui ne vise plus rien est aussi
  un problème. Ce n'est pas une preuve de latinité. Détail : [sources-et-droits.md](sources-et-droits.md).

## Chiffres au commit épinglé `12159e71`

Base publique : mesurés le 24 décembre 2026, avec les gabarits des heures. Base privée : mesurés le
10 décembre 2026, après le lot P04 et sa relecture, avant les gabarits (pas reconstruite depuis ; attendu en
latin : les nombres de la base publique). Rapports de construction et requêtes sur les bases :

| Base | Textes | Dépendant du jour | Exclus | Renvois introuvables | Textes avec la marque | Substitutions refusées |
|---|---|---|---|---|---|---|
| Publique, latin | 36 667 | 471 | 321 : 277 par fichier, 41 `Comment`, 3 sections | 11 | 11 | 0 |
| Privée, latin | 36 661 | 465 | 321 | 11 | 11 | 0 |
| Privée, français | 19 730 | 55 | 161 : 160 par fichier, 1 section | 27 | 28 | 0 |

- « Renvois introuvables » : `missingReferenceCount` du rapport de construction (renvois distincts
  notés) ; « textes avec la marque » : textes dont le contenu contient `⟦manquant`.
- Empreinte du contenu de la base publique :
  `sha256:d29ade9ce16beb8db7491a3e12d527875db5841c8b84b2c567c01be96de77104` (24 décembre 2026 : six
  gabarits des heures et champ `edition` de `do-latin`, autres textes inchangés). Avant :
  `836bc43e…` (lot P06 : table `temporal_substitutions` et champ `edition` de `do-latin`, textes inchangés),
  `07b7dc18…` (après la relecture du lot P04), `042250aa…`
  (avant les héritages de domaine, relecture du lot P04), `1f7470f6…`
  (avant les renvois de domaine et les lignes échappées, lot P04), `597321c5…`
  (avant la règle `…:Oratio` de `getrefs`), `67dae89f…` (renvois gardés, avant les règles de
  `getrefs` et le développement des cibles hors de la base), `0820722c…` (avant les renvois gardés).
  Base privée : `sha256:1259399a…` (`de6664db…` avant le lot P06, `4270f8a2…` avant la relecture
  du lot P04, `5c9f18ed…` avant le lot P04).
- Remplacements du temporal : 25 lignes dans chaque base ; 1 ligne écartée (`C05-18`).
- Base publique par domaine : 28 363 textes de l'office, 8 304 de la messe.
- 217 sections `__preamble` (psaumes, cantiques, ordinaire de la messe, six gabarits des heures).
- Calendrier : 336 lignes, 280 valeurs de `month_day` (279 jours et `01-00`), identiques à la phase 0.
- Contrôle de langue : 36 667 textes et 336 titres contrôlés ; 0 texte et 1 titre déclenchés, ce titre
  étant noté dans les exceptions.
- Phase 0 : 36 982 textes latins, 205 dépendant du jour. La différence de textes (321) et la baisse à
  200 dépendant du jour (5) viennent exactement des exclusions : vérifié par
  `npm run contenu:non-regression`. Puis les renvois gardés font passer 84 textes fixes à « dépendant
  du jour » (284), puis la règle `Octava` de `getrefs` 8 autres (292), puis sa règle `…:Oratio` 12
  autres (304), puis les renvois de domaine 23 autres (327 ; un 24e texte l'était déjà), puis les
  héritages de domaine 138 autres (465), puis les six gabarits des heures (471). Voir
  [fidelite.md](fidelite.md).

## Recherche plein texte

La base ne contient pas d'index FTS5 : `node:sqlite` de Node 22.14 n'a pas le module FTS5
(« no such module: fts5 », SQLite 3.47.2). Depuis la phase 3, l'app construit l'index sur le téléphone, dans une base
à part, au cache (`apps/mobile/src/search/build-index.ts`) :

- il couvre les textes latins de la messe, communs compris, et les titres des formulaires ; pas encore l'office ;
- il ne garde que des mots repliés (sans accents, « i » pour « j ») et les numéros `texts.id` ;
- son nom porte celui de la base de contenu, donc son MD5 : une autre base donne un autre index, et l'ancien est effacé.

## La bibliothèque

Seconde base, à part ([architecture.md](architecture.md), « La bibliothèque »). Source de vérité :
`LIBRARY_DATABASE_SCHEMA` dans `packages/content-schema/src/library-schema.ts`, **version 1**, dans `PRAGMA user_version`.

| Version | Chemin | Commande | Contenu |
|---|---|---|---|
| Publique | `content/build/bibliotheque.sqlite` | `npm run contenu:bibliotheque` | Les sources au statut `libre` ou `licence_ouverte`, et rien d'autre |
| Privée | `content/private/bibliotheque.sqlite` | `npm run contenu:bibliotheque -- --prive` | Toutes les sources, et les textes du propriétaire (`content/private/bibles`, `chapelets`). **Jamais diffusée** |

**Les livres à lire** ont leur base, au même schéma, écrite par les mêmes commandes : `livres.sqlite`, à côté de chacune. Elle n'a que les
documents `books`, `book/…`, les tables de renvois `links/…` (des adresses, d'aucune source) et son document `sources` ; ses pages font 512 octets ([livres.md](livres.md), « Une base à part »).

Une seule construction pour les deux versions (`src/library/library-assembly.ts` du constructeur). Les textes viennent de deux dossiers, un
sous-dossier par source : `content/bibliotheque/<id>/`, dans le dépôt, pour les sources que le propriétaire y a admises, et
`content/private/bibliotheque/<id>/`, hors du dépôt, pour les autres. En CI et dans un clone, la publique n'a que les premières.
Les deux bases sont ignorées par Git. Même schéma, cinq tables, toutes `WITHOUT ROWID` :

| Table | Colonnes | Sens |
|---|---|---|
| `metadata` | `name` (clé), `value` | Une ligne : `kind`, « public » ou « private » |
| `bibles` | `id` (clé), `position`, `name`, `detail`, `language`, `psalm_numbering`, `credit`, `source_id`, `rights_status` | Une ligne par Bible, dans l'ordre du choix. `language` : `la` ou `fr`. `psalm_numbering` : `vulgate` ou `hebrew`. `credit` : la mention que la licence demande, vide si elle n'en demande pas. `source_id` : fiche de `content/sources` |
| `books` | `id` (clé), `position`, `name`, `latin_name`, `section`, `chapter_count` | Les livres, dans l'ordre de la Vulgate, communs à toutes les Bibles. `section` : `law`, `history`, `wisdom`, `prophets`, `gospels`, `acts-and-letters`, `revelation` |
| `verses` | `bible`, `book`, `chapter`, `verse` (clé, à quatre), `text`, `ends_paragraph` | Un verset. `ends_paragraph` : 1 si un alinéa finit après lui |
| `documents` | `name` (clé), `content` | Un document, en JSON : `devotions`, `rosaries`, `days`, `mass/…`, `commentary/<commentaire>/<livre>/<chapitre>`, `introduction/…`, `churches/…`, `map/…`, `books`, `book/<livre>`, `book/<livre>/<chapitre>` ([livres.md](livres.md)), `sources` ; dans la privée, `rosary` aussi |

Règles :

- **`sources`** : une entrée par source, `id`, `name`, `authors`, `edition`, `url`, `license`, `rightsStatus`, `toProve` si la fiche
  l'a, et `documents`, les documents qu'elle donne. `verifier-droits` la compare aux fiches ; l'app l'affiche.
- **`rosaries` et `rosary`** sont deux documents : les chapelets pas à pas, et les textes des documents du propriétaire.
- **`credit`** : la mention du fichier de la Bible ; à défaut, celle du catalogue (`library-sources.ts`). Elle suit un verset partagé.
- **Le texte est celui de la source.** Les numéros des versets aussi : aucun n'est changé pour faire répondre deux Bibles.
  Le signe d'alinéa de la Vulgate passe dans `ends_paragraph`. Un blanc (espace ou retour à la ligne) est remis entre deux
  mots collés dans deux Bibles seulement, la néo-Crampon et la Vulgate, d'après une liste écrite (`src/library/glued-words.ts`
  du constructeur). Fiches : `content/sources/bible-*.json`.
- **Psaumes** : la néo-Crampon suit l'hébreu, les autres Bibles la Vulgate. L'app traduit le numéro
  (`apps/mobile/src/library/psalm-numbers.ts`), la base garde celui de la source.
- **`rosary`** : type `RosaryTexts` de l'app (`src/library/rosary-texts.ts`). Titres, fruits, passages et méditations des vingt
  mystères, paroles des prières. Contrôlé champ par champ à l'ouverture.
- **`rights_status`** recopie la fiche. `verifier-droits` compare les deux dans la version publique.
- Pas d'empreinte dans la base : deux constructions depuis les mêmes sources donnent les mêmes octets, et la commande
  affiche leur SHA-256. Pas de rapport écrit non plus : les comptes sont affichés.

Mesuré sans la liste des villes ni le fond de carte, absents de ce poste : la publique le 29 décembre 2026, la privée le 28 (sans aucun
français de la messe). D'un clone, sans les églises : 10 sources, 4 332 documents, les trois mêmes Bibles, 63 725 568 octets.

| | Publique | Privée |
|---|---|---|
| Sources, documents | 15, 4 414 | 20, 5 866 |
| Bibles, dans l'ordre du choix | Fillion, Crampon (1894), Glaire | Fillion, Vulgate, Tours, Crampon (1894), Glaire, Néo-Crampon |
| Versets | 35 808, 35 730, 35 815 | 35 808, 35 809, 35 806, 35 730, 35 815, 35 530 |
| Taille | 73 691 136 octets | 101 941 248 octets |

### Fichiers de la bibliothèque

Des JSON, dans `content/bibliotheque/<id>/` ou `content/private/bibliotheque/<id>/` et leurs sous-dossiers. Un fichier porte une ou
plusieurs de ces clés ; une autre clé, un dossier absent du catalogue, un dossier du dépôt qui n'y est pas admis, ou une source
présente dans les deux, arrête la construction.

| Clé | Contenu |
|---|---|
| `bible` | Une Bible : `id`, `position` (son rang dans le choix), `name`, `detail`, `language`, `psalmNumbering`, `credit` |
| `verses` | Un livre : `bible`, `book`, et `chapters`, `{ chapitre : { verset : texte } }`. « ¶ » à la fin d'un verset : un alinéa finit là |
| `documents` | Des documents entiers, par nom : `commentary/fillion/gn/1` |
| `parts` | La part d'un document que plusieurs sources font ensemble : `devotions`, `rosaries`, `mass/french`, `books`. Deux sources qui donnent la même clé arrêtent la construction. Dans `mass/french`, un texte par clé du bloc latin : `page`, et `text` ; ou `pieces`, `[nombre de lettres latines, français ou null]`, quand le livre n'a pas quelques mots du latin |

- Dans une citation des Pères (`[auteur, ouvrage, texte]`), un saut de ligne dans le texte ouvre un alinéa de la même citation. Un
  auteur vide veut dire que le nom n'est pas connu : on ne le devine pas.
- La clé d'un commentaire est le premier verset du passage. Quand une note de Fillion commence par un intervalle de versets, sa clé
  est le premier de cet intervalle, dans son chapitre.

## Fiches de sources et manifeste des actifs

Fichiers JSON versionnés dans `content/sources/`, validés par zod (`@vigilia/content-schema`). Un
champ inconnu est refusé.

- `<id>.json` : fiche d'une source. Champs `id`, `name`, `authors`, `edition`, `url`, `license`,
  `rightsStatus`, `proof`, `digitalFile`, `note` ; facultatifs `toProve` et `review`
  (`reviewer`, `reviewedOn`). `id` égale le nom du fichier ; `assets` est réservé.
- `assets.json` : `{ "assets": [...] }`, chaque actif avec `path`, `origin`, `license`, `rightsStatus`,
  `proof`, `sha256`.

Détail des champs : `packages/content-schema/README.md`. Fiches actuelles :
[sources-et-droits.md](sources-et-droits.md).

## Migrations

- **Base de contenu** : jamais migrée sur place. Elle est reconstruite de zéro, puis remplacée entière
  dans l'app. Fait en phase 3 ([ADR 0009](decisions/0009-architecture-de-l-app.md)) : copie vers un fichier
  « .partiel », contrôle du MD5, renommage. La version précédente ne s'efface qu'une fois la nouvelle ouverte ; si la
  nouvelle ne s'installe pas, elle reste en service.
- Un lecteur lit d'abord `PRAGMA user_version`. Version inconnue : il s'arrête avec un message clair.
  `verifier-droits` refuse déjà une base publique d'un autre schéma (« reconstruis-la »).
- **Changer le schéma** : une ADR, `CONTENT_DATABASE_SCHEMA_VERSION` + 1, le SQL, les lecteurs, ce
  document, les tests et la lecture de `compareContentDatabases`, dans la même PR. Puis reconstruire et
  comparer à la base précédente (`npm run contenu:non-regression`).
- `compareContentDatabases` lit les schémas 0 (phase 0, noms français), 1 et 2. Il compare
  `temporal_substitutions` quand la référence l'a ; face à une référence aux schémas 0 ou 1, les lignes
  du candidat sont comptées sans être comparées.
- **Bibliothèque** : même règle, avec `LIBRARY_DATABASE_SCHEMA_VERSION`. Elle se reconstruit et se remplace seule. Changer son
  schéma : le SQL et la version, le constructeur, l'app (`src/library/open-library.ts`, qui ne compile plus si la version
  diffère), ce document, dans la même PR. Les anciennes copies sont refusées par `contenu:app` et par `verifier-droits`.
- **Réglages et position de lecture** (phase 3) : base `preferences` d'`expo-sqlite/kv-store`, hors de la base de
  contenu et de la bibliothèque. Une valeur par clé, en JSON : `settings.v1`, `reading-position.v1`, `hour-place.v1`,
  `rosary-place.v1`, `book-places.v1`, et `theme-before-church.v1` (thème à rendre en quittant « Église »). Une valeur illisible est ignorée.
- **Autres données de l'utilisateur**, dans la même base `preferences` : neuvaines (`novenas.v1`), rappels
  (`reminders.v1`, format prêt, aucun rappel posé), écran « Moi » (`personal.v1`), surlignages, signets et notes de la Bible
  (`bible-notes.v2`, qui reprend `bible-notes.v1`). La sauvegarde porte les réglages, les rappels, les neuvaines,
  `personal.v1` et `bible-notes.v2` (`apps/mobile/src/backup`) ; un fichier d'avant le 26 décembre 2026 n'a pas ces deux-là.
- **Lectio, examen, cahier, églises** (28 décembre 2026) : `diary.v1` (lectio, commentaire choisi, rappel de confession, lieu d'où l'on
  cherche), et `churches-update.v1` (derniers horaires reçus de Confessio). L'examen, le cahier et la date de confession vont dans le
  coffre chiffré de l'ADR 0013 ; là où le téléphone n'en a pas encore (build Android), ils restent dans `diary.v1`. `vault-erasure.v1`
  retient un effacement du coffre à finir. Ce que la sauvegarde en prend : `docs/vie-privee.md`.
- **Notes liées aux textes liturgiques, carnet** : autre base SQLite, avec migrations testées depuis chaque version
  publiée. **À venir** (phase 8). Une clé qui disparaît laissera une annotation orpheline, montrée comme « texte introuvable ».

## Limites de la version 2

- Absents : tables de transfert (`Tabulae/Transfer`, `Stransfer`), les autres fichiers de
  `Tabulae/Tempora` et `Tabulae/data.txt`. Les transferts sont des règles du moteur, comparées aux
  tables de Divinum Officium par l'oracle (ADR 0008, section 5.2) ; seule `Generale.txt` entre dans
  la base, pour 1960.
- `temporal_substitutions` ne porte ni transfert permanent d'un jour (`MM-JJ`) ni valeur à
  plusieurs fichiers (« ~ ») : la construction s'arrête si un nouveau commit de Divinum Officium en
  apporte.
- Le psautier de Pie XII (phase 5) aurait la même clé que celui de la Vulgate : il faudra une dimension
  de clé de plus.
- Le dossier `Francais` contient aussi des textes latins (ex. `missa/Sancti/08-26pl`) : phase 7.
