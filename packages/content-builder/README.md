# @vigilia/content-builder

Construit la base de contenu à partir de Divinum Officium, la bibliothèque (Bibles, commentaires, prières, églises), et contrôle
les droits. Node seulement.
Schéma, tri du contenu et contrôle de langue : `docs/decisions/0007-schema-definitif-du-contenu.md`.

## Commandes (à la racine du dépôt)

| Commande | Effet |
|---|---|
| `npm run contenu` | Reconstruction en une commande : récupère la copie si besoin, puis construit `content/build/public.sqlite` et affiche le rapport. |
| `npm run contenu -- --prive` | Le même avec le français, pour `content/private/prive.sqlite`. Jamais en CI. |
| `npm run contenu:sources` | Récupère les dossiers publics de Divinum Officium dans `.cache/divinum-officium`, au commit épinglé. Complète une copie à qui manque un dossier, sans rien supprimer. Ne fait rien si la copie est prête. |
| `npm run contenu:sources -- --prive` | Ajoute le français (droits non clarifiés), pour la base privée. Jamais en CI. |
| `npm run contenu:construire` | Produit `content/build/public.sqlite` (publiable) et `content/build/public-report.json`. Ne télécharge jamais. |
| `npm run contenu:construire -- --prive` | Produit `content/private/prive.sqlite` et `prive-report.json` : avec le français aux droits non clarifiés. **Jamais diffusée ni versionnée.** |
| `npm run contenu:bibliotheque` | Produit `content/build/bibliotheque.sqlite`, et `livres.sqlite` pour les livres à lire : les sources de `content/bibliotheque` et de `content/private/bibliotheque` au statut publiable. Dit ce qui manque et ce qui reste dehors. Dans un clone et en CI : les textes du dépôt seulement. Ne télécharge jamais. |
| `npm run contenu:bibliotheque -- --prive` | Produit les mêmes dans `content/private` : toutes les sources, et les textes du propriétaire (`content/private/bibles`, `chapelets`). **Jamais diffusée ni versionnée.** |
| `npm run contenu:eglises` | Refait les relevés de Confessio et d'OpenStreetMap dans `content/private/bibliotheque` (réseau). Règles : `docs/eglises.md`. |
| `npm run contenu:dioceses` | Refait les limites des diocèses et la liste des évêques dans `content/private/bibliotheque`, puis compare à Wikidata (réseau). Règles : `docs/dioceses.md`. |
| `npm run contenu:livres` | Va chercher les livres à lire dans Wikisource, les découpe en chapitres et les écrit dans `content/private/bibliotheque` (réseau). Règles : `docs/livres.md`. |
| `npm run test:contenu` | Teste la base publique (`test-content/`). Échoue si elle n'est pas construite. |
| `npm run verifier-droits` | Contrôle les fiches, les actifs, les fichiers versionnables, la base publique (droits, schéma, empreinte, exclusions, langue), la bibliothèque publique (droits, schéma) et les licences des dépendances. |
| `npm run contenu:non-regression` | Compare la base publique à `.cache/reference/public-phase-0.sqlite`, texte par texte. En local seulement. Outil dans `tools/reference`. |
| `npm run contenu:comparer` | Compare les textes latins de la base au moteur Perl de Divinum Officium. Outil dans `tools/reference`. |
| `npm test` | Tests unitaires : sans base ni réseau. |

Codes de sortie : 0 succès ; 1 échec, message en français. `verifier-droits`,
`contenu:non-regression` et `contenu:comparer` rendent 2 si le contrôle est impossible.

`.cache/`, `content/build/` et `content/private/` sont ignorés par Git.

## Configuration : `divinum-officium.json`

Validée par zod (`divinumOfficiumConfigSchema`). Un champ inconnu ou un doublon arrête tout.

- `repositoryUrl` : dépôt cloné.
- `commit` : commit épinglé. Pour le changer : modifier ce champ, supprimer `.cache/divinum-officium`,
  relancer `npm run contenu`, puis comparer les chiffres.
- `publicSparseCheckoutPaths` : motifs sparse-checkout « no-cone » toujours récupérés (dossiers latins,
  `horas/Ordinarium`, `horas/Help`, `Tabulae`, moteur Perl, `LICENSE`, `README.md`, et le code Perl MIT de
  `web/cgi-bin/horas/` et `web/cgi-bin/missa/`, lu par `tools/reference`).
