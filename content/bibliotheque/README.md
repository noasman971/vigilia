# Textes de la bibliothèque

Les textes que l'app ajoute au latin de la messe et de l'office : Bibles, commentaires, prières, saints, chapelets, églises.
Décidé par Nadleycode, le 27 décembre 2026 (`docs/decisions/0015-maquette-finale.md`).

- **Un dossier par source.** Il porte le nom de sa fiche : `bible-fillion/` a pour fiche `content/sources/bible-fillion.json`, qui
  dit l'auteur, l'édition, la licence, la preuve, et ce qui reste à prouver.
- **Un fichier par livre ou par sujet**, en JSON lisible. `npm run contenu:bibliotheque` les assemble dans
  `content/build/bibliotheque.sqlite`.
- **Retirer une source de l'app** : mettre `a_clarifier` à la ligne `rightsStatus` de sa fiche, puis relancer la commande.
- **Textes qui ne sont pas ici** : la Vulgate, le français de la messe, les méditations des mystères, la liste des villes de France
  et le fond de carte. Ils se rangent de la même façon dans `content/private/bibliotheque/`, que Git ignore.

## Forme d'un fichier

| Clé | Ce qu'elle contient |
| --- | --- |
| `bible` | Nom, langue et mention d'une Bible |
| `verses` | Un livre : `{ chapitre : { verset : texte } }`. « ¶ » à la fin d'un verset : un alinéa finit là |
| `documents` | Des documents entiers, par nom : `commentary/fillion/gn/1` |
| `parts` | La part d'un document que plusieurs sources font ensemble |

## Bases sous ODbL

`eglises-localmass/` et `eglises-confessio/` sont des bases dérivées, sous licence ODbL 1.0
(https://opendatacommons.org/licenses/odbl/1-0/) : les reprendre demande de nommer leurs sources et de garder la même licence. Le
fond de carte, trop lourd pour Git (45 Mo), est sous la même licence : le demander par une « issue » de ce dépôt.
`bible-glaire/` est sous CC BY-SA 4.0.
