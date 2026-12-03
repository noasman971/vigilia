# Fidélité des textes

Ce document dit ce qui a été comparé, à quoi, et les écarts restants.

« Fidèle » veut dire ici **fidèle à Divinum Officium**, pas encore au livre imprimé de 1962.

## Mesure du 1er décembre 2026 (prototype)

Comparaison des textes produits par le prototype `socle-liturgique` avec ceux du moteur Perl de
Divinum Officium, version « Rubrics 1960 », sur les **propres et les communs**, aux espaces près.

| Mesure | Nombre |
|---|---|
| Sections comparables | 31 374 |
| Sections identiques | **31 366** |
| Écarts | 8 : 6 dans des propres locaux, 2 de mise en forme |
| Sections dépendant du jour, non comparées | 144 |
| Sections écartées (renvois non résolus par le moteur Perl dans le test) | 79 |
| Renvois introuvables | 21, aucun dans les fichiers du calendrier de 1960 selon les tests |

- Les 8 écarts ne sont pas listés un par un dans ce document. Les brouillons de comparaison sont
  conservés en local (voir plus bas) : les relancer permettra de les relister.
- Le commit de Divinum Officium utilisé n'a pas été noté. Les chiffres d'import du prototype sont
  identiques à ceux du commit épinglé `12159e71` (1er décembre 2026). **À vérifier** en refaisant la mesure.
- 144 sections non comparées et 205 textes dépendant du jour dans la base : les périmètres diffèrent
  (propres et communs d'un côté, toute la base de l'autre). Explication **déduite**, à confirmer.

## Ce que cela ne prouve pas

- La fidélité au **livre imprimé** de 1962 : missel et bréviaire de référence encore à désigner.
- Les 144 sections dépendant du jour et les 79 écartées.
- Le **psautier**, le **martyrologe**, l'**ordinaire** : non comparés.
- Le **français** : non comparé, et hors de la base publique.

## Contrôles en place en phase 0

| Contrôle | Où | Ce qu'il vérifie |
|---|---|---|
| Reprise du prototype | Fait une fois, le 3 décembre 2026 | Base reconstruite par le monorepo comparée ligne à ligne à celle du prototype, même copie de Divinum Officium : 0 écart dans `textes` et `calendrier`, identifiants compris |
| `npm run test:contenu` | `packages/content-builder/test-contenu/` | 36 982 textes latins, 205 dépendant du jour, 280 jours ; aucun texte français ni non publiable ; introït du 7 octobre ; aucun renvoi cassé dans les fêtes du calendrier |
| `npm run verifier-droits` | `packages/content-builder/src/verifier-droits.ts` | Droits, pas fidélité |

## Outil de comparaison : à recréer en phase 1

Les brouillons de comparaison du prototype existent encore, **en local seulement, non versionnés** :
`.cache/brouillons/` (ignoré par Git), datés du 1er décembre 2026.

| Fichier | Rôle (d'après une lecture rapide) |
|---|---|
| `dump.pl` | Fait résoudre chaque fichier latin (communs, propres du sanctoral et du temporal) par `setupstring` de `web/cgi-bin/DivinumOfficium/SetupString.pl`, version « Rubrics 1960 », et écrit une ligne par section |
| `cmp.py` | Compare cette sortie aux textes de la base, aux espaces près, et compte les écarts |
| `cov.py`, `cov2.py` | Mesures de couverture : sections réellement remplies, part du français pour les fêtes du calendrier de 1960 |
| `fix.py`, `fix2.py` | Retouches ponctuelles du code du prototype, déjà appliquées |

Ils ne sont ni relus ni testés dans le monorepo. En phase 1, ils serviront de point de départ à
`tools/reference/`, versionné et relançable, écrit en TypeScript ou en Perl selon ce qui sera validé.

Prévu :

- Moteur Perl de Divinum Officium, avec le Perl de Git pour Windows (5.38 sur la machine de développement).
- Copie au commit épinglé. `dump.pl` n'a besoin que de `web/cgi-bin/DivinumOfficium/`, déjà dans la
  copie. Pour comparer le calendrier et la messe d'un jour (phase 2), le moteur complet
  (`web/cgi-bin/horas/`, `web/cgi-bin/missa/`) sera sans doute nécessaire : **à vérifier**, puis à
  ajouter aux dossiers publics de `packages/content-builder/divinum-officium.json`.
- Relister les 8 écarts de la mesure du 1er décembre.
- Comparaison étendue au psautier, au martyrologe et à l'ordinaire.
- Chaque écart **classé** : bug chez nous, bug chez eux, choix documenté.
- Résultats et date de mesure notés ici.

## À venir

- Phase 2 : calendrier et messe comparés jour par jour de **2020 à 2050** (voir [calendrier.md](calendrier.md)).
- Contrôle humain d'un échantillon face à un missel et un bréviaire de 1962 désignés par le propriétaire.