- `privateSparseCheckoutPaths` : le français, récupéré seulement avec `-- --prive`.
- `corpora` : corpus lus, dans l'ordre. `languageFolder` (dossier de Divinum Officium), `language`
  (code écrit dans la base), `sourceId` (fiche de `content/sources/`). Deux corpus peuvent avoir la
  même langue ; une fiche ne sert qu'à un corpus. `includedPaths`, facultatif, limite un corpus à
  certains fichiers. `languageIndependentFolders`, facultatif : dossiers « domaine/dossier » hors des
  dossiers de langue (`horas/Ordinarium`, les six gabarits des heures). Chaque fichier entre brut, en
  `__preamble`, conditions gardées. Un tel dossier n'appartient qu'à un corpus : le latin.
- `calendarSourceId` : fiche du calendrier et des remplacements du temporal (`Generale.txt`). Elle
  doit être retenue par la construction.
- `includedFolders` : dossiers lus dans `missa` et `horas`.
- `exclusions` : tri du contenu, chaque règle avec sa raison.
  - `files` : fichiers entiers (`missa/Ordo/OrdoN`) ;
  - `sectionNames` : sections exclues partout, par leur nom exact (`Comment`) ;
  - `sections` : une section d'un fichier, toutes variantes comprises.

Les exclusions valent pour toutes les bases et tous les corpus. Priorité du compte : `file`, puis
`sectionName`, puis `section`. **Chaque élément doit retirer au moins une ligne**, sinon la
construction échoue (« Exclusion sans effet : … »). Une exclusion retire une ligne, pas un contenu :
un fichier exclu reste lisible par les renvois `@`.

Téléchargement, dans un dossier absent : `git init`, `git sparse-checkout set --no-cone <dossiers>`,
`git fetch --depth=1 --filter=blob:none origin <commit>`, puis `git checkout --detach <commit>`. Ni
l'historique, ni les autres langues. Copie au bon commit mais incomplète (dossier public ajouté à la
configuration, ou français pour `--prive`) : `git sparse-checkout add`. Le script s'arrête et dit quoi
faire, sans rien supprimer, si la copie est à un autre commit ou si `git status` y voit un changement.

Git introuvable dans le PATH (état `gitNotFound` de `describeCacheProblem`) : le message dit d'installer
Git (2.44 ou plus) ou de l'ajouter au PATH, et de **ne pas** supprimer `.cache/divinum-officium`, qui
n'est pas en cause. Le téléchargement donne le même conseil. Seul un dépôt vraiment illisible
(`notARepository`) fait conseiller la suppression.

**Piège : téléchargements implicites.** La copie garde GitHub comme « promisor remote ». Une commande
Git qui lit un fichier absent de la copie (`git ls-files --eol`, `git show`, `git log -p`…) le
télécharge sans prévenir. Le code passe `GIT_NO_LAZY_FETCH=1` à ses lectures ; à la main, toujours
`git --no-lazy-fetch …` dans `.cache/divinum-officium`.

## Construction

