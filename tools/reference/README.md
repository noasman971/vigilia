# @vigilia/reference-comparison (`tools/reference`)

Compare les textes de la base de Vigilia à ceux du moteur Perl de Divinum Officium. Compare aussi deux
bases entre elles (non-régression). Node et Perl, en local et dans le job « Contenu » de la CI.
Décision : `docs/decisions/0007-schema-definitif-du-contenu.md`, sections 6 et 7. Résultats :
`docs/fidelite.md`.

Depuis la phase 2, il produit aussi l'oracle du calendrier et de la messe : ce que Divinum Officium
calcule, jour par jour (section « Oracle du calendrier et de la messe » plus bas ; ADR 0008,
section 8).

## Commandes (à la racine du dépôt)

| Commande | Effet |
|---|---|
| `npm run contenu:comparer` | Compare `content/build/public.sqlite` au moteur Perl, version « Rubrics 1960 - 1960 », au commit épinglé. Rapports dans `.cache/reference/fidelity`. |
| `npm run contenu:comparer -- --base <base> --output <dossier>` | Une autre base (schéma 0 de la phase 0, ou 1), un autre dossier de sortie. |
| `npm run contenu:comparer -- --check` | N'écrit que `summary.json` (`report.md` et `differences.json` du dossier restent ceux de la mesure précédente). Échoue s'il reste un écart non classé, un classement périmé, si un nombre diffère de `expected-counts.json`, ou si la liste des textes non comparés avec la marque « ⟦manquant » (texte et statut) en diffère. C'est l'étape de la CI. |
| `npm run contenu:comparer -- --update-expected-counts` | Réécrit `expected-counts.json` à partir de la mesure de la base publique. Relire le diff avant de le versionner. |
| `npm run contenu:non-regression` | Compare la base publique à `.cache/reference/public-phase-0.sqlite`, texte par texte. Options `--reference`, `--candidate`, `--output`. |
| `npm run liturgie:oracle -- --from 2020 --to 2050 --propers` | Oracle du calendrier et de la messe, jour par jour (section plus bas). Sorties dans `.cache/reference/liturgy/oracle`. |
| `npm run test -w @vigilia/reference-comparison` | Tests unitaires : sans Perl, sans base, sans réseau. Aussi lancés par `npm test`. |

Codes de sortie : 0 succès ; 1 échec (avec `--check` : écart non classé ou périmé, nombre ou texte
marqué différent de `expected-counts.json` ; écart inexpliqué pour la non-régression) ; 2 contrôle
impossible (Perl, base, copie de Divinum Officium ou `expected-counts.json` absents ou invalides ;
sortie de Perl sans section ; diagnostic de Perl absent ou différent de sa valeur attendue).

**Référence de la non-régression.** Par défaut, c'est la base de la phase 0. Depuis les corrections de
la phase 1, la commande sans option rend 1. Mesure du 4 décembre 2026 : 249 textes `changed` (66 de la
correction des substitutions, 188 des renvois gardés et des relectures, 5 textes touchés deux fois),
0 `missing`, 0 `added` (détail dans `docs/fidelite.md`). C'est attendu. Pour vérifier un
changement, copier la base **avant** lui (par exemple dans `.cache/reference/`), puis passer
`--reference <copie>`. Ne jamais supprimer `public-phase-0.sqlite` ni `prive-phase-0.sqlite`.

Mesure du 4 décembre 2026 (base publique, empreinte `1f7470f6…`, commit `12159e71` de Divinum
Officium) : 36 197 identiques sur 36 200 comparables, dont 25 sous condition ; 3 écarts classés
`vigilia-bug` ; 305 dépendant du jour ; 11 textes non comparés avec la marque « ⟦manquant » ; de
10,5 à 13,7 s selon la mesure, dont 9,5 à 12,5 s pour Perl. Ces nombres, et la liste des 11 textes,
sont ceux de `expected-counts.json`. Détail : `docs/fidelite.md`.

Exemples :

```
npm run contenu:comparer -- --base .cache/reference/public-phase-0.sqlite --output .cache/reference/fidelity/phase-0
npm run contenu:non-regression -- --reference .cache/reference/prive-phase-0.sqlite --candidate content/private/prive.sqlite --output .cache/reference/non-regression/prive
```

## Prérequis

- La copie `.cache/divinum-officium` au commit épinglé (`npm run contenu:sources`). Le script Perl
  charge `web/cgi-bin/DivinumOfficium/SetupString.pl`. `web/cgi-bin/horas/` et `web/cgi-bin/missa/`
  sont aussi récupérés (code MIT), pour lire comment Divinum Officium affiche les psaumes et
  l'ordinaire de la messe.
