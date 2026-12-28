# Sources et droits

Ce document n'est pas un avis juridique. Il dit ce qui a été lu et ce qui reste à établir.

## Règles

- **Aucun texte, audio, image, police ou partition sans droits clairs.**
- Chaque source a une fiche dans `content/sources/<id>.json` : auteurs, édition, lien, licence,
  statut, preuve, fichier numérique, note, relecture (format plus bas).
- **Liste blanche** : seuls les statuts `libre` et `licence_ouverte` entrent dans la base de contenu, qui porte la messe et
  l'office en latin. Tout autre statut, même ajouté plus tard, reste dehors.
- **La bibliothèque admet deux statuts de plus**, `autorisation_accordee` et `retenu_par_nadleycode`. Règle changée par
  Nadleycode, le 27 décembre 2026 ([ADR 0015](decisions/0015-maquette-finale.md), « Textes »).
- Deux bases : publique (publiable) et privée (travail local, jamais diffusée ni versionnée). La
  bibliothèque, qui porte les Bibles et les textes français, est une base à part ([architecture.md](architecture.md), « La bibliothèque »).
- Une numérisation peut avoir ses propres conditions, même si l'œuvre est libre.
- Un accord pour l'app ne vaut pas accord pour le dépôt public : les deux se notent à part.
- En France, la durée des droits est de 70 ans après la mort de l'auteur (CPI, L123-1), ou 70 ans après
  la publication pour une œuvre collective (L123-3).

| Statut | Base de contenu, actifs | Bibliothèque | Sens |
|---|---|---|---|
| `libre` | oui | oui | Domaine public, preuve à l'appui |
| `licence_ouverte` | oui | oui | Licence ouverte (MIT, CC0, CC BY…), preuve à l'appui |
| `autorisation_accordee` | non | oui | Le titulaire a dit oui : la fiche dit qui, quand, et ce que cela couvre |
| `retenu_par_nadleycode` | non | oui | Gardé par Nadleycode : la fiche dit ce qui reste à prouver |
| `a_clarifier` | non | non | Droits incertains |
| `autorisation_requise` | non | non | Accord écrit nécessaire |

Ces valeurs restent en français : la spécification impose les quatre premières connues, les deux autres les suivent.

## Format des fiches

Une fiche par source : `content/sources/<id>.json`, validée par zod (`textSourceSchema` de
`@vigilia/content-schema`). Tous les champs sont obligatoires et non vides, sauf ceux qui sont dits facultatifs. Un champ inconnu
est refusé, les anciens noms français (`nom`, `statut`…) aussi.

| Champ | Contenu |
|---|---|
| `id` | Identifiant, égal au nom du fichier (minuscules, chiffres, tirets). `assets` est réservé au manifeste |
| `name` | Nom lisible |
| `authors` | Liste des auteurs, traducteurs ou projets |
| `edition` | Édition ou version précise (date, commit, volume) |
| `url` | Lien http ou https |
| `license` | Licence ou situation juridique, en clair |
| `rightsStatus` | Statut pour l'**application**. Le changer suffit à retirer la source de la bibliothèque |
| `repositoryRightsStatus` | Facultatif. Statut pour le **dépôt public**, noté à part. Absent : rien de cette source n'est versionné. Contrôlé pour `content/bibliotheque/<id>/` |
| `authorization` | Obligatoire au statut `autorisation_accordee` : `{ "grantedBy": "…", "grantedOn": "AAAA-MM-JJ", "covers": "…" }` |
| `toProve` | Obligatoire au statut `retenu_par_nadleycode` : ce qui reste à prouver ou à demander |
| `proof` | Où et comment le statut a été établi |
| `digitalFile` | Le fichier numérique utilisé (numérisation, OCR, saisie) : qui l'a produit, à quelles conditions, où elles sont écrites |
| `note` | Réserves, contrôles restants |
| `review` | Facultatif. Relecture humaine de la **fiche** : `{ "reviewer": "…", "reviewedOn": "AAAA-MM-JJ" }`. Ce n'est pas la relecture des textes, notée texte par texte dans la base (phase 7) |

