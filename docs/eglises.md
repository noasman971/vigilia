# Églises

Où se confesser, et où est la messe traditionnelle. Écrans : `apps/mobile/src/screens/churches/`. Logique pure :
`apps/mobile/src/churches/`. Données : la bibliothèque (hors de Git), refaites par `npm run contenu:eglises`.

## Règles

- **La position ne quitte jamais le téléphone.** Les églises y sont déjà : rien n'est demandé « autour » d'un lieu.
- **Aucun lieu supposé.** Sans position ni ville choisie, l'app demande une ville. Elle ne part d'aucune ville par défaut.
- **Aucun lieu de la FSSPX dans l'app** : ni carte, ni liste, ni recherche, ni proposition (propriétaire, 28 décembre 2026 ;
  [ADR 0016](decisions/0016-le-melange-des-deux-versions.md)). Tri par règle, quel que soit le relevé : « Lieux écartés ».
- **Un horaire ne se devine pas.** Une phrase qu'on ne sait pas lire en entier reste une phrase, ou se tait.
- **Une heure dit ce qu'elle est.** « Confession : » précède chaque heure, sauf sous un titre qui le dit déjà ; seule sous le nom
  d'une église, elle passerait pour celle d'une messe. La date du relevé l'accompagne.
- **Une église sans horaire connu se montre aussi**, avec « Heures de confession à demander sur place ».
- **Aucune église ajoutée ni ôtée à la main** : tout tri est une règle, avec son test.

## D'où viennent les églises

| Relevé | Quoi | Licence | Fiche |
|---|---|---|---|
| Confessio | Toutes les églises de France ; confessions lues sur les sites des paroisses | ODbL 1.0 | `eglises-confessio.json` |
| OpenStreetMap | Lieux de la messe traditionnelle | ODbL 1.0 | `eglises-openstreetmap.json` |
| LocalMass | États-Unis | ODbL 1.0 | `eglises-localmass.json` |
| Ember | Monde | voir sa fiche | `eglises-ember.json` |
| À la main | Montréal | voir sa fiche | `eglises-montreal.json` |
| Sites des paroisses | Monde : églises dont aucun annuaire ne connaît les confessions (« Lues sur les sites des paroisses ») | voir sa fiche | `eglises-paroisses.json` |

Chaque relevé reste à part, avec sa licence. Une église présente dans deux relevés se montre une fois ; sa fiche mène à l'autre.

À l'assemblage de la bibliothèque, les adresses électroniques des annuaires sont ôtées, quelle que soit la source
(`packages/content-builder/src/library/church-emails.ts`) ; l'app les ôte aussi des horaires reçus en direct
(`confessio-answer.ts`). Les numéros de téléphone et les noms de prêtres restent : au propriétaire d'en décider.

Pas employés, faute de licence ouverte : **Tradiz**, La Porte Latine, le Latin Mass Directory. Les licences que l'app Tradiz
affiche sont celles des logiciels dont elle est faite, pas celle de sa liste d'églises. S'en servir demande l'accord écrit de
ses auteurs.

## Lues sur les sites des paroisses

Outil : `tools/parish-times`, avec son [README](../tools/parish-times/README.md). Dans l'app : `parish-times.ts`, source `p`.

```
annuaire d'Ember + OpenStreetMap ──► églises sans confession connue, et leur site
   sites des paroisses, bulletins PDF, annuaires des diocèses ──► lecture en dix langues ──► chaque mot est compris ?
       oui ──► l'horaire, son jour et sa page          non ──► la page seulement
```

- **Aucune relecture avant de sortir** (décision du 30 décembre 2026) : le doute se règle par une règle, pas par une personne. Après,
  chacun peut signaler une erreur depuis la fiche de l'église, et la correction part le lendemain.
- **Un horaire sort seul** si tous les mots autour de lui sont connus, si la page parle d'une seule église, si aucune autre page du site
  ne le contredit, et s'il a été revu depuis moins de trente jours. Une date, une saison, une exception, « sur rendez-vous » seul, une
  actualité : l'app donne le lien.
- **Un site de plusieurs églises** : chacune par sa page, ou par son nom dans le titre ou la phrase. Sur le site d'un diocèse, seule la
  page de l'église compte, et elle doit dire sa ville ; trouvée par son nom dans l'annuaire, elle doit dire aussi sa rue.