- `src/divinum-officium-corpus.ts` lit les fichiers (héritages, renvois, substitutions, conditions de
  1960). Sa logique est celle du prototype, sauf :
  - les substitutions des renvois (3 décembre 2026). Elles suivent la sémantique de Perl
    (`get_loadtime_inclusion`, `do_inclusion_substitutions`) : saut de ligne final gardé, `$` et `^` de
    Perl, `\w` Unicode, `\l` et `\U` dans le remplacement, ligne suivante collée si une substitution ôte
    le saut de ligne. Un motif non pris en charge est refusé et noté au rapport. Leur code est dans le
    moteur depuis la phase 2 (`@vigilia/liturgy-engine`, `src/text/perl-substitution.ts`, lot P03) :
    `applySubstitutions` appelle `applyInclusionSubstitutions` ;
  - les renvois gardés (4 décembre 2026, plus bas) : `keepRawSection`, `keepRawInclusion`,
    `isDayDependentInclusion`, `isChangedByPaschalCommon`, `expandOutsideTarget`,
    `isResolvedByGetrefs`, `isOratioBuiltByGetrefs`. 188 textes latins changés face à la base d'avant
    les renvois gardés (`0820722c…`) ;
  - les renvois de domaine (phase 2, lot P04, ADR 0008, section 4.5, point 2) :
    `isDomainDependentInclusion`. Un renvoi d'un texte de l'office que la messe lit (commun `C\d`,
    fichier absent de `missa`) est gardé quand la messe lit le fichier visé dans `missa` avec un autre
    texte (ou un texte dépendant du jour) ; le moteur le résoudra dans le domaine du lecteur ;
  - les héritages de domaine (relecture de P04) : `listSections` cherche chaque parent (« @Parent ») depuis
    le domaine demandé, comme `setupstring($calledlang, …)` ; `findDomainDependentParent` garde une section
    héritée que la messe hérite d'un autre texte, sous la forme « @Parent:Section ». Limites (sections
    que seule la messe hérite, ou seul l'office) : `docs/modele-de-donnees.md` ;
  - les lignes échappées (lot P04, point 3) : `finishStoredText` remet un « ~ » (`escapeFixedText` du
    moteur, `src/text/escapes.ts`) devant chaque ligne qu'une passe des conditions changerait, dans un
    texte déjà traité pour 1960 qu'un renvoi gardé rend dépendant du jour ; jamais dans un `__preamble`.

  Écarts trouvés par `tools/reference` : `docs/fidelite.md`.
- `src/content-database-builder.ts` écrit la base au schéma courant (version 2) de
  `@vigilia/content-schema` : sources, textes, calendrier, remplacements du temporal, puis
  métadonnées (commits, langues, nombre de textes, empreinte du contenu). Une seule transaction ; en
  cas d'erreur, la base est supprimée.
- `src/temporal-substitutions.ts` (lot P06 de la phase 2) lit `web/www/Tabulae/Tempora/Generale.txt`
  comme `load_tempora` de Divinum Officium (code MIT porté, avis en tête du fichier) et écrit les 25
  lignes de 1960 dans `temporal_substitutions`, sous la fiche du calendrier. Une clé jamais lue par
  Divinum Officium (`C05-18`) est écartée et notée au rapport (`temporalSubstitutions`). La
  construction s'arrête sur un cas que le schéma 2 ne porte pas (clé `MM-JJ`, « ~ », valeur hors du
  temporal), ou sur un fichier lu sans texte latin dans l'un des deux domaines. Même algorithme que
  la lecture de l'oracle (`tools/reference`), écrit deux fois ; leur fidélité à `load_tempora` est
  testée par `npm run test:oracle` (Perl de Divinum Officium).
- Les sources viennent des fiches `content/sources/*.json`. Une fiche invalide arrête la construction.
  Base publique : seules les fiches `libre` ou `licence_ouverte` y entrent.
- Contrôle de langue (`src/language-check.ts`) : chaque texte `la` est comparé à 64 mots repères
  anglais et 56 français. Les textes déclenchés figurent au rapport ; la construction n'exclut rien
  d'elle-même. C'est `verifier-droits` qui échoue.
- Rapport : `public-report.json` ou `prive-report.json`, à côté de la base. Chiffres par corpus,
  exclusions par règle et par élément, remplacements du temporal (nombre et lignes écartées), renvois
  introuvables, renvois et héritages de domaine
  (`domainReferences`, « domaine/fichier [section] -> Fichier:Section », au lieu où le renvoi est
  écrit ; notés sur toutes les sections résolues, textes exclus compris, comme les renvois
  introuvables), textes déclenchés.

Chiffres au commit `12159e71` de Divinum Officium (base publique et calendrier : vérifiés le
24 décembre 2026, avec les six gabarits des heures ; base privée : le 10 décembre 2026, après le lot P06) :

| Base | Textes | Exclus |
|---|---|---|
| Publique, `la` | 36 667, dont 471 dépendant du jour, 11 avec la marque `⟦manquant` | 321 : 277 par fichier, 41 `Comment`, 3 sections |
| Privée, `fr` | 19 730, dont 55 dépendant du jour, 28 avec la marque `⟦manquant` | 161 : 160 par fichier, 1 section |
| Calendrier | 336 lignes, 280 valeurs de `month_day` (279 jours et `01-00`, fête sans date fixe) | 0 |
| Remplacements du temporal | 25 lignes de `temporal_substitutions`, dans chaque base | 1 ligne écartée (`C05-18`, jamais lue par Divinum Officium) |

