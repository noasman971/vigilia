# 0017. Partitions : du GABC au SVG avec exsurge-ts

- Date : 2026-12-24
- Statut : **proposée**. La dépendance `exsurge-ts` attend l'accord du propriétaire (merge de la PR).
- Numérotée 0010 dans la première version de la PR ; 0017 depuis le 29 décembre 2026, les numéros 0010 à 0016 étant pris.

## Contexte

- La spécification demande des partitions en SVG, converties à la construction depuis le GABC, et lisibles
  sur un petit écran (phase 9). L'app les affichera avec `react-native-svg`.
- Le GABC est un format texte : les syllabes, et entre parenthèses les notes.
- Le SVG doit suivre le thème clair ou sombre, et ne contenir ni script ni adresse extérieure.
- Une note perdue sans bruit serait une faute contre le livre. La conversion doit donc se vérifier.

## Options

Lu sur npm et GitHub le 24 décembre 2026.

| Outil | Licence | Entretien | Verdict |
|---|---|---|---|
| **(A) `exsurge-ts` 2.8.7** | MIT ; neumes anciens à part, sous OFL-1.1 | 20 versions depuis octobre 2026, la dernière le 20 novembre ; une personne surtout ; suite de tests avec dessins de référence | **Retenu** : lit le GABC, rend du SVG dans Node sans navigateur, aucune dépendance |
| (B) `exsurge` (d'origine) | MIT | Arrêté en 2017 | Ancêtre de (A) |
| (C) `@vagdur/exsurge` 1.29.4 | MIT | Août 2026, une personne | Même famille que (A), moins récent |
| (D) Gregorio | GPL-3.0, polices avec exception | Très actif, la référence du domaine | Demande TeX Live ; rend un PDF, à convertir. Trop lourd pour la CI |
| (E) `tonus` 0.19.1 | PolyForm Noncommercial | Très actif | **Écarté** : usage commercial interdit, et embarque un corpus de chants |
| (F) `@testneumz/nabc-lib` | ISC | Novembre 2024 ; pas de dépôt indiqué | Écarté : outils de construction livrés en dépendances |
| (G) `@aretino-chant/core` | MPL-2.0 | Actif | Écarté : autre format que le GABC |
| (H) `verovio` | LGPL-3.0 | Très actif | Écarté : fait pour un autre format (MEI) ; notre contrôle des droits refuse la LGPL |
| (I) Écrire le nôtre | MPL-2.0 | Nous | Écarté : des centaines de règles de dessin et de coupure de ligne |

## Choix

**(A)**, en version exacte, dans un paquet neuf `@vigilia/chant-engraver`. L'outil sert à la construction :
aucun code d'exsurge n'entre dans l'app. Les **tracés des notes**, eux, sont dans les SVG : l'avis MIT
d'exsurge devra être cité dans les crédits.

Le paquet ne fait pas confiance à l'outil. Mesuré le 24 décembre 2026 :

| Ce que fait exsurge 2.8.7 | Ce que fait le paquet |
|---|---|
| `(c4) do(c re(d)` : la syllabe « re » disparaît sans erreur | Lecteur strict : parenthèse manquante, conversion refusée |
| Un signe inconnu (`cq`) est ignoré sans erreur | Liste des signes admis, essayés un par un ; le reste est refusé |
| `<sp>V/</sp>` (verset) devient « V. » avec la police de texte | Refusé pour l'instant |
| Une syllabe trop longue sort de la page | Refusé : « ne tient pas dans une largeur de… » |
| Le bas des lettres de la dernière ligne est coupé | Hauteur augmentée |
| Feuille de style dans le SVG, noir et blanc figés | Attributs simples, `currentColor`, notes creuses vraiment percées |

Après le dessin, le paquet **compare les notes et le texte** à ceux de la partition, dans l'ordre. Un écart
arrête la construction. Un attribut ou un élément nouveau rendu par une autre version d'exsurge aussi.

## Conséquences

- Une largeur donne un SVG. Pour plusieurs écrans : plusieurs largeurs, ou un SVG étroit agrandi par l'app.
- Les paroles restent du texte : il faut construire avec **la police que l'app affiche**.
- Aucun chant n'est dans le dépôt. Les tests se servent d'une gamme écrite pour eux, qui n'est pas un chant.
- Avant de livrer un chant : une fiche de source et une déclaration dans `content/sources/`, comme pour tout
  média. Le lien entre la commande et ces fiches se fera avec le premier chant accepté.

## Vérifié, supposé, pas testé

- **Vérifié** : la gamme à 320 et 700 de large, en clair et en sombre, dans un navigateur ; police
  EB Garamond de la PR 12 ; conversion refusée dans chaque cas du tableau ; `verifier-droits` accepte la
  licence.
- **Vérifié** : le fichier des tracés d'exsurge porte l'avis MIT de son auteur, Fr. Matthew Spencer.
  **Supposé** : les tracés ajoutés depuis par d'autres sont sous la même licence, comme le dit le projet.
- **Supposé** : `react-native-svg` rend `use`, `currentColor` et `fill-rule` comme le navigateur.
- **Pas testé** : l'affichage dans l'app, une vraie partition, l'avis d'un chantre sur la qualité du dessin.
  Le crénage de la police (lettres rapprochées) n'est pas compté dans les largeurs.

## Si l'outil n'est plus entretenu

La version est figée et le code est sous MIT : on peut la garder. Changer d'outil ne touche que
`src/score-layout.ts` et `src/svg-writer.ts`.