- **Rang** : après le relevé à la main et Confessio, avant les annuaires. Sans heure, après eux.
- **Chaque jour**, `.github/workflows/horaires.yml` refait la tournée et remplace un fichier à adresse fixe, sur GitHub. L'app le
  demande une fois par jour, à l'ouverture de « Où se confesser ». Il n'a ni nom ni adresse d'église : une église nouvelle attend le
  relevé suivant de la bibliothèque. **Éteint** tant que le propriétaire n'a pas créé la variable `HORAIRES_CONTACT`.
- **Seulement dans l'app d'essai** : la liste des noms et adresses vient d'Ember (`a_clarifier`).

Première tournée, 30 et 31 décembre 2026 : 14 700 sites utiles à visiter, sur 97 928 églises sans confession connue. 2 237 églises
en sortent, dans 52 pays : 275 avec un horaire, 1 962 avec la page qui l'annonce. Les 285 horaires d'un passage presque final ont été
relus un par un face au texte lu ; huit étaient faux ou douteux, et chaque cause est devenue une règle, avec son test. Ce que disent les
sites, lui, n'a pas été vérifié auprès des paroisses. Un site sur sept ne répond plus. Le reste ne parle pas de confession, ou pas
lisiblement ; et 68 655 églises n'ont aucun site connu.

**« Signaler une erreur d'horaire »** (`report-times.tsx`) : sur la fiche des églises que nous pouvons corriger, `p`, `e`, `i` et `m`.
Confessio, LocalMass et OpenStreetMap gardent leur propre lien. L'adresse qui reçoit les courriels est à un seul endroit,
`apps/mobile/src/report/report-address.ts`, avec le « Signaler une erreur » des feuilles « Source ». **Elle reste à choisir** : d'ici là,
les boutons le disent et n'ouvrent rien.

## Refaire les données : `npm run contenu:eglises`

Code : `packages/content-builder/src/churches/`. Aucune option. Une requête à la fois, avec une pause ; un refus (429, 5xx,
coupure) attend de plus en plus longtemps, puis arrête la commande. Chaque réponse est gardée 24 h dans `.cache/eglises/` :
relancée, la commande continue où elle en était. L'app se nomme « vigilia-content-builder », sans nom ni adresse.

Écrit dans `content/private/bibliotheque/` :

| Document | Fichier | Contenu |
|---|---|---|
| `churches/confessio` | `eglises-confessio/eglises.json` | Églises qui ont un horaire ou dont la communauté se lit, phrases, créneaux à venir |
| `churches/c-towns` | le même | Communes de France, d'après les adresses de Confessio, pour le champ de ville |
| `churches/c<n>` | `eglises-confessio/sans-horaire.json` | Les autres églises, par morceaux de France : 700 au plus dans chacun (`quiet-tiles.ts`) |
| `churches/c-index` | le même | Cadre de chaque morceau, et point de chaque église |
| `churches/c-names` | le même | Leurs noms et communes, pour la recherche |
| `churches/openstreetmap` | `eglises-openstreetmap/eglises.json` | Lieux de la messe traditionnelle |

La commande écrit aussi l'édition des deux fiches de `content/sources/` (date et nombres, `sheet-edition.ts`) : la fiche et les
données disent la même chose. Elle s'arrête si une fiche n'a pas de ligne `edition`.

Ensuite, pour l'essai : `npm run contenu:bibliotheque -- --prive`, puis `npm run contenu:app -- --prive`. Pour la version publique :
les deux mêmes commandes sans `-- --prive` ; si l'app a déjà la bibliothèque privée, `npm run contenu:app -- --publique`.

Relevé du 28 décembre 2026 : 36 783 églises de Confessio, dont 1 215 avec un horaire (6 472 créneaux à venir) et 35 568 sans, en
64 morceaux ; 34 lieux d'OpenStreetMap, dans 8 pays sur les 54 demandés.

| Communauté | Monde | France |
|---|---|---|
| Fraternité Saint-Pierre (FSSP) | 22 | 10 |
| Institut du Christ-Roi (ICRSP) | 10 | 2 |
| Institut du Bon-Pasteur (IBP) | 2 | 2 |
| Laissés dehors : communauté non nommée | 19 | |
| Écartés : FSSPX et ses amis (« Lieux écartés ») | 317 | |

**Ce n'est pas toute la liste** : OpenStreetMap ne sait que ce que ses contributeurs y ont écrit. Beaucoup d'églises où cette
messe est dite le dimanche n'y ont aucune étiquette. Le remède est de les compléter dans OpenStreetMap, puis de relancer.
Avec LocalMass, Confessio et le relevé de Montréal, le filtre « Messe traditionnelle » en réunit 133.

## Messes traditionnelles

Règles dans `traditional-places.ts`, dans cet ordre :