0 texte et 1 titre du calendrier déclenchés par le contrôle de langue (le titre est noté dans
`calendarTitles`), 0 substitution refusée. `domainReferences` : 158 en latin (18 renvois écrits,
140 héritages, dont 2 dans un fichier exclu), 2 en français. Empreinte du contenu de la base publique :
`sha256:d29ade9c…` (`836bc43e…` avant les gabarits des heures, `07b7dc18…` avant P06, `042250aa…` avant la relecture de P04, `1f7470f6…` avant
P04) ; base privée : `sha256:1259399a…` (`de6664db…` avant P06). Chiffres courants :
`docs/modele-de-donnees.md`.

Un texte dépendant du jour garde ses renvois non développés (`@Fichier:Section[:substitutions]`) quand
la cible dépend elle-même du jour : variantes, lignes conditionnelles, commun pascal. Un renvoi écrit
après une condition (`(feria 2) @:Feria2 Ant 2`) reste tel quel, comme chez Divinum Officium. Deux
exceptions : une cible hors des dossiers lus (`SanctiM/`) est développée si elle tient en une ligne
fixe et non vide (« _ » seul compte comme vide) ; dans une section `Commemoratio…` de l'office, un
renvoi que `getrefs` traite à l'affichage, écrit avec ou sans son fichier (`@:X` vise le fichier de
la section), est gardé sans marque : vers `Octava` ou `Commemoratio` (résolu par `getrefs`), ou vers un objet
`…Oratio…` d'un fichier existant (`getrefs` y écrit antienne, verset, `$Oremus` et oraison). Un renvoi
de domaine est gardé aussi, et une section héritée que la messe hérite d'un autre texte devient
« @Parent:Section » : le texte dépend alors du domaine du lecteur (`is_day_dependent = 1`, « dépend du
contexte »). Dans un tel texte, les lignes déjà traitées qui commencent par une parenthèse ou par « ~ »
sont échappées par un « ~ », que `processConditionalLines` ôte. Détail : `docs/modele-de-donnees.md`.

## La bibliothèque : `src/library/`

Seconde base, à part du latin. Conception : `docs/architecture.md`, « La bibliothèque » ; schéma et forme des fichiers :
`docs/modele-de-donnees.md` ; droits : `docs/sources-et-droits.md`, ADR 0011, 0012 et 0016.

Textes, dans `content/private/`, ignoré par Git, sauf les sources admises dans le dépôt, dans `content/bibliotheque/<id>/`
(`isVersioned`, `library-sources.ts` ; ADR 0016, note du 28 décembre 2026) :

| Dossier | Fichiers | Entre dans |
|---|---|---|
| `bibliotheque/<id>/` | Un dossier par source, qui porte le nom de sa fiche | la publique si la fiche est publiable, et la privée |
| `bibles/` | `livres.json` (livres et chapitres), `b0.json` à `b10.json` (versets) | la privée, si aucune autre source ne donne la même Bible |
| `chapelets/` | `documents.json` (les cinq documents du propriétaire), `prieres.json` (signe de croix, Notre Père) | la privée : document `rosary` |