- La base à comparer, construite au même commit. Sinon, code 2.
- Perl 5 : `perl` du PATH (runners Linux de GitHub, Git Bash), ou, sous Windows, celui de Git pour
  Windows (`<Git>\usr\bin\perl.exe`, trouvé par `git --exec-path`). PowerShell n'a pas ce Perl dans
  son PATH : l'outil le trouve seul. Modules du cœur de Perl seulement.

## Fonctionnement

1. `perl/dump-sections.pl` fait résoudre chaque fichier latin des dossiers lus (`includedFolders`) par
   `setupstring`, et écrit une ligne par section. Les fichiers sans en-tête (psaumes, ordinaire)
   donnent leur `__preamble`.
2. `src/reference-dump.ts` lit cette sortie (coupure aux trois premières tabulations). Il refuse une
   sortie sans section, un nombre de sections annoncé autre que celui lu, et un diagnostic de problème
   absent ou différent de sa valeur attendue (`EXPECTED_PERL_PROBLEM_COUNTS` : 0 avertissement de
   Perl, 0 texte qui contient déjà U+001F, `$error` du moteur vide) : code 2.
3. `src/fidelity-comparison.ts` donne un statut à chaque clé `(domaine, fichier, section)`, lignes `la`
   seulement, aux espaces près (`src/normalization.ts`) : `reported-missing-by-reference` (Divinum
   Officium écrit « … is missing! »), `unresolved-by-reference` (il laisse une ligne « @ »), `excluded`,
   `missing-from-vigilia`, `absent-from-reference`, `day-dependent`, `identical`, `different`.
   Périmètres : ordinaire de la messe, prières communes de l'office, psautier, martyrologe, propres et
   communs, appendice. Sans changer les statuts : le sous-compte des « identiques sous condition »
   (clé `identical` dont la seule variante a une condition : Divinum Officium l'a rendue sans jour, où
   la condition était vraie) et la liste des textes non comparés qui portent la marque « ⟦manquant ».
4. `src/raw-preamble-check.ts` compare aussi chaque `__preamble` au fichier brut, lu comme `do_read`.
5. `src/classifications.ts` rapproche les écarts de `classifications.json`.
6. `src/expected-counts.ts` compare les nombres et les textes marqués de la mesure à
   `expected-counts.json`.
7. `src/fidelity-report.ts` écrit les rapports.

## Sorties (jamais versionnées)

- `summary.json` : date, commit, base lue et ses empreintes, version de Perl, chiffres par périmètre et
  au total (avec et sans `__preamble`), écarts par catégorie, liste des textes non comparés avec la
  marque « ⟦manquant » (clés et renvois visés, sans texte), nombres différents de
  `expected-counts.json`.
- `differences.json` : chaque écart avec les deux textes normalisés, le premier caractère différent
  et un extrait ; listes de clés par statut.
- `report.md` : le même, à lire.

Ils contiennent des textes : ils restent dans `.cache/`. La console n'affiche que des chiffres et des
clés.

## Classement des écarts : `classifications.json`

Chaque écart `different` ou `missing-from-vigilia` y reçoit une catégorie : `vigilia-bug`,
`divinum-officium-bug`, `documented-choice` ou `owner-decision`. L'explication est courte, en
français, sans texte liturgique. Les empreintes SHA-256 des deux textes normalisés lient le classement
à l'écart : si un texte change, le classement est périmé et la CI échoue. Les empreintes se lisent
dans `differences.json`.

Un `vigilia-bug` se corrige dans une PR à part, avec la liste des textes changés
(`contenu:non-regression`). Aucune règle de rubrique n'est tranchée ici.

## Nombres attendus : `expected-counts.json`

Versionné, sans texte liturgique. Pour chaque périmètre : le nombre de clés par statut
(`statusCounts`), le nombre de textes de Vigilia (variantes `la`) par statut de leur clé
(`vigiliaTextCounts`), les « identiques sous condition » (`conditionalIdenticalCount`) et les textes
non comparés avec la marque
« ⟦manquant » (`uncomparedMissingMarkerTexts`) : un objet trié, de la clé du texte
(`domaine/fichier [section]`, suivie de ` (condition)` pour une variante) vers son statut. Un objet,
et non une liste, parce que Prettier garde un objet sur plusieurs lignes : le diff montre le texte qui
entre ou qui sort. Schéma zod strict (`src/expected-counts.ts`) : chaque périmètre et chaque statut,
rien d'autre.