`rightsStatus` tient compte de l'œuvre **et** du fichier numérique. La base recopie chaque fiche
retenue dans sa table `sources` ; la vue `text_provenance` la joint à chaque texte
([modele-de-donnees.md](modele-de-donnees.md)).

Manifeste des actifs : `content/sources/assets.json`, `{ "assets": [...] }`, chaque actif avec `path`,
`origin`, `license`, `rightsStatus`, `proof` et `sha256`. Un chemin n'y figure qu'une fois.

## Contrôle automatique : `npm run verifier-droits`

Il échoue (code 1) si :

- une fiche est invalide, incomplète, ou si son `id` diffère du nom du fichier ;
- `content/sources/assets.json` manque, est invalide, ou déclare un fichier absent ;
- un actif déclaré a un statut non publiable, ou son SHA-256 ne correspond plus au fichier ;
- un fichier suivi ou ajoutable par Git :
  - se trouve sous `content/private/`, `content/build/` ou `.cache/` ;
  - est une base SQLite, reconnue à son nom (`.sqlite`, `.sqlite3`, `.db`, `.db3`, `.s3db`, `.sl3` et
    leurs fichiers annexes) ou à son en-tête (`SQLite format 3`), quelle que soit son extension ;
  - se trouve sous `content/` sans être une fiche `content/sources/*.json`, un `README.md` ou un texte de la bibliothèque ;
  - se trouve sous `content/bibliotheque/<id>/` sans être un `.json`, sans fiche valide de ce nom, ou avec une fiche dont
    `repositoryRightsStatus` ne permet pas le dépôt public ;
  - est un média (police, image, audio, vidéo, partition, document : liste `DECLARED_MEDIA_EXTENSIONS`,
    qui compte aussi les formats texte `.abc`, `.mscx`, `.mus`, `.eps`, `.ps`, `.ai`, sans octet nul)
    ou un fichier binaire (octet nul dans ses 8 000 premiers octets), sans déclaration dans `assets.json` ;
- `content/build/public.sqlite` existe et :
  - n'est pas au schéma courant, version 2 (base d'une phase précédente : la reconstruire) ;
  - a un objet de `sqlite_master` (table, index, vue, déclencheur) en plus, en moins ou différent de
    ceux de `CONTENT_DATABASE_SCHEMA_SQL`, SQL comparé aux espaces près (« Reconstruis-la ») : par
    exemple une table ajoutée pleine de français, une vue `text_provenance` remplacée. Au moindre écart,
    les contrôles suivants de la base ne tournent pas ;
  - garde des pages libres (`PRAGMA freelist_count` non nul), où des données supprimées peuvent rester,
    ou des octets après sa dernière page (taille du fichier différente de `page_count` × `page_size`) :
    par exemple une table de français supprimée sans `VACUUM`. « Reconstruis-la » ; les contrôles
    suivants ne tournent pas. La construction finit par `VACUUM` : une base reconstruite n'a ni l'un ni
    l'autre ;
  - a dans `metadata` un nom absent ou inconnu (liste exacte : `CONTENT_METADATA_NAMES`), ou une valeur
    fausse : `schema_version` différent de `user_version`, `database_kind` autre que `public`,
    `languages` ou `text_count` différents de ce que contient `texts`, `divinum_officium_commit`
    différent du commit de `divinum-officium.json` ;
  - contient un texte d'une source non publiable, sans fiche, ou dans une autre langue que le latin
    (colonne `language`) ; ou un remplacement du temporal (`temporal_substitutions`, schéma 2) d'une
    source non publiable ou sans fiche ;
  - garde une fiche différente de celle du dépôt, ou une empreinte du contenu qui ne correspond plus
    (l'empreinte couvre `sources`, `texts`, `calendar_entries` et `temporal_substitutions`) ;
  - contient une ligne visée par une règle d'exclusion de `divinum-officium.json` ;
  - contient un texte latin ou un titre du calendrier déclenché par le contrôle de langue (plus bas),
    sans exception notée ;
  - `divinum-officium.json` ou `language-check-exceptions.json` est illisible, ou une exception ne
    vise aucun texte ni aucun titre de la base ;
- `content/build/bibliotheque.sqlite` existe et :
  - est illisible, ou n'est pas au schéma courant, version 1 ;
  - a une table en plus, en moins ou différente, des pages libres, ou des octets de trop, comme la base publique ;
  - n'a pas le genre `public` dans `metadata` ;
  - contient une Bible ou un document sans source, ou d'une source sans fiche valide ou au statut non admis ;
  - porte pour une Bible ou une source un autre statut que sa fiche ;
  - contient des versets d'une Bible absente de sa table `bibles` ;
- une dépendance npm de `package-lock.json` n'a pas de licence, a une licence illisible, ou n'est sous
  GPL, AGPL ou LGPL sans autre option.

Code 2 : le contrôle n'a pas pu se faire (Git absent, dossier hors d'un dépôt).
Il tourne en local et dans les deux jobs de la CI.