| Module | Rôle |
|---|---|
| `assemble-library.ts`, `library-assembly.ts` | La commande, et la construction, une seule pour les deux versions : choisir les sources selon leur fiche, écrire, relire, dire les comptes |
| `library-sources.ts` | Le catalogue : chaque source, ce qu'elle apporte, sa mention, et si ses textes sont admis dans le dépôt |
| `versioned-texts.ts` | Les textes admis dans le dépôt, pour `verifier-droits` : la liste blanche, et une fiche publiable pour chacun |
| `library-files.ts` | Lecture des fichiers d'une source, validée par zod |
| `bible-books.json` | Les 73 livres, dans l'ordre de la Vulgate |
| `church-emails.ts` | Ôte les adresses électroniques des documents `churches/…`, quelle que soit la source |
| `stored-sources.ts` | Le document `sources` : ce que la base garde de chaque fiche |
| `owner-texts.ts` | Les textes du propriétaire, mis sous la même forme. Version privée seulement |
| `library-catalogue.ts` | Ses quatre Bibles : nom, rang, mention, fiche |
| `bible-sources.ts` | Lecture des fichiers de ses Bibles, validée par zod |
| `glued-words.ts` | Les seuls endroits où un blanc est remis entre deux mots collés, et la liste de ceux qui restent |
| `word-documents.ts`, `typography.ts`, `rosary-*.ts` | De ses documents au JSON du chapelet : seule la typographie change |
| `library-database.ts` | Écriture dans un fichier provisoire, en une transaction, puis renommage |
| `library-check.ts`, `rosary-check.ts` | Relecture de ses textes dans la base, face à leurs fichiers |
| `library-rights.ts` | `checkPublicLibrary`, pour `verifier-droits` |

- **Publique** : une source n'y entre que si sa fiche est `libre` ou `licence_ouverte`. Les textes des autres ne sont pas même
  ouverts. Les textes du propriétaire n'y entrent jamais, quel que soit leur statut.
- **Textes absents** : la commande les nomme et continue. Des textes sans fiche restent dehors, et elle le dit. Un dossier que le
  catalogue ne connaît pas arrête tout.
- **Rien n'est perdu ni changé** : chaque verset des Bibles du propriétaire est relu et comparé à sa source ; à la première
  différence, la commande échoue et l'ancien fichier reste en place. Les autres Bibles sont recopiées telles quelles et comptées.
- **Annuaires d'églises** : leurs adresses électroniques sont ôtées, dans les deux bibliothèques ; les fichiers de
  `content/private/` ne changent pas. Numéros de téléphone et noms de prêtres restent : au propriétaire d'en décider.
- Mêmes sources, mêmes octets.
- **Ajouter une source** : sa fiche dans `content/sources/`, une ligne dans `library-sources.ts`, ses fichiers dans
  `content/private/bibliotheque/<id>/`. Accord du propriétaire d'abord, comme pour toute source. Pour l'admettre dans le dépôt :
  `content/bibliotheque/README.md`. Une source présente dans les deux dossiers arrête la construction.

Mesures : `docs/modele-de-donnees.md`, « La bibliothèque ».

## Contrôle des droits : `src/verify-rights.ts`

Échoue (code 1, problèmes listés en français) si :

- une fiche de `content/sources/*.json` est invalide, incomplète, ou si son `id` diffère du nom du fichier ;
- `content/sources/assets.json` manque, est invalide, ou déclare un fichier absent ;
- un actif déclaré a un statut non publiable, ou son SHA-256 ne correspond plus au fichier ;
- un fichier suivi ou ajoutable par Git (`git ls-files --cached --others --exclude-standard`) :
  - se trouve sous `content/private/`, `content/build/` ou `.cache/` ;
  - est une base : par son nom (`.sqlite`, `.sqlite3`, `.db`, `.db3`, `.s3db`, `.sl3` et leurs fichiers
    annexes) ou par son en-tête (`SQLite format 3`) ;
  - se trouve sous `content/` sans être une fiche `content/sources/*.json`, un `README.md`, ou un `.json` (ou `LICENCE.md`) d'une
    source admise de `content/bibliotheque/` ;
  - est un média (`DECLARED_MEDIA_EXTENSIONS` de `@vigilia/content-schema`) ou un fichier binaire
    (octet nul dans les 8 000 premiers octets), absent de `assets.json` ;
