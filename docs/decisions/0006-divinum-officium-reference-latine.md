# 0006. Divinum Officium comme référence latine

- Date : 2026-12-03
- Statut : **proposée**. En attente du propriétaire : doute de droits (options A et B, plus bas) et
  tri du contenu (anglais, ordinaire de 1970).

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

## Choix proposé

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
- Le moteur Perl sert d'oracle : 31 366 sections identiques sur 31 374 comparables (voir
  [fidelite.md](../fidelite.md)).
- Le commit épinglé rend chaque construction reproductible et comparable.

## Conséquences

- « Exact » veut dire **fidèle à Divinum Officium**, pas encore au livre imprimé. Un échantillon sera
  contrôlé face à un missel et un bréviaire de 1962 désignés par le propriétaire.
- Changer de commit : modifier le fichier, supprimer `.cache/divinum-officium`, relancer
  `contenu:sources`, reconstruire et comparer les chiffres.
- L'outil de comparaison (`tools/reference/`, phase 1) aura peut-être besoin de `web/cgi-bin/horas/` et
  `web/cgi-bin/missa/`, absents de la copie partielle. Les brouillons du prototype n'utilisaient que
  `web/cgi-bin/DivinumOfficium/` (voir [fidelite.md](../fidelite.md)).
- La copie garde GitHub comme source de secours de Git (« promisor remote ») : une commande Git qui lit
  un fichier absent le télécharge sans prévenir. Toujours `git --no-lazy-fetch` dans ce dossier.

## Doute de droits, à trancher par le propriétaire

Selon `web/www/horas/Help/credits.html` au commit épinglé, le latin vient d'abord d'une numérisation du
Bréviaire de Ratisbonne (1888) annoncée pour un usage « personal, educational and fair non-commercial »,
et la Vulgate accentuée a été fournie par l'abbaye Saint-Joseph de Clairval.

- **(A, recommandée)** garder `licence_ouverte` pendant le développement (dépôt privé), et clarifier avant
  toute publication : demander aux mainteneurs de Divinum Officium l'état des droits de ces numérisations.
  Noter alors dans `do-latin.json` qui a décidé, et quand.
- (B) passer `do-latin` en `a_clarifier` dès maintenant : la base publique serait vide et la phase 2
  bloquée.

Tant que ce point n'est pas tranché, **rien n'est publié** et le dépôt reste privé.

## Contenu à trier, à trancher par le propriétaire

Vérifié le 3 décembre 2026 dans `content/build/public.sqlite` : l'import donne la langue d'après le
dossier (`Latin` devient `la`), pas d'après le texte. La base « latine » contient donc aussi :

- 42 sections `Comment` : des notes en anglais de Divinum Officium ;
- des leçons en anglais, par exemple `horas/Sancti/04-23`, section `Lectio94` (« The martyr George… ») ;
- `missa/Ordo/OrdoN` : l'ordinaire de la messe de **1970** (« Ritus initiales », prières eucharistiques),
  hors des livres de 1962, dont les droits ne sont analysés nulle part ;
- `missa/Ordo/Ordo67` : une autre variante de l'ordinaire, postérieure à 1962.

Correction proposée pour la phase 1 :

- **(A, recommandée)** une liste d'exclusions par chemin dans `divinum-officium.json` (au moins
  `missa/Ordo/OrdoN` et `missa/Ordo/Ordo67`), les sections `Comment` exclues de la base publique, et un
  contrôle de contenu dans `verifier-droits` (mots anglais ou français fréquents) en plus de la colonne
  `langue`. Le chiffre de 36 982 textes baissera : le nouveau chiffre sera validé par le propriétaire.
- (B) garder ces textes, mais étiquetés à part (`en`, ou une source distincte) et hors de la base publique.

## Français et CI : appliqué, à valider

Le français n'est plus récupéré par défaut. La CI ne lance que `npm run contenu:sources` (dossiers
publics), vérifie que les dossiers `Francais` sont absents, et sa clé de cache porte le préfixe
`divinum-officium-public-`. Aucun cache n'existait encore : la CI n'a jamais tourné.
