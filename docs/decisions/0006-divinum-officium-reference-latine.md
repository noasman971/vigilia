# 0006. Divinum Officium comme référence latine

- Date : 2026-12-03
- Statut : **acceptée** le 3 décembre 2026, par délégation du propriétaire. Doute de droits : option A.
  Tri du contenu : option A, appliqué en phase 1 ([ADR 0007](0007-schema-definitif-du-contenu.md),
  section 4). Reste au propriétaire : le courrier aux mainteneurs de Divinum Officium, avant toute
  publication ; et la question du dépôt devenu public (« Note du 23 décembre 2026 »).

## Contexte

- Le latin des livres de 1962 est le texte de référence de l'app.
- Il faut la messe, l'office, le psautier, le martyrologe et le calendrier, en latin, complets.
- Il faut aussi un moyen de vérifier le futur moteur du calendrier.

## Options

| Option | Pour | Contre |
|---|---|---|
| **(A) Divinum Officium** | Licence MIT ; presque complet ; calendriers et tables de transfert ; moteur Perl pour comparer | Fidélité au livre imprimé non prouvée ; origine des numérisations à clarifier |
| (B) Saisie depuis un missel et un bréviaire imprimés (OCR) | Fidélité au livre choisi | Travail énorme, relecture ligne à ligne |
| (C) Autres sites | — | Droits non clarifiés |

## Choix

**(A)**, avec une copie reproductible :

- commit épinglé dans `packages/content-builder/divinum-officium.json` :
  `12159e7156102b5c1aad29c612beab281ea96ec5` (1er décembre 2026) ;
- copie superficielle (`--depth=1`) et partielle (`--filter=blob:none`), limitée par sparse-checkout
  aux dossiers utiles, dans `.cache/divinum-officium`, ignoré par Git (`npm run contenu:sources`) ;
- deux jeux de dossiers : **publics** (latin, tables, crédits, moteur Perl, licence), récupérés par
  défaut ; **privés** (`Francais`), récupérés seulement par `npm run contenu:sources -- --prive` ;
- fiche `content/sources/do-latin.json` au statut `licence_ouverte`, **provisoire** ;
- le français du même dépôt reste `a_clarifier`, dans la base privée seulement.

## Raisons

- Seule source libre et presque complète trouvée pour 1962.
- Le moteur Perl sert d'oracle. Mesure de la phase 1 (4 décembre 2026), tous périmètres : 36 197
  sections identiques sur 36 200 comparables, 3 écarts classés (voir [fidelite.md](../fidelite.md)).
  Le 3 décembre, avant les renvois gardés : 36 274 sur 36 277.
- Le commit épinglé rend chaque construction reproductible et comparable.

## Conséquences

- « Exact » veut dire **fidèle à Divinum Officium**, pas encore au livre imprimé. Un échantillon sera
  contrôlé face à un missel et un bréviaire de 1962 désignés par le propriétaire.
- Changer de commit : modifier le fichier, supprimer `.cache/divinum-officium`, relancer
  `contenu:sources`, reconstruire et comparer les chiffres.
- L'outil de comparaison (`tools/reference/`) appelle `web/cgi-bin/DivinumOfficium/`. Les dossiers
  `web/cgi-bin/horas/` et `web/cgi-bin/missa/` (code MIT) ont été ajoutés aux dossiers publics en
  phase 1, pour lire comment Divinum Officium affiche les psaumes et l'ordinaire de la messe.
- La copie garde GitHub comme source de secours de Git (« promisor remote ») : une commande Git qui lit
  un fichier absent le télécharge sans prévenir. Toujours `git --no-lazy-fetch` dans ce dossier.

## Doute de droits (tranché le 3 décembre 2026 : option A)

Selon `web/www/horas/Help/credits.html` au commit épinglé, le latin vient d'abord d'une numérisation du
Bréviaire de Ratisbonne (1888) annoncée pour un usage « personal, educational and fair non-commercial »,
et la Vulgate accentuée a été fournie par l'abbaye Saint-Joseph de Clairval.

- **(A, retenue)** garder `licence_ouverte` pendant le développement (dépôt privé), et clarifier avant
  toute publication : demander aux mainteneurs de Divinum Officium l'état des droits de ces numérisations.
  Noter alors dans `do-latin.json` qui a décidé, et quand.
- (B) passer `do-latin` en `a_clarifier` dès maintenant : la base publique serait vide et la phase 2
  bloquée.

Appliqué : la note de `content/sources/do-latin.json` cite cette décision, et son champ `digitalFile`
décrit les numérisations. Le courrier aux mainteneurs est fait par le propriétaire. Tant que la réponse
n'est pas notée, **rien n'est publié** et le dépôt reste privé.

## Note du 23 décembre 2026 : le dépôt est public

La décision ci-dessus n'est pas réécrite. Elle supposait un dépôt privé : ce n'est plus le cas. État réel :