- une source de `content/bibliotheque/` n'a pas de fiche valide, ou sa fiche n'est pas publiable ;
- `content/build/public.sqlite` existe et :
  - n'est pas au schéma courant (version 2) ;
  - a un objet de `sqlite_master` (table, index, vue, déclencheur) en plus, en moins ou différent de
    ceux d'une base vide créée par `CONTENT_DATABASE_SCHEMA_SQL` ;
  - garde des pages libres (`PRAGMA freelist_count`) ou des octets après sa dernière page (taille du
    fichier différente de `page_count` × `page_size`) ;
  - a une `metadata` incomplète, avec un nom inconnu, ou fausse (`schema_version`, `database_kind` =
    `public`, `languages`, `text_count`, `divinum_officium_commit`) ;
  - contient un texte d'une source non publiable (selon sa fiche ou selon la base), sans fiche, ou dans
    une autre langue que le latin ; ou un remplacement du temporal d'une source non publiable ou sans
    fiche ;
  - garde une fiche différente de celle du dépôt, ou une empreinte du contenu qui ne correspond plus ;
  - contient une ligne visée par une règle d'exclusion ;
  - contient un texte latin ou un titre du calendrier déclenché par le contrôle de langue, hors des
    exceptions de `language-check-exceptions.json` (`exceptions` pour les textes, `calendarTitles` pour
    les titres ; une exception qui ne vise rien est aussi un problème) ;
- `content/build/bibliotheque.sqlite` ou `livres.sqlite` existe et : est illisible, d'un autre schéma, ou garde des pages libres ou des octets de trop
  (`src/database-layout.ts`, commun à toutes les bases) ; n'est pas du genre `public` ; a une Bible, une
  source ou un document sans fiche publiable, une source citée autrement que sa fiche, ou des versets d'une Bible inconnue. La copie de
  l'app (`apps/mobile/assets/content/bibliotheque.db`, `livres.db`) n'est **pas** contrôlée ;
- `package-lock.json` existe et un paquet n'a pas de licence, a une licence illisible, ou n'est sous
  GPL, AGPL ou LGPL sans autre option (`src/dependency-licenses.ts`).

Code 2 : le contrôle n'a pas pu se faire (Git absent, dossier hors d'un dépôt).

## Non-régression et fidélité : `tools/reference`

Les scripts `contenu:non-regression` et `contenu:comparer` sont dans `tools/reference`
(`@vigilia/reference-comparison`, voir son README). Ce paquet en fournit les briques :
`compareContentDatabases` (`src/content-database-comparison.ts`) compare deux bases (schéma 0 de la
phase 0, schéma 1 ou schéma 2) par la clé `(domain, file, section, variantCondition, language)`. Un
texte de la référence absent du candidat doit être expliqué par une règle d'exclusion ; sinon il est
`missing`. Les textes communs doivent être identiques octet pour octet. Les remplacements du temporal
sont comparés quand la référence en a (schéma 2) ; face à une référence plus ancienne, ceux du
candidat sont seulement comptés.

## API

`src/index.ts` expose les briques des scripts, pour les outils de comparaison (`tools/reference`) :
`buildContentDatabase`, `buildRepositoryContent`, `DivinumOfficiumCorpus`, `matchExclusionRule`,
`listExclusionElements`, `checkTextLanguage`, `computeContentFingerprint`, `compareContentDatabases`,
`readComparableDatabase`, `selectTemporalSubstitutions`, `readTemporalSubstitutions`,
`insertTemporalSubstitutions`, `readDivinumOfficiumConfig`, `ensureDivinumOfficiumCache`, `verifyRights`,
`resolveContentPaths`, `checkDependencyLicenses`, et leurs types.

```ts
import { verifyRights } from '@vigilia/content-builder';

const { problems } = verifyRights('/chemin/du/depot');
```

## Tests

- `test/` (`npm test`) : schéma SQLite en mémoire, lecture des fichiers, exclusions, contrôle de
  langue, empreinte, construction sur une mini-copie, comparaison, contrôles de droits, licences des
  dépendances et copie de Divinum Officium. Dépôts jetables dans le dossier temporaire du système ;
  téléchargement testé depuis un dépôt local (`file://`), sans réseau. Le téléchargement réel depuis
  GitHub n'est testé que par le job « Contenu » de la CI.
- `test-content/` (`npm run test:contenu`, 17 tests) : base publique construite (chiffres,
  métadonnées, empreinte, aucune ligne exclue, aucun texte déclenché, renvois gardés et leurs cibles,
  renvois hors de la base ôtés en 1960, messe du 7 octobre, liste figée des renvois et héritages de
  domaine, lignes échappées de `Quad6-6 [Prelude]`).

Nombres au 23 décembre 2026 : 203 tests dans `test/` (`npm run test -w @vigilia/content-builder`).