1. Lieu de culte (`amenity=place_of_worship`) **catholique romain**. Écartés : autres confessions, vieux-catholiques, Palmar de
   Troya, Fraternité Saint-Pie V, CMRI, sédévacantistes déclarés, et un lieu dont `not:denomination` nie qu'il soit catholique
   romain. Un lieu seulement « chrétien » doit nommer sa communauté.
2. **Communauté** nommée par l'exploitant, le nom, la description, l'adresse du site ou l'identifiant Wikidata.
3. Sinon, des mots qui disent cette messe : « tridentin », « forme extraordinaire », « missel de 1962 »… « 1962 » seul ne
   suffit pas : c'est souvent l'année du bâtiment. Rien ne dit alors à qui est le lieu : il **reste dehors**, et la commande
   les compte. Il peut être de la FSSPX, ou d'une communauté séparée de Rome.

Dans l'app, `communities.ts` lit aussi la communauté dans le nom ou le site d'une église des autres relevés (« (FSSP) »,
« icrsp-… »). LocalMass dit souvent cette messe sans dire par qui : 80 de ses paroisses portent « communauté non indiquée ».
Aucune n'est reconnue comme un lieu de la FSSPX. La fiche d'OpenStreetMap se joint à une autre à moins de 40 m, ou de 90 m avec un mot commun : plus loin, une
paroisse voisine passerait pour la chapelle.

`service_times` n'est montré que si toute l'étiquette se lit (`service-times.ts`), sous « Offices annoncés ». Sinon la fiche dit
de demander les heures sur place.

Filtre **« Messe traditionnelle »** : la vue s'élargit jusqu'aux premiers lieux ; la liste les donne tous, même sans heure
connue. Avec un jour choisi, seulement ceux qui ont une heure ce jour-là.

## Lieux écartés

Aucun lieu de la FSSPX, ni des communautés qui se disent ses amies, n'entre dans l'app. Deux étapes :

- **À l'extraction** (`isListed`, `traditional-places.ts`) : ces lieux d'OpenStreetMap n'ont ni nom ni adresse dans le relevé. Il
  n'en garde que le point, dans `f`.
- **Dans l'app** (`excluded-places.ts`), pour chaque église de chaque relevé, et pour les horaires reçus en direct : écartée si son
  nom, son site ou son indication nomme la FSSPX, ou si elle est à moins de 40 m d'un de ces points. Un annuaire ne dit pas
  toujours à qui est une chapelle. « Saint-Pie X » seul ne suffit pas : c'est le nom de bien des paroisses.
  Un relevé d'avant cette règle, qui les nommait encore, est trié de même.

Mesuré le 28 décembre 2026 sur les 86 380 églises des autres relevés : quinze écartées. Douze d'Ember, six par leur nom et six par
leur lieu ; trois de Confessio, par leur lieu ; aucune de LocalMass. Les paroisses voisines, à 70 m et plus, restent.

Limites : une chapelle de la FSSPX que ni son annuaire ni OpenStreetMap ne nomme ne peut pas être reconnue. Vue de très loin, la
carte compte des points sans nom : les quinze y sont encore, et disparaissent dès qu'on s'approche.

## La carte et la liste

La carte se montre si la bibliothèque a le fond du lieu choisi (`hasMapGround`, `map-tiles.ts`). **Elle ne l'a pas aujourd'hui** :
l'écran n'a que la liste, sans carte ni mention d'un fond. Le fond remis dans la bibliothèque, la carte revient d'elle-même.

- **Sans carte** : les églises à moins de tant de kilomètres, de la plus proche à la plus loin ; « Chercher plus loin » double la
  distance. « Sources des horaires » est sous le choix de la messe, en tête de la liste.
- **Avec la carte** : un rond numéroté par église qui a une heure, un rond creux par autre. Trop serrées, elles se comptent dans des
  ronds. À plus de 250 km, ou au-delà de 2 500 églises, seuls des ronds se montrent.
- **La liste** : d'abord les églises avec une heure connue, puis « sans heure connue », vingt à la fois. Un jour choisi ne garde que
  celles où l'on confesse ce jour-là.
- **Les jours** : huit cases sur une, deux ou quatre lignes, selon la largeur et la taille du texte ; 44 points au moins
  (`day-columns.ts`).

### Rester rapide

- Rien n'est lu d'avance : un morceau s'ouvre quand la vue y va, la liste des noms à la première recherche.
- Seules les églises du cadre et de son bord se calculent. Le calcul d'une église s'arrête à sa première heure ; les 35 jours qui
  viennent se comptent une fois pour toutes (`church-times.ts`).

