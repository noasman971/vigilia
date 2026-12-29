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

Chaque relevé reste à part, avec sa licence. Une église présente dans deux relevés se montre une fois ; sa fiche mène à l'autre.

À l'assemblage de la bibliothèque, les adresses électroniques des annuaires sont ôtées, quelle que soit la source
(`packages/content-builder/src/library/church-emails.ts`) ; l'app les ôte aussi des horaires reçus en direct
(`confessio-answer.ts`). Les numéros de téléphone et les noms de prêtres restent : au propriétaire d'en décider.

Pas employés, faute de licence ouverte : **Tradiz**, La Porte Latine, le Latin Mass Directory. Les licences que l'app Tradiz
affiche sont celles des logiciels dont elle est faite, pas celle de sa liste d'églises. S'en servir demande l'accord écrit de
ses auteurs.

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

La carte prend tout l'écran ; la liste est un panneau posé dessus. Elle se montre si la bibliothèque a le fond de la **région** du lieu
choisi (`hasMapGround`, `map-tiles.ts`). **L'app publique ne l'a pas aujourd'hui** : son écran n'a que la liste, sans carte ni mention
d'un fond. Le fond remis dans la bibliothèque, la carte revient d'elle-même (« Le fond de la carte », plus bas).

**Se promener** (`map-motion.ts`, `use-map-board.ts`)

- Glisser, avec un élan ; zoomer à deux doigts, par un double toucher ou par « + » et « − » ; « Autour de moi » ramène à sa position.
- Chercher une ville ou une église y amène la carte.
- Téléphone tourné : le même lieu reste au milieu, et la liste passe à côté de la carte.
- Rien ne se charge en ligne : la carte ne lit que la bibliothèque. Un serveur saurait où la personne regarde.

**Les signes** (`map-marks.ts`, `church-mark.tsx`) : aucun ne se distingue par sa seule couleur.

| Signe | Sens |
|---|---|
| Disque plein, croix claire | Une église dont une heure est connue |
| Cercle creux, croix pleine | Une église sans heure connue |
| Disque plein dans un anneau | On y confesse en ce moment |
| Rond noir avec un nombre | Plusieurs églises trop serrées. Le toucher les ouvre |

À plus de 250 km, ou au-delà de 2 500 églises, seuls des ronds se montrent.

**Le panneau** (`map-panel.tsx`, `panel-heights.ts`) a trois hauteurs : le nombre d'églises ; quelques-unes ; toute la liste. Il montre les
églises de la partie visible de la carte, celles qui ont une heure d'abord, chaque groupe de la plus proche à la plus loin. Tout ce que dit la
carte s'y lit aussi, avec un lecteur d'écran. Sa poignée se règle alors comme un curseur : haut, milieu, bas.

**Toucher une église** : son signe grandit, et une fiche monte, avec le nom, la distance, la prochaine confession, « Voir » et « Itinéraire ».

**Les filtres** (`church-filter.ts`) se combinent : une église répond à tous.

| Pastille | Garde |
|---|---|
| Maintenant | Les confessions commencées et pas finies. Sans heure de fin connue, rien ne dit que cela dure : l'église n'y est pas |
| Jour | Les confessions de ce jour-là, sur huit jours |
| Heure connue | Les églises dont une heure est connue |
| Messe traditionnelle | Celles connues pour elle |
| Communauté | Saint-Pierre, Christ-Roi ou Bon-Pasteur |

