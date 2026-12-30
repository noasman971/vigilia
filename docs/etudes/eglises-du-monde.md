# Étude : les églises catholiques du monde, avec leur rite

Proposition écrite le 29 décembre 2026. **Aucun code.** Cinq questions pour le propriétaire à la fin ; rien ne se code avant sa réponse.

Chaque fait porte une marque :

- **mesuré** : compté ce jour dans OpenStreetMap ou Wikidata ;
- **lu** : écrit dans leur documentation ;
- **estimé** : calculé d'après une mesure plus petite ;
- **supposé** : probable, sans preuve.

## En bref

1. OpenStreetMap connaît environ **317 000 lieux de culte dits catholiques**, dont 47 000 en France (**mesuré**, à quelques milliers près).
   Une fois ôtés la France, les lieux sans nom et les chapelles en ruine, il en resterait **225 000 à 250 000** (**estimé**).
2. **Le rite n'y est presque jamais écrit** : une dizaine de lieux dans le monde. Ce qui est écrit, c'est l'Église : maronite, chaldéenne,
   grecque-catholique, latine. Pour la plupart des églises, l'app dirait donc « rite non indiqué ».
3. Avec le découpage actuel, elles pèseraient **26 à 31 Mo** ; comprimées, **7,5 à 11 Mo** (**estimé**). Il reste 7,3 Mo sous le plafond.
4. « Dans le doute, dehors » coûte cher hors d'Europe : au Liban, 743 lieux chrétiens sur 914 ne disent pas leur confession.

## 1. Combien d'églises

Dans le monde, « lieu de culte » et confession catholique : 172 113 `catholic` et 140 999 `roman_catholic`, plus environ 4 400 des Églises
orientales (**mesuré** ; les orientales, dans 55 pays seulement).

Les quinze premiers pays (**mesuré**) :

| Pays | Dites catholiques | dont orientales | Lieux chrétiens sans confession |
|---|---|---|---|
| Italie | 50 628 | 21 | 15 665 |
| France | 47 166 | 12 | 9 553 |
| Espagne | 29 966 | 3 | 8 345 |
| Allemagne | 27 183 | 11 | 14 733 |
| Pologne | 20 263 | 150 | 1 137 |
| Brésil | 16 373 | 43 | 16 395 |
| États-Unis | 14 705 | 183 | 144 651 |
| Portugal | 9 934 | 1 | 3 065 |
| Autriche | 8 821 | 3 | 5 292 |
| Belgique | 6 848 | 4 | 1 393 |
| Tchéquie | 6 414 | 15 | 3 930 |
| Philippines | 5 367 | 0 | 4 403 |
| Mexique | 5 008 | 3 | 5 302 |
| Hongrie | 4 835 | 295 | 343 |
| Slovaquie | 3 865 | 491 | 2 536 |

L'Ukraine a le plus d'églises orientales : 2 541 sur 3 149. Une quarantaine d'autres pays sont comptés dans les notes de travail.

**Ce n'est pas la liste des églises du monde.** L'Afrique et le Proche-Orient y sont très incomplets : 148 églises dites catholiques au
Nigeria, 36 en Irak, 17 en Syrie. L'app devra le dire.

## 2. Trois pays en détail

L'Italie pour le nombre, le Liban et l'Inde pour les rites (**mesuré**) :

| | Italie | Inde | Liban |
|---|---|---|---|
| Lieux de culte chrétiens | 67 468 | 10 837 | 914 |
| Sans confession écrite | 15 665 (23 %) | 7 687 (71 %) | 743 (81 %) |
| Dites catholiques | 50 628 | 1 723 | 129 |
| dont « catholique », sans plus | 37 918 | 914 | 28 |
| dont « latine » | 12 689 | 771 | 3 |
| dont orientales | 21 | 38 | 98 |
| Sans nom | 8 234 | 86 | 2 |
| En ruine, oratoires de chemin, grottes | 278 | 6 | 0 |
| Doubles (même nom, à moins de 200 m environ) | 151 | 32 | 1 |
| **Restent pour l'app** | **41 965** | **1 599** | **126** |

- **Les horaires manquent** : 726 lieux d'Italie ont une étiquette d'offices, 107 en Inde, 3 au Liban. Aucun horaire de confession. L'app
  dirait « à demander sur place », comme aujourd'hui.
- **La ville aussi** : 9 % des lieux italiens l'écrivent, 34 % en Inde. La ligne d'une église serait son nom et sa distance.
- La règle de la FSSPX (`traditional-places.ts`) s'applique telle quelle : un lieu écarté en Italie, aucun en Inde ni au Liban.

## 3. Le rite

### Ce que la source écrit

