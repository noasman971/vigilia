# Diocèse et évêque du lieu

Au canon, le prêtre nomme le pape et l'évêque du lieu. L'app trouve le diocèse où l'on est, et y met le nom de son évêque. Demande du
propriétaire, 29 décembre 2026 : la France d'abord, outre-mer compris. Code : `apps/mobile/src/dioceses/`, écran
`src/screens/settings/diocese-screen.tsx`, commande `packages/content-builder/src/dioceses/`.

## Règles

- **La position ne quitte jamais le téléphone**, et n'est pas gardée : l'app ne garde que le diocèse (`dioceseId`).
- **Un nom saisi à la main l'emporte**, même à moitié écrit. L'app ne cherche alors plus la position.
- **Un évêque nommé ne gouverne pas encore.** On ne le nomme qu'en possession de son siège : `from` donne le jour, si une date est annoncée.
- **Un siège vacant garde « N. »**, comme tout cas que le propriétaire n'a pas tranché.
- **Un prénom latin n'entre dans l'app qu'une fois relu** par une personne qui sait le latin. D'ici là, le latin garde « N. » ; le
  français dit le prénom tout de suite, « notre Évêque, Benoît ».
- **Hors des diocèses connus** (étranger, Monaco, Mayotte, pleine mer) : personne, « N. ».

Quel évêque nommer : celui du diocèse où la messe se célèbre (*Ritus servandus*, VIII, 2), pas celui du diocèse du prêtre.

## Dans l'app

| Moment | L'app |
|---|---|
| Première ouverture d'une messe | dit pourquoi, puis demande la position, une fois. « Non merci » arrête la recherche |
| Position permise | la relit à l'ouverture d'une messe ou au retour sur elle, au plus toutes les trente minutes |
| Refusée | ne redemande plus d'elle-même. « Selon ma position », dans Réglages, « Diocèse », peut la redemander |
| Diocèse choisi dans la liste | le garde, et ne cherche plus. « Selon ma position » reprend |
| Pas de réponse du téléphone | garde le dernier diocèse, et cherche encore au prochain retour à la messe |
| Hors des diocèses connus | ôte le diocèse trouvé par la position ; un diocèse choisi dans la liste reste |

Sans les deux documents (un clone, la CI), l'app est comme avant : « N. », et Réglages n'a pas la ligne « Diocèse ».

**Recherche** (`find-diocese.ts`) : un point est dans un diocèse si une demi-droite coupe ses limites un nombre impair de fois. Un quai ou
un petit port tombe parfois juste dehors, car le trait est simplifié : à moins de 150 m d'une limite, le point va au diocèse le plus proche.
Monaco touche Nice de partout, et ne lui est jamais rattaché.

## Refaire les données : `npm run contenu:dioceses`

La commande écrit deux documents dans `content/private/bibliotheque/` (hors de Git), remplit l'édition des deux fiches, puis compare nos
évêques à ceux de Wikidata. Elle dit les différences et ne change jamais la table. Relancer ensuite `npm run contenu:bibliotheque`, puis
`npm run contenu:app`.

| Document | Fiche | Origine | Licence |
|---|---|---|---|
| `dioceses/limits` | `dioceses-openstreetmap` | Relations d'OpenStreetMap, par Overpass, simplifiées à cent mètres près | ODbL 1.0 |
| `dioceses/bishops` | `eveques` | `bishops.json`, tenu à la main | CC0 1.0 |