- le dépôt GitHub est **public** depuis le 18 décembre 2026 (visibilité relue par l'API de GitHub le 23) ;
- aucune base ni aucun corpus n'y est versionné : Git ignore les bases, `content/build/`, `content/private/` et
  `.cache/`, et `verifier-droits` les refuse. Il contient des extraits latins courts, dans des tests et des
  documents ;
- aucune app n'est publiée, aucun build n'existe ;
- la réponse des mainteneurs de Divinum Officium est attendue : `do-latin.json` n'en note aucune.

**Question au propriétaire, non tranchée.** Que devient le statut de `do-latin` en attendant cette réponse ?

| Option | Pour | Contre |
|---|---|---|
| (1) Garder `licence_ouverte`, provisoire, avec un dépôt public | Le dépôt ne distribue ni la base ni le corpus. Le code reste ouvert | La condition « dépôt privé » est abandonnée : il faut l'écrire |
| (2) Repasser le dépôt en privé jusqu'à la réponse | La condition de l'option A est de nouveau remplie, telle quelle | Le code n'est plus visible, et le lien de l'app vers le code source ne s'ouvre plus. La protection de `main` pourrait tomber : elle était refusée à un dépôt privé avec l'offre gratuite (ADR 0007) |

Recommandation, qui ne tranche rien : (1), car la décision protège d'abord la publication des textes, et le dépôt n'en
distribue pas le corpus. Dans les deux cas, aucune app ne se publie avant la réponse des mainteneurs.

**Note du 28 décembre 2026 : des réponses publiques existent déjà.** À la demande du propriétaire, recherche faite dans les tickets et les
discussions de Divinum Officium, avant tout courrier :
- leur page de crédits (`web/www/horas/Help/credits.html`, copie épinglée) dit le code et les données sous licence MIT, les textes
  dans le domaine public « to the best of our knowledge », et aucune permission nécessaire ;
- le directeur du projet l'a écrit aussi en 2020 (ticket `DivinumOfficium/divinum-officium#545`, à une personne qui préparait une
  application hors ligne) et en 2025 (discussion `DivinumOfficium/divinum-officium#4802`) ;
- la même page donne l'origine du latin (« Doute de droits », plus haut) : une numérisation du bréviaire de 1888, annoncée pour un usage
  « personal, educational and fair non-commercial ». Aucune réponse ne revient sur cette condition ;
- le français n'est pas couvert : propre de la messe au Barroux, reste de l'office tiré d'un bréviaire de 1956 (Labergerie).

**Décision du propriétaire, 28 décembre 2026 : ces réponses lui suffisent (« oui ça me suffit pour divinum officium »).** Aucun courrier
n'est envoyé ; `do-latin` garde `licence_ouverte`, dépôt public compris (option 1 ci-dessus). L'app est gratuite : la condition « non
commercial » de la numérisation est respectée. Un usage payant demanderait de reprendre la question. La fidélité au livre imprimé reste à
prouver, c'est un autre point.

`content/sources/do-latin.json` prend cette décision à la prochaine construction de la base : sa note disait « dépôt privé ». La base la recopie, et
`verifier-droits` compare les deux : la changer demande de reconstruire la base.

## Contenu à trier (tranché le 3 décembre 2026 : option A)

Vérifié le 3 décembre 2026 dans la base de la phase 0 : l'import donnait la langue d'après le dossier
(`Latin` devient `la`), pas d'après le texte. La base « latine » contenait donc aussi :

- 42 sections `Comment` : des notes en anglais de Divinum Officium ;
- des leçons en anglais, par exemple `horas/Sancti/04-23`, section `Lectio94` (« The martyr George… ») ;
- `missa/Ordo/OrdoN` : l'ordinaire de la messe de **1970** (« Ritus initiales », prières eucharistiques),
  hors des livres de 1962, dont les droits ne sont analysés nulle part ;
- `missa/Ordo/Ordo67` : une autre variante de l'ordinaire, postérieure à 1962.

Options :

- **(A, retenue)** une liste d'exclusions par chemin dans `divinum-officium.json` (au moins
  `missa/Ordo/OrdoN` et `missa/Ordo/Ordo67`), les sections `Comment` exclues de la base publique, et un
  contrôle de contenu dans `verifier-droits` (mots anglais ou français fréquents) en plus de la colonne
  de langue. Le nouveau nombre de textes est accepté s'il s'explique exactement par les exclusions.
- (B) garder ces textes, mais étiquetés à part (`en`, ou une source distincte) et hors de la base publique.

Appliqué en phase 1 (détail : [ADR 0007](0007-schema-definitif-du-contenu.md), section 4) :

- exclusions par fichier : `OrdoN` et `Ordo67`, mais aussi les ordinaires d'autres rites (`OrdoA`,
  `OrdoM`, `OrdoOP`, `OrdoS`) et 60 fichiers `Sancti/MM-JJn` de la version « Rubrics 1960 - 2020 USA » :
  au-delà du minimum, pour la même raison, choix documenté ;
- sections `Comment` exclues, et trois sections en anglais (`horas/Sancti/04-23 [Lectio94]`, sa copie
  bavaroise, la section `[ ]` de `Matutinum Special`) ;
- contrôle de langue dans la construction et dans `verifier-droits` : 0 texte déclenché.

**Nouveau nombre** : 36 661 textes latins dans la base publique, au lieu de 36 982. Les 321 textes en
moins s'expliquent exactement : 277 par fichier (6 `Ordo*`, 271 `n`), 41 `Comment`, 3 sections. Chaque
élément de règle écarte au moins une ligne, sinon la construction échoue. Vérifié par
`npm run contenu:non-regression` face à la base de la phase 0 : 0 texte manquant, ajouté ou changé
(avant la correction des substitutions, voir [fidelite.md](../fidelite.md)). Les textes dépendant du
jour passent de 205 à 200 ; le calendrier ne change pas. Ensuite, les renvois gardés les portent à 284,
puis à 292, puis à 304 (ADR 0007, « Application »).

## Français et CI (appliqué, accepté)

Le français n'est plus récupéré par défaut. La CI ne lance que `npm run contenu:sources` (dossiers
publics), vérifie que les dossiers `Francais` sont absents, et sa clé de cache porte le préfixe
`divinum-officium-public-`. Vérifié sur GitHub : la CI de la phase 0 a passé ainsi.