Avec `--check`, un nombre qui change rend le code 1, quel que soit le statut ; de même un texte marqué
qui entre, qui sort ou qui change de statut. Deux textes qui échangent leur marque, à nombre égal, ne
passent donc pas. Les statuts `reported-missing-by-reference` et `unresolved-by-reference` sont
donnés quel que soit notre côté : un texte de Vigilia retiré d'une telle clé ne change aucun statut,
seulement `vigiliaTextCounts`, qui fait donc échouer `--check`. Une sortie de Perl
partielle, un dossier oublié ou un nouveau renvoi introuvable ne passent donc plus en silence. Si le
changement est voulu : `npm run contenu:comparer -- --update-expected-counts` (base publique
seulement), puis relire le diff et dire pourquoi dans le commit. Les nombres sont mesurés sous Windows
(Perl 5.38 de Git pour Windows) ; qu'ils soient les mêmes sous `ubuntu-latest` est **supposé**, à
vérifier au premier passage de la CI.

## Oracle du calendrier et de la messe (`liturgie:oracle`)

Ce que Divinum Officium calcule pour chaque jour, version « Rubrics 1960 - 1960 », au commit épinglé.
C'est la référence du moteur de la phase 2 (la comparaison vient au lot P02). Décision : ADR 0008,
sections 8.1, 8.2 et 8.9.

### Options

| Option | Effet |
|---|---|
| `--from <année>`, `--to <année>` | Années civiles, de 1583 à 9999 (défaut : 2020 à 2050). |
| `--propers` | Calcule aussi les propres de chaque messe. |
| `--jobs <n>` | Processus Perl simultanés (défaut : `os.availableParallelism()`). |
| `--output <dossier>` | Autre dossier de sortie (un chemin relatif part de la racine du dépôt). |
| `--force` | Ignore le cache : recalcule tout ce qui est demandé. |
| `--compare-fingerprints <fichier>` | Compare les empreintes par unité du dossier de sortie à un autre `oracle-line-fingerprints.json` (par exemple celui de la CI) et liste les jours qui diffèrent. Seule, cette option ne relance pas l'oracle. |

Codes de sortie : 0 succès ; 1 diagnostic non nul, ou jours qui diffèrent avec
`--compare-fingerprints` ; 2 exécution impossible (option, copie de Divinum Officium, Perl, code non
nul de Perl, ligne de sortie invalide).

### Fonctionnement

1. `perl/liturgy-oracle.pl --domain horas|missa --from AAAA-MM-JJ --to AAAA-MM-JJ [--propers]` charge
   le code de Divinum Officium comme `officium.pl` ou `missa.pl`, sans CGI ; office et messe dans des
   processus séparés (fonctions de même nom). Pour chaque date, et chaque messe d'une date, l'état de
   `main::` est remis comme dans un processus neuf (`$votive` compris, cache de `setupstring` vidé),
   puis `precedence` et `setsecondcol`. Office : Laudes (`$hora = 'Laudes'`). Messe lue
   (`$solemn = 0`). Les fonctions de Divinum Officium ne sont enveloppées que pour observer. En mode
   `--propers`, `resolve_refs` rend son texte tel quel et `setfont` rend `<<texte>>` : le texte est
   celui d'avant l'affichage.
2. `perl/transfer-tables.pl` rend les 70 tables de transfert de 1960 (35 dates de Pâques, année
   bissextile ou non), lues par `load_transfers`. Les clés parasites `#` des en-têtes sont écartées.
3. `src/liturgy/temporal-substitutions-1960.ts` lit les lignes 1960 de
   `web/www/Tabulae/Tempora/Generale.txt` (filtre de `load_tempora`, sans `\b`). La ligne
   `C05-18=Votive/Coronatio` (clé jamais lue) est écartée et notée.
4. `src/liturgy/run-oracle.ts` lance un processus Perl par (année, sortie), au plus `--jobs` à la
   fois, avec `PERL_HASH_SEED=0` et `PERL_PERTURB_KEYS=0` (Divinum Officium parcourt des hachages
   avec `each`). La sortie est lue en flux ; chaque ligne est validée (`src/liturgy/oracle-line.ts`,
   zod strict), puis écrite dans un fichier `.partial`, renommé quand Perl a fini sans erreur.