Ce qu'il **ne voit pas** :

- la bibliothèque **déjà copiée dans l'app** (`apps/mobile/assets/content/bibliotheque.db`). Celle de `content/private`
  (`-- --prive`) y est permise, pour un essai : un export fait à ce moment l'embarquerait ([publication.md](publication.md), « Droits ») ;
- la mention d'une licence : il lit le statut de la fiche, pas si l'app montre le nom que la licence demande ;
- le texte de la bibliothèque : ni langue ni empreinte. Sa construction l'a comparé à la source, verset par verset ;
- dans `metadata`, les valeurs de `built_at`, `vigilia_commit` et `divinum_officium_repository` (le nom
  est exigé, la valeur n'est pas contrôlée) ;
- un texte liturgique copié dans un fichier texte ordinaire hors de `content/` (`docs/`, code) ;
- des octets laissés dans l'espace inutilisé d'une page en service de la base (une base retouchée à la
  main pourrait y cacher des données) ;
- un texte non latin trop court pour déclencher le contrôle de langue (moins de 2 mots repères) ;
- un média en texte d'un format absent de la liste (ex. MusicXML enregistré en `.xml`) : la liste ne
  peut pas tout prévoir ;
- les fichiers `LICENSE` des dépendances : il lit seulement la licence déclarée sur npm.

## Contrôle de langue

But : attraper un texte non latin étiqueté `la`. Ce n'est **pas** une preuve de latinité. Code :
`packages/content-builder/src/language-check.ts` (`checkTextLanguage`). Règles : ADR 0007, section 4.4.

1. Le texte est mis en minuscules, sans accents, puis coupé en mots.
2. On compte les occurrences de mots repères : 64 anglais (`the`, `and`, `of`…, `saint`, `feast`) et
   56 français (`le`, `les`, `pour`…, `seigneur`, `eglise`). Les mots qui sont aussi des formes latines
   (`a`, `in`, `est`, `et`, `qui`, `de`, `he`, `une`…) sont écartés des listes.
3. Une liste est déclenchée à partir de 10 repères, ou de 2 repères qui font au moins 10 % des mots.
   Les deux listes : la plus forte (l'anglais à égalité).

Mise en œuvre :

- La construction contrôle chaque texte `la` inséré, et chaque titre du calendrier, et liste ceux qui
  sont déclenchés dans son rapport. Elle n'exclut rien d'elle-même et réussit quand même.
- `verifier-droits` refait le contrôle sur la base publique et échoue sur un texte ou un titre
  déclenché.
- Un texte déclenché se traite ainsi : non latin, on l'exclut dans `divinum-officium.json` (`sections`
  ou `files`) ; latin, on l'ajoute à `language-check-exceptions.json` avec sa raison. **Jamais de
  correction du texte.**
- Un titre du calendrier déclenché se note dans `calendarTitles` de `language-check-exceptions.json`
  (`monthDay`, `position`, `file`, `reason`), ou se soumet au propriétaire. Le schéma n'a pas de règle
  d'exclusion pour le calendrier. **Jamais de correction du titre.** Un seul, noté : `05-26` position 1
  (`Sancti/05-26o`, « S. Eleutherius pope and martyr »), en anglais dans `Tabulae/Kalendaria` ; il
  reste tel quel, et rien ne le montre ([modele-de-donnees.md](modele-de-donnees.md),
  « calendar_entries »).
- Mesuré le 24 décembre 2026 : 36 667 textes contrôlés, 0 déclenché, 0 exception ; 336 titres
  contrôlés, 1 déclenché, 1 exception (36 661 textes le 4 décembre, mêmes résultats). Avant les
  exclusions, sur la base de la phase 0, le même contrôle déclenchait 49 textes, tous en anglais.

## Tri du contenu « latin »

La langue d'un texte vient de son dossier (`Latin` → `la`), pas du texte. L'ADR 0006, option A
(acceptée le 3 décembre 2026), a décidé un tri par règles nommées, dans
`packages/content-builder/divinum-officium.json` (`exclusions`). Chaque règle porte sa raison, et chaque
élément doit écarter au moins une ligne :

- `missa/Ordo/OrdoN` (ordinaire de **1970**) et `missa/Ordo/Ordo67` (variante de 1967) : hors des
  livres de 1962, droits non analysés ;
- les ordinaires d'autres rites (`OrdoA`, `OrdoM`, `OrdoOP`, `OrdoS`) ;
- 60 fichiers `Sancti/MM-JJn` de la version « Rubrics 1960 - 2020 USA » de Divinum Officium ;
- les sections `Comment`, notes de travail en anglais ou en latin ;
- trois sections en anglais : `horas/Sancti/04-23 [Lectio94]`, sa copie bavaroise, et la section `[ ]`
  de `horas/Psalterium/Special/Matutinum Special`.

Résultat : 321 textes de moins dans la base publique (36 982 → 36 661), chacun expliqué par une règle. Les six
gabarits des heures, entrés le 24 décembre 2026, la portent à 36 667 ; aucune règle ne les vise.
Détail et chiffres : [modele-de-donnees.md](modele-de-donnees.md).

## Fiches actuelles

### `do-latin` : Divinum Officium, textes latins

| Champ | Valeur |
|---|---|
| Statut | **`licence_ouverte`, provisoire**, pendant le développement (ADR 0006, option A). Cette décision supposait un dépôt privé ; il est public depuis le 18 décembre 2026 : « État réel », plus bas |
| Auteurs | Équipe du projet Divinum Officium (saisie et adaptation des textes) |
| Édition | Dépôt `DivinumOfficium/divinum-officium`, commit `12159e7156102b5c1aad29c612beab281ea96ec5` : `web/www/missa/Latin`, `web/www/horas/Latin`, `web/www/horas/Ordinarium` (six gabarits des heures, 8 874 octets ; accord du propriétaire le 24 décembre 2026, champ étendu le même jour), `web/www/Tabulae/Kalendaria`, et le fichier `web/www/Tabulae/Tempora/Generale.txt` (réponse du propriétaire à R1, 4 décembre 2026 ; champ étendu au lot P06 de la phase 2, table `temporal_substitutions`) |
| Lien | <https://github.com/DivinumOfficium/divinum-officium> |
| Licence | MIT, Copyright (c) 2026 Divinum Officium |
| Preuve | Fichier `LICENSE` à la racine du dépôt, au commit épinglé |
| Fichier numérique | Fichiers texte du dépôt ; origine des numérisations ci-dessous, conditions à clarifier |
| Relecture de la fiche | Aucune notée |

**Doute sur les numérisations, à lever avant toute publication.** Selon
`web/www/horas/Help/credits.html` (au commit épinglé) :

- le latin vient d'abord d'une numérisation du Bréviaire romain de Ratisbonne (1888), faite par
  l'University of St Michael's College de Toronto ;
- cette numérisation est annoncée pour un usage personnel, éducatif et non commercial ;
- le texte a ensuite été adapté sur des bréviaires de 1943 à 1962 ;
- la Vulgate accentuée a été fournie par l'abbaye Saint-Joseph de Clairval.

Décision du 3 décembre 2026 ([ADR 0006](decisions/0006-divinum-officium-reference-latine.md), acceptée,
option A) : `licence_ouverte` pendant le développement, dans un dépôt privé. Avant toute publication, le
propriétaire écrit aux mainteneurs de Divinum Officium pour clarifier l'état des droits de ces
numérisations. Aucune app ne se publie avant.

**État réel au 23 décembre 2026** :

- le dépôt GitHub est **public** depuis le 18 décembre 2026 : la condition « dépôt privé » n'est plus remplie ;
- aucune base ni aucun corpus n'y est versionné ;
- aucune app n'est publiée ;
- la réponse des mainteneurs est attendue : la fiche n'en note aucune.

Que faire de ce statut ? Question posée au propriétaire, avec deux options :
[ADR 0006](decisions/0006-divinum-officium-reference-latine.md), « Note du 23 décembre 2026 ». D'ici là, la fiche
`do-latin.json` ne change pas. Sa note dit encore « dépôt privé » : elle est recopiée dans la base, et la changer
demande de reconstruire la base.

**Contenu trié.** La base publique ne garde que ce qui passe les règles de tri (section « Tri du contenu
« latin » » plus haut) et le contrôle de langue.

### `do-french` : Divinum Officium, textes français

| Champ | Valeur |
|---|---|
| Statut | **`a_clarifier`** : jamais dans la base publique ni dans le dépôt |
| Auteurs cités | Abbaye du Barroux (propres), Sancta Missa (ordinaire), Introibo.fr (messe, hymnes), Crampon modifié (Nouveau Testament), Fillion (Ancien Testament, psautier), Labergerie 1956 (reste de l'office) |
| Édition | Même commit : `web/www/missa/Francais`, `web/www/horas/Francais` |
| Licence | MIT pour le dépôt, mais les crédits attribuent les textes à des ayants droit distincts |
| Preuve | `credits.html` : les traductions du propre sont « l'œuvre et la propriété » de l'abbaye du Barroux. Les autres sources sont citées sans attribution texte par texte |
| Fichier numérique | Fichiers texte du dépôt, dossiers `Francais` ; origine non indiquée texte par texte |

Seule la base privée `content/private/prive.sqlite` contient ce français, pour le travail local.
Il n'est récupéré que sur demande (`npm run contenu:sources -- --prive`), jamais en CI : il n'entre donc
pas dans le cache de GitHub Actions. Le fichier s'appelait `do-francais.json` en phase 0.

### La bibliothèque : vingt-deux sources

État au 27 décembre 2026. Preuves, éditions et fichiers : la fiche de chacune. « Dépôt » : ses textes sont dans
`content/bibliotheque/`, sinon dans `content/private/bibliotheque/`, que Git ignore.

| Fiche | Œuvre | Statut dans l'app | Dépôt | Ce qui reste à prouver |
|---|---|---|---|---|
| `bible-fillion` | La Sainte Bible, traduction et commentaires de l'abbé Fillion, d'après Scriptura | `licence_ouverte` | oui |  |
| `bible-tours` | La Sainte Bible, dite Grande Bible de Tours, d'après Scriptura | `licence_ouverte` | oui |  |
| `bible-crampon-1894` | La Sainte Bible, traduction du chanoine Crampon, d'après Scriptura | `licence_ouverte` | oui |  |
| `bible-glaire` | La sainte Bible selon la Vulgate, traduction de l'abbé Glaire, notes de l'abbé Vigouroux, d'après Wikisource et Scriptura | `licence_ouverte` | oui |  |
| `chaine-d-or-marc` | La Chaîne d'or sur saint Marc, traduction de l'abbé Péronne | `libre` | oui |  |
| `chaine-d-or-peronne` | La Chaîne d'or sur saint Matthieu, saint Luc et saint Jean, traduction de l'abbé Péronne | `libre` | oui |  |
| `prieres` | Prières en français et en latin | `retenu_par_nadleycode` | oui | Relecture par un prêtre, et l'origine de chaque traduction française. |
| `saints` | Vies de saints et étagère des livres | `retenu_par_nadleycode` | oui | Relecture par un prêtre. |
| `jours` | Nom français des jours, versets et évangiles | `retenu_par_nadleycode` | oui | Relecture par un prêtre, et que les noms de jours repris de l'usage ne doivent rien au site Missel.fr. |
| `chapelets` | Chapelets, pas à pas | `retenu_par_nadleycode` | oui | Relecture par un prêtre, et l'origine de chaque traduction française, dont celle des prières du chapelet de la Miséricorde. |
| `examen` | Examen de conscience | `retenu_par_nadleycode` | oui | Relecture par un prêtre. |
| `lectio` | Plan de lectio divina, d'après Scriptura | `licence_ouverte` | oui |  |
| `eglises-montreal` | Quatre églises de Montréal | `retenu_par_nadleycode` | oui | Relever les heures de la cathédrale et de la basilique sur les sites des deux paroisses, à la place de masstimes.org. |
| `eglises-confessio` | Horaires de Confessio | `licence_ouverte` | oui |  |
| `eglises-localmass` | Horaires de LocalMass | `licence_ouverte` | oui |  |
| `eglises-ember` | Horaires d'Ember | `retenu_par_nadleycode` | oui | D'où vient l'annuaire, et que la mise au domaine public du dépôt le couvre. |
| `bible-vulgate` | Vulgate clémentine | `retenu_par_nadleycode` | non | Un témoignage de seconde main ne suffit pas pour « libre » : retrouver la page du projet, ou écrire à son auteur, puis noter la phrase exacte dans cette fiche. |
| `messe-barroux` | Missel en français, gestes et notes, d'après le missel de l'abbaye du Barroux | `retenu_par_nadleycode` | non | L'accord écrit de l'abbaye Sainte-Madeleine du Barroux et de l'éditeur du missel, ou une traduction neuve faite depuis le latin et relue par un prêtre. |
| `chapelet-documents` | Chapelets et méditations, documents du propriétaire | `retenu_par_nadleycode` | non | L'auteur des méditations et leur source, la traduction des passages, l'édition française du Petit Journal et ses ayants droit ; ou le remplacement de ces textes. |
| `peres-duyck` | La Chaîne d'or sur saint Matthieu, saint Luc et saint Jean, version revue par Charles Duyck | `retenu_par_nadleycode` | non | L'accord de Charles Duyck, ou de ses ayants droit, pour sa révision. |
| `villes-de-france` | Villes de France, pour chercher une église | `retenu_par_nadleycode` | non | D'où vient cette liste. À défaut, la refaire depuis la Base officielle des codes postaux. |
| `fond-de-carte` | Fond de la carte des églises | `licence_ouverte` | non |  |

- **Bibles de Scriptura** : ses mentions légales permettent de reprendre les textes en citant Scriptura et l'édition.
- **Français de la messe** : comparé au missel tiré du site Missel.fr, il en vient presque entièrement, y compris les propres
  des 17 messes du 23 décembre 2026 au 6 janvier 2027. Il reste donc hors du dépôt.
- **La Chaîne d'or** : saint Matthieu, saint Luc et saint Jean sont repris du livre de 1868. La version revue par Charles Duyck
  ne sert que si cette reprise est retirée.
- `bible-crampon` (Néo-Crampon Libre, 2022, CC BY-SA 4.0) ne sert qu'à l'autre construction, `-- --prive`.

### `assets.json` : polices et images de l'app

Chaque actif déclare `path`, `origin`, `license`, `rightsStatus`, `proof` et `sha256`.

| Fichiers | Licence | Statut | Remarque |
|---|---|---|---|
| `NotoSans_*.ttf` (3 graisses) | SIL OFL 1.1 | `licence_ouverte` | Titres et ce qui se touche, depuis la maquette D. Origine et preuve : le manifeste |
| `EBGaramond_*.ttf` (4 fichiers) | SIL OFL 1.1 | `licence_ouverte` | Paquet npm `@expo-google-fonts/eb-garamond` 0.4.3, sans modification ; texte de la licence joint |
| `VigiliaSignes-Regular.ttf` | MPL-2.0 | `licence_ouverte` | La croix ✠, dessin original du projet |
| `gravures/*.webp` (71) | Domaine public (65) ou CC0 1.0 (6) | `libre` | Gravures anciennes, page d'origine de chacune au manifeste. Aucune image faite par IA |
| `icon.png`, `android-icon-foreground.png`, `splash-icon.png` | MPL-2.0 | `licence_ouverte` | La lampe sur son fil, dessin original du projet |

Détails et SHA-256 : `apps/mobile/ASSETS.md`.

## Traductions françaises : situation au 26 décembre 2026

Bibles : étudiées le 25 décembre 2026, ADR [0011](decisions/0011-choix-de-la-bible-francaise.md). Autres lignes : 1er décembre.

Tableau repris de [reflexions-initiales.md](reflexions-initiales.md), section 6. Depuis, des
textes de ce tableau sont dans la bibliothèque : Fillion et Tours (« Fiches actuelles », plus haut). **Chaque source se décide avec le propriétaire
avant tout téléchargement.**

| Texte | Sert à | Situation | Verdict |
|---|---|---|---|
| Fillion (m. 1927) | Bible | Retouche de Sacy (m. 1684), selon sa préface. Les copies numériques ont toutes les mêmes défauts : à corriger sur l'imprimé | Libre ; fichier à corriger |
| Fillion, *Nouveau psautier*, 1917 | Psaumes de l'office | Très proche de Sacy, modifiée | Libre a priori |
| Glaire (m. 1879), édition Vigouroux de 1905 | Bible, par défaut | C'est la « Bible de Vigouroux » : Vigouroux (m. 1915) n'a fait que les notes. Texte complet sur Wikisource (CC BY-SA 4.0) | Libre ; accord attendu pour la licence du site |
| Grande Bible de Tours, 1866 (Bourassé, m. 1872 ; Janvier, m. 1888) | Bible | Texte balisé chez Scriptura, d'après La Porte Latine : aucune licence vue | Libre ; accord écrit à demander pour le fichier |
| Sacy (m. 1684), éditions de 1855 et 1841 | Bible | Texte complet sur Wikisource (CC BY-SA 4.0) | Libre ; accord attendu pour la licence du site |
| Guéranger (m. 1875) et Fromage (m. 1916) | Propres, hymnes | Date de Fromage : une seule source, un blog ; autres continuateurs non vérifiés | Libre a priori, à contrôler |
| Van Caloen (m. 1932), *Missel des fidèles*, 1882 | Propres | Compile aussi Guéranger et Carrières ; ordinaire non littéral | Libre a priori, à contrôler |
| Crampon 1923 (m. 1894) | Bible | Traduite de l'hébreu et du grec. Texte complet sur Wikisource (CC BY-SA 4.0) | Libre ; accord attendu pour la licence du site |
| Crampon 1939, 1952, 1960 | Bible | Réviseurs nommés (Bonsirven, Tricot) : protégées, au plus tard jusqu'en 2042 | Non |
| Crampon modifié (français de DO) | Nouveau Testament | Passage au « vous » à attribuer | À clarifier |
| Labergerie 1934 | Office | Hugueny (m. 1942), collaborateur principal l'abbé Obert, décès inconnu ; psaumes selon l'hébreu | En attente |
| Labergerie 1956 | Office | Libre le 1er janvier 2027 **si** œuvre collective ; aucune numérisation trouvée | En attente |
| Sancta Missa | Ordinaire | Conditions non vérifiées | À remplacer |
| Introibo.fr | Hymnes | Aucune licence trouvée, site réduit à un répertoire | À remplacer |
| Martyrologe français | Martyrologe | Source non identifiée | Ne pas publier |
| Barroux | Propres | « l'œuvre et la propriété » de l'abbaye, selon les crédits | Accord écrit |
| Dom Lefebvre (m. 1966) | Missel | Protégé jusqu'à fin 2036 s'il est l'auteur (déduit, à vérifier) | À étudier |
| Feder | Missel | À traiter comme protégé (non revérifié) | Accord nécessaire |
| AELF | Lectures entendues à la messe | Protégé, lectionnaire actuel (non revérifié) | Option plus tard |
| Nouvelle traduction | Trous, fêtes récentes | Depuis le latin, sans paraphraser, puis relue | Contrôle maximal |

« Libre a priori » n'est pas une preuve : chaque verdict doit être établi, fichier numérique compris,
avant de passer une fiche en `libre`.

## Ajouter une source

1. Demander l'accord du propriétaire : source, taille, licence. Rien n'est téléchargé avant.
2. Écrire `content/sources/<id>.json` avec tous les champs. Mettre `a_clarifier` tant que la preuve manque.
   Pour des textes au format de Divinum Officium, déclarer le corpus dans `corpora` de
   `packages/content-builder/divinum-officium.json` (`languageFolder`, `language`, `sourceId`,
   `includedPaths` si une autre source couvre déjà cette langue, et `languageIndependentFolders` pour un
   dossier hors des dossiers de langue, déclaré dans un seul corpus).
3. Pour un média : l'ajouter à `content/sources/assets.json`, avec son statut et son SHA-256
   (`Get-FileHash <fichier>` dans PowerShell, en minuscules ; `sha256sum` dans Git Bash).
   Pour une Bible ou un texte de la bibliothèque : une ligne dans `packages/content-builder/src/library/library-sources.ts`, et ses
   fichiers dans `content/bibliotheque/<id>/` si la fiche permet le dépôt public, sinon dans `content/private/bibliotheque/<id>/`.
   Forme : `content/bibliotheque/README.md`. Puis `npm run contenu:bibliotheque`.
4. Lancer `npm run verifier-droits`.
5. Mettre à jour ce document et `THIRD_PARTY_LICENSES.md`.

Voir aussi [contribuer.md](contribuer.md), « Proposer ou relire un texte ».

## Mentions

**Bibliothèque** : l'app montre dans « Sources et licences » chaque source qu'elle contient, avec ses auteurs, son édition, sa
licence et son lien, d'après le document `sources` de la base. Rien n'est à recopier à la main. Pour une base sous ODbL, elle
donne aussi l'adresse où prendre la base dérivée : `content/bibliotheque/eglises-*` dans ce dépôt, ou une demande par « issue »
pour le fond de carte. Une Bible sous CC BY-SA porte sa mention avec chaque verset partagé (colonne `credit`).

Textes latins, calendriers et une partie du code du moteur (liste : `THIRD_PARTY_LICENSES.md`) : Divinum Officium,
licence MIT.

> MIT License — Copyright (c) 2026 Divinum Officium
>
> Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated
> documentation files (the "Software"), to deal in the Software without restriction, including without limitation
> the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and
> to permit persons to whom the Software is furnished to do so, subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in all copies or substantial portions of
> the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO
> THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
> AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT,
> TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
> SOFTWARE.
