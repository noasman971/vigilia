# 0003. SQLite embarqué et liste blanche des droits

- Date : 2026-12-03
- Statut : acceptée

## Contexte

- Des dizaines de milliers de textes (36 982 en latin), lus hors ligne, avec recherche.
- Les droits varient d'une source à l'autre ; une partie du français n'est pas publiable.
- Il faut pouvoir travailler sur les textes non publiables sans risquer de les diffuser.

## Options

| Option | Pour | Contre |
|---|---|---|
| (A) Base SQLite préremplie en lecture seule, embarquée | Hors ligne, requêtes rapides, recherche FTS5 | Taille de l'app ; base remplacée à chaque version |
| (B) Fichiers JSON embarqués | Simple | Recherche et jointures à coder ; mémoire |
| (C) Contenu téléchargé au premier lancement | App plus légère | Réseau obligatoire, serveur à tenir |

Pour les droits :

| Option | Pour | Contre |
|---|---|---|
| (1) Liste blanche de statuts publiables | Un statut nouveau ou oublié reste dehors | Il faut une fiche pour tout |
| (2) Liste noire de statuts interdits | Moins de fiches | Un oubli fait publier un texte |

## Choix

**(A) et (1).**

- Deux bases, même schéma :
  - `content/build/public.sqlite` : seulement les sources `libre` ou `licence_ouverte`, en latin pour l'instant ;
  - `content/private/prive.sqlite` : tout, pour le travail local, **jamais diffusée ni versionnée**.
- Une fiche JSON par source dans `content/sources/`, validée par zod.
- `npm run verifier-droits` échoue au moindre écart, en local et en CI.
- Aucune base n'est versionnée : `.gitignore`, `verifier-droits` et un contrôle de la CI.

## Raisons

- Hors ligne et rapide.
- La liste blanche rend l'erreur de publication difficile : il faut une preuve écrite pour entrer.
- Remplacer une traduction ne demande aucun changement de code : seulement une fiche et une reconstruction.

## Conséquences

- L'index FTS5 est créé par l'app au premier lancement : `node:sqlite` de Node 22.14 n'a pas FTS5
  (vérifié : « no such module: fts5 »).
- Les données de l'utilisateur vont dans une **seconde base**, jamais dans la base de contenu.
- La base embarquée est remplacée à chaque version et vérifiée par empreinte (phase 3, à venir).
- Chaque média versionné (image, police, audio, partition) doit être déclaré dans
  `content/sources/assets.json` (`actifs.json` jusqu'à la phase 1).
- Le schéma de la phase 0 était celui du prototype. Le schéma définitif (version 1) est en place depuis
  la phase 1 : [ADR 0007](0007-schema-definitif-du-contenu.md), [modele-de-donnees.md](../modele-de-donnees.md).