- L'étiquette `rite` : 16 emplois dans le monde, toutes religions confondues (**mesuré**). Inutilisable seule.
- L'étiquette `denomination` nomme l'Église. Le wiki d'OpenStreetMap tient la liste des Églises unies à Rome, et dit que `catholic` veut dire
  « confession catholique non précisée », et `roman_catholic` « Église latine » (**lu**,
  [Tag:denomination=catholic](https://wiki.openstreetmap.org/wiki/Tag:denomination%3Dcatholic)).

### Règle proposée

| Écrit dans la source | L'app dirait |
|---|---|
| `maronite` | Rite maronite |
| `chaldean_catholic` | Rite chaldéen |
| `syro-malabar_catholic` | Rite syro-malabar |
| `syro-malankara_catholic` | Rite syro-malankare |
| `syriac_catholic` | Rite syriaque |
| `armenian_catholic` | Rite arménien |
| `coptic_catholic` | Rite copte |
| `ethiopian_catholic`, `eritrean_catholic` | Rite guèze |
| `greek_catholic`, `ukrainian_greek_catholic`, `melkite_greek_catholic` et les autres Églises grecques-catholiques | Rite byzantin |
| `roman_catholic`, `latin` | Église latine, **sans dire « romain »** |
| `catholic` | Rite non indiqué |
| Messe de 1962 | seulement par les règles actuelles de `traditional-places.ts` |

« Église latine » et non « rite romain » : dans le diocèse de Milan, une église `roman_catholic` peut être de rite ambrosien. « Romain » et
« ambrosien » ne s'écriraient que si la source les dit.

**Dehors, et comptés** : sans confession ; vieux-catholiques, `polish_catholic`, `polish_national_catholic`, `liberal_catholic`,
`catholic_apostolic` ; toute valeur hors de la liste du wiki (`knanaya_catholic`, par exemple) ; un lieu partagé avec une autre confession.

### Ce que Wikidata ajoute

La moitié des églises italiennes mènent à leur fiche de Wikidata, dont les données sont libres (CC0, **lu**). Sur un échantillon de 250
(**mesuré**) :

- le rite de l'église elle-même est écrit pour 69 : 63 romains, 6 ambrosiens ;
- le rite de son **diocèse** est écrit pour 218, dont 33 ambrosiens. Mais c'est celui du diocèse : une paroisse peut en suivre un autre.
  L'employer serait déduire, pas lire ;
- parmi les lieux **sans confession** dans OpenStreetMap qui ont une fiche (4 932 en Italie), 233 sur 250 y sont dits catholiques. Cela
  ferait rentrer environ 4 600 églises en Italie, presque rien en Inde ni au Liban.

## 4. La taille

| | Italie, 41 965 églises | Par église |
|---|---|---|
| Morceaux de 700 églises, noms et points, comme pour la France | 4,9 Mo | 117 octets |
| Les mêmes, comprimés | 1,4 Mo | 33 octets |

En Inde, 123 et 45 octets. Pour 225 000 à 250 000 églises : 26 à 31 Mo, ou 7,5 à 11 Mo comprimés (**estimé**). Les bases de l'app font
92,2 Mo, pour un plafond de 99,5 Mo (`export-budget.json`).

Le découpage ne changerait pas (`quiet-tiles.ts`) : environ 340 morceaux, dont l'app n'ouvre que ceux qui entourent un lieu. L'Italie en fait 64.

Il faudra aussi une liste de villes, pour qu'on puisse taper « Rome ». OpenStreetMap a environ 130 000 villes et bourgs (**mesuré**) ; leur
taille n'est pas comprise ci-dessus.

| | Option A : tout dans l'app, comprimé | Option B : un pays à la fois, au choix |
|---|---|---|
| Taille de l'app | 7,5 à 11 Mo de plus | rien |
| Mode avion | tout de suite, partout | après un téléchargement |
| Ce qui sort du téléphone | rien | le pays demandé, vu par le serveur des fichiers |
| À faire en plus | relever le plafond ; un petit décompresseur (`fflate`, licence MIT, ou écrit ici) | un hébergement, un écran, les mises à jour |

**Recommandation : A.** Elle garde la promesse de l'app : hors ligne, sans serveur.

## 5. La collecte

Même manière qu'aujourd'hui (`npm run contenu:eglises`) : Overpass, un pays à la fois, 20 s entre deux demandes, réponses gardées 24 h. Italie :
22 s et 18 Mo reçus. Pour le monde, environ deux heures (**supposé**). La position de la personne n'y a aucune part.

France : Confessio reste seul. États-Unis : LocalMass a 5 660 églises, OpenStreetMap 14 705 ; les secondes complèteraient les premières, par
la règle des doubles déjà en place (40 m, ou 90 m avec un mot commun).

## 6. Dans l'app

- Une ligne « rite » sur la fiche d'une église, et un filtre par rite à côté de « Messe traditionnelle ». « Rite non indiqué » se choisit aussi.
- Mention « © les contributeurs d'OpenStreetMap », et la fiche de la source complétée.
- Aucun horaire inventé, aucune église ajoutée à la main.

## 7. Questions au propriétaire

1. **Le rite se lit dans l'Église nommée** (maronite → rite maronite), et `roman_catholic` se dit « Église latine ». D'accord ?
   Recommandation : oui.
2. **Wikidata** : employer le rite et la religion écrits sur la fiche de l'église elle-même, jamais ceux de son diocèse ? Recommandation : oui.
3. **La taille** : A, tout dans l'app en relevant le plafond, ou B, un pays à la fois ? Recommandation : A.
4. **La Chine** : une étiquette `catholic` n'y dit pas si le lieu est en communion avec Rome. Recommandation : dehors, et comptées.
5. **États-Unis** : ajouter les églises d'OpenStreetMap à celles de LocalMass ? Recommandation : oui. Sans Ember, il en manque beaucoup.

## Pas fait

- Les pays restants, non comptés un à un : environ 5 % des églises.
- La taille des villes, et la vitesse sur un téléphone.
- L'accord d'une personne qui connaît les Églises orientales, sur les noms des rites en français. À demander avant de les montrer.
