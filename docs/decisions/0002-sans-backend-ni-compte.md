# 0002. Sans backend ni compte

- Date : 2026-12-03
- Statut : acceptée

## Contexte

- La pratique religieuse est une donnée sensible (RGPD, article 9).
- L'app doit marcher hors ligne, y compris dans une église sans réseau.
- Elle est portée par une association financée par des dons : les coûts fixes doivent rester faibles.

## Options

| Option | Pour | Contre |
|---|---|---|
| (A) Aucun backend, aucun compte | Rien à protéger côté serveur ; hors ligne naturel ; coût nul | Pas de synchronisation entre appareils ; pas de statistiques |
| (B) Backend minimal avec comptes (synchronisation) | Confort | Données sensibles sur un serveur, RGPD lourd, coût, panne possible |
| (C) Services tiers (Supabase, RevenueCat…) | Rapide à brancher | Données chez un tiers ; RevenueCat inutile sans achat |

## Choix

**(A)** : aucun compte, aucun backend, aucune télémétrie, aucun traceur.

## Raisons

- Aucune donnée personnelle ne quitte le téléphone : le risque disparaît au lieu d'être géré.
- Le hors-ligne devient le cas normal.
- Rien à héberger ni à maintenir.

## Conséquences

- Pas de synchronisation : sauvegarde par **export et import d'un fichier local**, sans le carnet de
  confession par défaut.
- Pas de statistiques d'usage. Le journal d'erreurs reste local, partagé seulement si l'utilisateur le décide.
- Le contenu se met à jour avec l'app : la base est remplacée à chaque version.
- Le réseau ne sert qu'au fond de carte, aux audios à la demande (fichiers statiques), aux liens externes
  et aux mises à jour.
- Dons : simple lien HelloAsso ouvert dans le navigateur.
- État en phase 0 : l'app n'a aucun service externe (ni `expo-updates`, ni projet EAS). Voir
  [vie-privee.md](../vie-privee.md).