Le nombre trouvé s'affiche, « Tout effacer » les ôte. Rien ne répond : l'app le dit, et « Élargir la carte » va jusqu'à la plus proche qui répond.
**Le rite n'y est pas encore** : aucun relevé ne le donne ; il viendra avec les églises du monde
([proposition](https://github.com/noasman971/vigilia/pull/35)).

**Sans fond de carte** : les mêmes filtres au-dessus de la liste ; « Chercher plus loin » double la distance ; « Sources des horaires » est en tête.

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

La carte, mesurée le 29 décembre 2026 dans l'iPhone 17e **simulé** d'un Mac, app sans mode développement. **Aucun vrai téléphone n'a été
mesuré** :

| Geste | Temps |
|---|---|
| Glisser : dessiner les carreaux qui entrent | 28 à 130 ms, sans bord vide de Paris à Dijon et Lausanne |
| Zoomer à deux doigts : redessiner une fois le geste fini | 60 à 230 ms |
| Aller de Rome à Paris | 0,28 s pour le premier dessin, 0,83 s pour le dernier |
| Première recherche d'un nom (la liste des noms s'ouvre) | 0,83 s ; ensuite 39 ms par mot |

## Le fond de la carte : `npm run contenu:fond-de-carte`

Eau, routes, frontières, jardins et noms, en tracés légers, à trois niveaux : le monde, les régions, les villes. Données d'OpenStreetMap
(ODbL 1.0), au schéma OpenMapTiles. Code : `packages/content-builder/src/map-ground/`. **Ces données n'entrent jamais dans le dépôt.**

| Commande | Effet |
|---|---|
| `npm run contenu:fond-de-carte` | Compte les tuiles à prendre pour l'app publique. Ne télécharge rien |
| `… -- --telecharger` | Les télécharge, les dessine, et écrit un fichier par pays dans `content/private/bibliotheque/fond-de-carte/` |
| `… -- --pays=fr,it` | Le monde de loin, et ces pays seulement |
| `… -- --prive` | D'après les églises de la bibliothèque d'essai |
| `… -- --essai=4 --dossier=.cache/essai` | Quatre tuiles de chaque niveau, écrites ailleurs |

La bibliothèque doit être assemblée d'abord : le fond se fait autour de ses églises. Elle se refait ensuite. Une commande arrêtée reprend où elle
en était (`.cache/fond-de-carte/`). Un dossier qui garde un autre fond est refusé, jamais effacé.

**D'où viennent les tuiles.** Du fichier de la planète qu'OpenFreeMap refait chaque semaine et offre au téléchargement (88 Go). La commande n'en
lit que les morceaux utiles, un à la fois. **Jamais leur service de tuiles** : leurs [conditions](https://openfreemap.org/tos/) (lues le 29 décembre
2026) interdisent d'y ramasser des données par un programme.

**Le fond de l'app d'essai est à refaire.** Il date du 27 décembre 2026, et l'outil qui l'a fait n'a pas été gardé. Il a sans doute lu les
tuiles une à une. Ne pas diffuser celui-là.

**Quelles tuiles** (`wanted-tiles.ts`) : le monde entier de loin ; une région dès qu'elle a une église ; le plan des rues là où trois églises ont un
horaire. Une tuile vide entre deux autres se prend aussi. **Ce qu'on y garde** : `ground-recipe.ts`. Les bouts d'une même route sont réunis ;
l'ancien fond les laissait en pointillé.

### Ce que pèse le fond

L'ancien fait 45,3 Mo (18,3 compressé) : 0,5 pour le monde, 18,1 pour les régions, 26,7 pour les villes. Les États-Unis en prennent 16,2, le
Brésil 4,2, le Canada 3,2, la France 1,3.

Le nouveau, **estimé** d'après 126 tuiles de quatre pays (29 décembre 2026) et les églises de la bibliothèque d'essai. Il a plus de villes :

| | Tuiles | Dans la base | Compressé |
|---|---|---|---|
| Le monde de loin | 256 | 0,5 Mo | 0,2 Mo |
| France | 82 régions, 146 villes | 2,8 Mo | 1,3 Mo |
| Italie | 59, 97 | 2,0 Mo | 0,9 Mo |
| Brésil | 289, 405 | 5,0 Mo | 2,2 Mo |
| États-Unis | 668, 2 016 | 31 Mo | 13 Mo |
| Tout, 146 pays | 2 706, 4 945 | environ 80 Mo | environ 35 Mo |

### Proposition au propriétaire

Le plafond des bases est de 99,5 Mo (`export-budget.json`), pour 92,2 pris.

1. **Dans l'app : le monde de loin et la France**, 3,3 Mo. Le plafond tient, et la carte marche hors ligne dès le premier jour en France.
2. **Au choix : les autres pays, un par un**, depuis l'écran des églises, avec le poids annoncé et un bouton pour l'ôter. Le serveur saurait quel
   pays est demandé, jamais où l'on regarde. **Rien de cela n'est codé** : ce serait un second appel au réseau, donc à lui d'en décider,
   avec le lieu où ranger les fichiers.
3. **À autoriser** : le téléchargement, environ 50 Mo pour la France, 450 pour tout (**estimé**).

D'ici là, hors de France, l'app garderait la liste seule.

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

Le seul appel de l'app à un serveur. À l'ouverture de « Où se confesser », une fois par jour, elle demande à Confessio ce qui a
changé depuis son relevé :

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

- Sur un téléphone ou l'émulateur : la question de la permission, les liens `geo:` et `maps:`, la mise à jour par le réseau.
- La carte sur un vrai iPhone, et sur Android. Elle a été essayée dans l'iPhone simulé : gestes, filtres, fiche, trois thèmes, texte à 200 %,
  écran couché, arbre lu par VoiceOver.
- `contenu:fond-de-carte` en entier : seulement des essais de 12 à 42 tuiles. Trois de ses tuiles ont été vues dans l'app.