- Le relevé des limites reste dans `.cache/dioceses/limites.json` (79 Mo). L'effacer pour en demander un neuf.
- Mesuré le 29 décembre 2026 : 101 diocèses, 455 Ko de limites, 12 Ko d'évêques. La bibliothèque publique y gagne 467 Ko.
- Évreux et l'outre-mer n'ont pas de relation de diocèse : l'app prend le territoire civil.
- Une ligne partagée par deux diocèses n'est écrite qu'une fois : la simplification ne fait ni trou ni chevauchement.
- **Connu, pas encore corrigé** : dans OpenStreetMap, huit petites zones (109 km² en tout) sont dans deux diocèses à la fois, et deux ne sont
  dans aucun (Origny-le-Roux et Suré, dans l'Orne ; Tournon-Saint-Pierre, en Indre-et-Loire). L'app y nomme le premier des deux par ordre
  alphabétique, ou personne.
- Deux relations qui se recouvrent s'annulent, point par point. Saint-Pierre-et-Miquelon n'a donc pas la sienne : la relation de La Rochelle
  a déjà ses îles.

## La table des évêques : `bishops.json`

À contrôler **avant chaque version** : neuf ou dix sièges changent par an.

1. Lancer `npm run contenu:dioceses`, et lire les différences avec Wikidata.
2. Pour chacune, trouver la **prise de possession** (site du diocèse, Conférence des évêques), pas la seule nomination. Wikidata mêle les deux.
3. Changer la ligne du siège. Une date à venir va dans `from` ; un siège vacant devient `{ "nobody": "la raison" }`.
4. Prénom latin : l'accusatif se lit dans les *Acta Apostolicae Sedis*, à la nomination, numéro et page (`source`). Pas encore paru : `latin: null`.
   Ne jamais le déduire : « Susitino » y devient « Iustinum », « Didier » « Desiderium ».
5. Un mot nouveau entre dans `latinNames`, avec son ablatif, l'endroit où il se lit (`attested`) et `review: null`.
6. Mettre `checkedOn` au jour du contrôle.

**Relire un prénom latin.** Remplacer `review: null` par `{ "by": "Prénom Nom", "on": "2027-01-15" }`. Le nom de la personne sera public :
lui demander son accord. Un prénom composé attend que chacun de ses mots soit relu.

### État au 29 décembre 2026

- 97 évêques en place, contrôlés sur le guide de la Conférence des évêques, sur GCatholic et sur les bulletins du Saint-Siège de l'année.
- **À venir** : Saint-Étienne, Stéphane Duteurtre, installation annoncée le 20 février 2027. À confirmer ce jour-là.
- **Vacants** : Langres, Wallis-et-Futuna.
- 96 accusatifs relevés aux *Acta*. Manquent les deux nommés de l'automne : Martial Bernard (Soissons) et Stéphane Duteurtre.
- 45 mots latins, chacun avec un ablatif lu dans un livre. Un second contrôle, fait à part le même jour, a retrouvé les passages et confirme
  44 mots ; « Pascal » a deux ablatifs attestés. Contrôles de l'agent : **aucun mot n'est encore relu par une personne.**

Quatre formes à regarder de près :

| Accusatif | Question |
|---|---|
| Paschalem (cinq évêques) | « Paschali », comme le bréviaire romain (pape Pascal Ier), ou « Paschale », comme les *Acta* récents ? |
| Michaëlem (Évry) | Les *Acta* impriment le tréma. « Michaële », ou « Michaele » comme dans les livres liturgiques ? |
| Dominicum (Créteil) | L'annonce de 2021 imprime « Emmanuelem », une coquille sans doute. Celles de 2015 et de 2025 ont « Dominicum », pris ici |
| Theodoricum (Perpignan-Elne) | L'annonce de 2008 a « Theodericum », celle du siège actuel « Theodoricum », pris ici |

## Questions au propriétaire

1. **La Rochelle.** Mgr Colomb a le titre, sans le gouvernement depuis juin 2023. Mgr Bozo, coadjuteur, gouverne depuis le 19 octobre 2025.
   Lequel nommer ? En attendant, « N. ».
2. **Siège vacant.** Le *Ritus servandus* dit d'omettre ces mots si l'évêque est mort. Et après une démission ou un départ ? En attendant, « N. ».
3. **Administrateur apostolique, vicaire apostolique** (Mayotte) : se nomment-ils au canon ? En attendant, « N. ». Mayotte n'est pas dans la liste.

Non réglé : Ugine est dans le diocèse de Chambéry selon OpenStreetMap, dans celui d'Annecy selon Wikipédia. L'app suit OpenStreetMap.

**Pas dans la liste** : diocèse aux Armées, Mission de France, éparchies et ordinariat orientaux, qui ne suivent pas le lieu.
**Pas essayé** : un vrai téléphone, la durée de la recherche sous Hermes (0,5 ms sous Node, 5 ms sans compilation, `--jitless`).