5. `src/liturgy/oracle-manifest.ts` écrit le manifeste. Clé de cache : commit de Divinum Officium,
   empreintes de `liturgy-oracle.pl`, `transfer-tables.pl` et `temporal-substitutions-1960.ts`,
   version de Perl, plateforme. Une sortie notée avec la même clé, dont le fichier a encore la même
   empreinte, n'est pas recalculée.
6. `src/liturgy/oracle-fingerprints.ts` écrit les empreintes par unité.

### Sorties (jamais versionnées, jamais en artefact de CI)

| Fichier | Contenu |
|---|---|
| `horas-<année>.jsonl` | Office, une ligne par date : `winner`, `rank`, `rankLine`, `classLabel`, `title`, `color`, `commune`, `communeType`, `week`, `temporal`, `dayOfWeek`, `rule`, `commemorations` (clé de `%cc` et origine, dans l'ordre dit), `error`. |
| `missa-<année>.jsonl` | Messe, une ligne par date et par messe (`massNumber`, `massCount`, `massChoice`) : les mêmes champs, puis `gloria`, `credo`, `preface`, `communicantes` et `hancIgitur` (sections de `Ordo/Prefationes.txt` lues), `dismissal`, `lastGospel`, `coronatio` ; `commemorations` donne l'origine et le code de `setcc`. |
| `propers-<année>.jsonl` | Avec `--propers` : une ligne par date, messe et section (14 sections, de l'introït au dernier Évangile, dont le Communicantes) ; texte d'avant l'affichage et sa source (branche de `getitem` ou de `oratio`, fichier, section). |
| `transfer-tables.json` | Les 70 tables de transfert. |
| `temporal-substitutions-1960.json` | Les 25 remplacements de fichiers du temporal, et la ligne écartée. |
| `oracle-manifest.json` | Clé de cache, années, et pour chaque sortie : empreinte sha256, nombre d'unités, diagnostics (sans la durée). Sans texte. |
| `oracle-line-fingerprints.json` | Empreinte de chaque unité (date, sortie, messe ; les sections d'une messe forment une unité) : 16 premiers caractères du sha256 de ses lignes. Sans texte. |

Les valeurs sont celles de Divinum Officium, brutes : fichiers avec `.txt`, rangs en texte. La
normalisation est l'affaire du comparateur (lot P02).

Diagnostics de chaque sortie annuelle, attendus à 0 : `error-units` (`$error` de Divinum Officium),
`unknown-commemoration-sources`, `unknown-preface-keys`, `unknown-communicantes-keys`,
`unknown-dismissals` (origine ou clé non reconnue), `warning-count` (avertissements de Perl),
`unexpected-stderr-lines` et `transfered-tempora-return`. Ce dernier compte les appels de
`transfered` (`Directorium.pm`, l. 233-290) où le hachage `%transfer` du paquet n'est pas vide : seule
condition pour que la seconde boucle (l. 283-287) rende une clé. C'est une borne haute, exacte à 0.

### Mesures (9 et 10 décembre 2026, Windows, Perl 5.38.2 de Git pour Windows, 12 processus)

- `--from 2020 --to 2050 --propers`, sans cache : 217 s sur une machine sans autre charge (243 et
  297 s quand elle faisait autre chose). 11 323 jours (office), 11 592 messes,
  162 288 sections des propres ; jours 13,2 Mo, propres 111,5 Mo. Diagnostics tous à 0, dont
  `transfered-tempora-return` sur 41 565 appels de `transfered` (office et messe).
- Deux exécutions sans cache : sorties, manifeste et empreintes identiques à l'octet. Une troisième,
  avec le cache : rien recalculé.
- 2026 : les 35 empreintes de contrôle de l'ADR 0008 (annexe) sont retrouvées, après correspondance
  des noms de champs (`class` → `classLabel`, `prefatio` et `prefatioKey` → `preface`,
  `communicantesKey` → `communicantes` ; gagnant des propres sans `.txt`).
- Tables de transfert : 70, 376 lignes. Remplacements du temporal : 25.

Sous Linux, que les sorties soient les mêmes est **supposé** : le premier passage de la CI le dira
(ADR 0008, section 8.9 ; `--compare-fingerprints`).

## Licences

Le code de ce dossier est sous MPL-2.0. `perl/dump-sections.pl`, `perl/liturgy-oracle.pl` et
`perl/transfer-tables.pl` chargent et appellent le code de Divinum Officium (MIT), lu dans la copie,
sans le recopier. `src/liturgy/temporal-substitutions-1960.ts` reproduit le filtre de `load_tempora`
(MIT, avis en tête du fichier). Avis : `THIRD_PARTY_LICENSES.md`.