Temps de processeur sous `node --jitless`, mesuré le 28 décembre 2026 sur un poste partagé (un téléphone n'a pas été mesuré) :

| Calcul | Avant | Après |
|---|---|---|
| Ouvrir l'annuaire | 114 ms | 157 ms |
| Heures autour de Paris, chaque minute | 438 ms | 4 ms |
| Les mêmes, après avoir vu cinq villes | 1 327 ms | 4 ms |
| Église la plus proche, à Paris | 4 ms | 1 ms |
| Recherche par nom, la première fois | 641 ms | 390 ms |
| Recherche par nom, ensuite | 99 ms | 63 ms |

« Après » compte 35 564 églises de plus.

## L'église proposée

`next-confession.ts`. Parmi les églises à moins de 60 km :

1. **« L'église la plus proche où l'on confesse bientôt ».** Passé une semaine, chaque jour d'attente compte comme un kilomètre ; un
   horaire ancien ou sans date de vérification, comme cinq. Si sa prochaine heure est dans plus d'une semaine, le titre dit
   « dont une heure est connue » ;
2. **« Plus près encore »**, à part, sous la première : l'église la plus proche, si elle l'est davantage. Elle dit son heure, ou
   qu'il faut la demander sur place ;
3. si aucune n'a d'heure connue, la plus proche seule.

Un lieu écarté, ou sans communauté nommée dans OpenStreetMap, n'est pas dans l'annuaire : ni l'écran ni le rappel ne peuvent le
proposer.

Une église a une fiche par relevé. Quand la première n'a plus de date à venir, l'heure se prend dans une autre
(`coming-confession.ts`) : un relevé épuisé ne cache plus l'horaire d'Ember.

Les dates de Confessio s'épuisent en quelques semaines. Après la dernière, l'app se sert des phrases qui valent toute l'année
(« Toutes les semaines le samedi de 17:30 à 18:00. »), avec « Horaire habituel, à vérifier ». Une phrase avec une exception,
une saison ou une date n'est pas employée (`weekly-sentences.ts`).

## La position

À l'ouverture de « Où se confesser », sans lieu choisi :

| Permission | L'app |
|---|---|
| Jamais demandée | dit pourquoi, puis la demande |
| Accordée | cherche la position, et la relit à chaque ouverture tant qu'aucune ville n'est choisie |
| Refusée | ne redemande pas seule ; elle demande une ville. « Autour de moi » reste |

Le lieu est gardé, arrondi à une centaine de mètres. Une ville choisie l'emporte sur la position.

## Mise à jour des horaires dans l'app

Deux appels, une fois par jour chacun, à l'ouverture de « Où se confesser ». Celui des sites des paroisses est décrit plus haut.
L'autre demande à Confessio ce qui a changé depuis son relevé :

`GET https://confessio.fr/api/schedulings?limit=100&offset=…&updated_from=<date du relevé ou de la dernière mise à jour>`

- L'adresse ne dit que cette date. Ni position, ni ville, ni église, ni identifiant. Confessio voit l'adresse IP, comme tout site.
- Dix pages au plus, 15 s par page, 5 millions de signes : cette part prise, le reste vient le lendemain.
- Quitter l'écran ou perdre le réseau arrête la demande. Ce qui est venu se garde, et le reste se demande dès l'ouverture suivante,
  le jour même.
- Chaque ligne est contrôlée (`confessio-answer.ts`) : une ligne fausse est laissée, pas la page.
- Un site changé remplace les horaires de toutes ses églises ; une église qui n'en a plus reste, sans heure connue. Une église
  inconnue de l'app est laissée.
- Gardé sous `churches-update.v1`, dans la base des préférences ; « Effacer mes données » l'ôte. Un nouveau relevé dans l'app
  le rend caduc.
- Hors ligne ou en erreur : le relevé reste, sans message. L'écran dit la date des horaires de Confessio.

## Mentions

La carte porte « © OpenStreetMap · Sources » : ces mots ouvrent les sources des horaires et du fond. Sans carte, « Sources des
horaires » les ouvre depuis la tête de la liste, et le fond n'y est pas nommé. La fiche d'une église nomme
la sienne, avec un lien pour corriger. Aucune mention au pied des écrans.

« Itinéraire » ouvre l'app de cartes du téléphone (`geo:` sur Android, `maps:` sur iOS), sans service imposé.

## Pas essayé

Sur un téléphone ou l'émulateur : la question de la permission, les liens `geo:` et `maps:`, la mise à jour par le réseau.
