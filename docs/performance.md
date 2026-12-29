# Vitesse de l'app

But : qu'on n'attende nulle part. Ce document dit où l'on attend aujourd'hui, et combien. Rien n'a été changé dans l'app : on mesure
d'abord, le propriétaire choisit ensuite par quoi commencer.

**État : mesuré le 29 décembre 2026 sur un iPhone simulé seulement. Aucun vrai téléphone.** Ces durées servent à classer les attentes
entre elles. Elles ne prouvent pas qu'un objectif est tenu : un vrai iPhone, avec l'app compilée, reste à mesurer (section 6).

## 1. Objectifs

Sur un vrai iPhone, app compilée (« Release ») :

| Ce que fait la personne | Objectif |
|---|---|
| Ouvrir l'app, jusqu'à l'accueil lisible | moins de 1 s |
| Ouvrir un onglet ou un écran | moins de 100 ms |
| Ouvrir une messe ou une heure de l'office | moins de 200 ms |
| Chercher, après chaque lettre | moins de 100 ms |
| Faire défiler la messe, Matines, la Bible, la carte | aucune image perdue |

## 2. Ce qui a été mesuré, et comment

- **Appareil** : iPhone 17e simulé, iOS 27.3, sur un Mac M1 de 8 Go. Expo Go 58.0.9.
- **App** : branche `feature/app-melange` (`6398376`), app d'essai, code en mode rapide (`--no-dev --minify`). Réglages de départ.
- **Cinq passages**, l'app fermée puis rouverte à chaque fois. Un passage de chauffe avant, non compté. Chaque nombre est la médiane des cinq.
- **« Lisible »** : le temps entre la demande et le moment où React a fini de poser le début du texte. L'image à l'écran vient un peu après.
  Le glissement d'une page à l'autre, une animation d'iOS, n'est pas compté.
- **« Entier »** : la même chose, pour tout le texte de la page.
- **« Bloqué »** : la plus longue pause du code de l'app. Pendant ce temps, un appui attend.
- « 1re fois » : première ouverture depuis le lancement de l'app. « Ensuite » : la deuxième.

Il manque sur ce Mac trois sources : les églises d'OpenStreetMap, les diocèses et leurs évêques. L'annuaire mesuré est donc plus petit que
celui de l'app complète, et la recherche d'une église y est sans doute plus rapide (**supposé**).

## 3. Les attentes, de la plus gênante à la moins gênante

Durées en millisecondes. « Lu » : la cause est écrite dans le code. « Supposé » : pas vérifié à part.

| | Attente | Mesuré | Objectif | Cause |
|---|---|---|---|---|
| 1 | **Mots de la Bible**, à chaque lettre | premiers versets 297 à 364 ; liste finie 576 à 720 | 100 | Pause voulue de 220 ms après chaque lettre, puis lecture de toute la Bible par tranches (lu, `use-bible-search.ts`) |
| 2 | **Mots latins de la messe**, à chaque lettre | 295 à 374 | 100 | Pause voulue de 200 ms (lu, `use-search.ts`), puis la recherche. Les noms de l'app, eux, viennent en 20 à 30 |
| 3 | **Chercher une église**, à la quatrième lettre, une fois par lancement | 514, app bloquée 520 | 100 | La liste des noms ne se lit qu'à ce moment (lu, `town-search.ts`, `church-directory.ts`). Ensuite 51 |
| 4 | **Messe longue** (Samedi saint) | 481, app bloquée 509 | 200 | Longueur de la page (supposé) |
| 5 | **Calendrier**, 1re fois | 293 ; mois entier 943 | 100 | Les jours se calculent l'un après l'autre (lu, `use-calendar-days.ts`). Ensuite 110 et 308 |
| 6 | **Matines** | 290, app bloquée 306 | 200 | Longueur de la page (supposé) |
| 7 | **Messe du jour**, 1re fois | début 200 ; entière 382, app bloquée 401 | 200 | Le début se pose d'abord, le reste suit (lu, `use-staged-page.ts`), mais ce reste bloque l'app |
| 8 | **Ouvrir l'app** | 1 200 | 1 000 | Dans Expo Go, le code se prépare à chaque lancement ; une app compilée l'a déjà fait (supposé) |
| 9 | **Bible**, 1re fois | 200 | 100 | Pas cherchée |
| 10 | **Recherche**, 1re fois | 172, app bloquée 211 | 100 | Dates des textes et prières de l'ordinaire se préparent à l'ouverture (lu, `use-search.ts`, `use-ordinary.ts`) |

Un peu au-dessus de 100 ms, la première fois seulement : office (152), introduction d'un livre de la Bible (145), première lettre d'une ville
(144), églises (136), fêtes (134 ; page entière 381), lectio (123), prières (101).

**Les deux premières lignes ne peuvent pas passer sous 100 ms tant que la pause après chaque lettre reste.** Elle évite de chercher
pendant qu'on tape encore. La raccourcir se décide avec la mesure sur un vrai téléphone : trop courte, elle gênerait la frappe.

## 4. Toutes les mesures

### Ouvrir l'app

| | Médiane | Les cinq |
|---|---|---|
| Accueil lisible, textes déjà copiés | 1 200 | 1 154, 1 198, 1 200, 1 346, 1 230 |
| Tout premier lancement : accueil lisible | 1 204 | 1 173, 1 204, 1 139, 1 387, 1 351 |
| Tout premier lancement : textes de la messe copiés et contrôlés (18,9 Mo) | 895 | 875, 895, 839, 1 071, 982 |
| Tout premier lancement : bibliothèque copiée et contrôlée (83,8 Mo, app d'essai) | 1 787 | 1 821, 1 680, 1 649, 1 787, 1 969 |

Compté depuis le début du code de l'app : le temps d'iOS et d'Expo Go avant lui n'y est pas. **La copie ne dit rien d'un téléphone** :
ici, les bases viennent du Mac et vont sur son disque. L'accueil s'affiche avant la fin de la copie de la bibliothèque.

### Onglets et écrans

| Écran | Lisible, 1re fois | Entier, 1re fois | Bloqué, 1re fois | Lisible, ensuite |
|---|---|---|---|---|
| Bible | 200 | 200 | 208 | déjà prêt |
| Découvrir | 51 | 51 | 56 | déjà prêt |
| Messe du jour | 200 | 382 | 401 | déjà prêt |
| Office, heure du moment | 152 | 152 | 174 | déjà prêt |
| Prières | 101 | 101 | 118 | déjà prêt |
| Moi | 81 | 81 | 93 | déjà prêt |
| Calendrier | 293 | 943 | 104 | 110 |
| Réglages | 100 | 100 | 114 | 84 |
| Recherche | 172 | 172 | 211 | 66 |
| Chapelets | 77 | 77 | 84 | 69 |
| Chapelet | 97 | 97 | 110 | 65 |
| Une prière (*Pater*) | 62 | 62 | 72 | 60 |
| Angélus | 73 | 73 | 82 | 61 |
| Neuvaine nouvelle | 83 | 83 | 86 | 77 |
| Évangile du jour | 88 | 88 | 99 | 67 |
| Temps liturgique | 71 | 86 | 89 | 47 |
| Saints | 61 | 61 | 71 | 76 |
| Un saint | 58 | 58 | 68 | 58 |
| Fêtes | 134 | 381 | 85 | 94 |
| Lectio | 123 | 123 | 131 | 84 |
| Confession | 73 | 73 | 81 | 59 |
| Examen | 84 | 94 | 121 | 79 |
| Églises, sans lieu choisi | 136 | 136 | 171 | 57 |
| Livres | 84 | 84 | 91 | 68 |
| Versets gardés | 56 | 56 | 64 | 56 |
| Chercher dans la Bible | 76 | 76 | 83 | 62 |
| Introduction à S. Jean | 145 | 145 | 151 | 102 |
| Profil | 65 | 65 | 77 | 62 |
| Rappel de confession | 59 | 59 | 68 | 56 |
| Cahier | 62 | 62 | 70 | 57 |
| Diocèse, sans ses données | 50 | 50 | 62 | 49 |

« Déjà prêt » : un onglet ouvert une fois reste en mémoire. Y revenir donne une première réponse en 4 à 13 ms, sans texte à refaire.

### Messes, heures et chapitres, par leur adresse

Une seule ouverture par passage.

| Page | Lisible | Bloqué |
|---|---|---|
| Messe du 27 mars 2027, Samedi saint | 481 | 509 |
| Messe du 3 avril 2027, samedi dans l'octave de Pâques | 297 | 318 |
| Matines | 290 | 306 |
| Laudes | 189 | 202 |
| Prime | 176 | 185 |
| Tierce | 139 | 150 |
| Sexte | 154 | 162 |
| None | 125 | 135 |
| Vêpres | 174 | 183 |
| Complies | 166 | 179 |
| S. Jean, 2 | 80 | 97 |
| Psaume 118 | 159 | 170 |
| Genèse, 1 | 93 | 105 |

L'office est celui du 29 décembre 2026.

### Chercher, lettre après lettre

Mots tapés : « sanctus », « berger », « paris ». Première fois ; ensuite, les durées sont les mêmes à 40 ms près, sauf les deux pointes des villes.

| Recherche | Première réponse | Réponse complète |
|---|---|---|
| Noms de l'app (prières, saints, livres) | 20 à 30 | 20 à 30 |
| Mots latins de la messe | 295 à 374 | 295 à 374 |
| Mots de la Bible, à partir de deux lettres | 297 à 364 | 576 à 720 ; dernier changement à 1 121 pour « be » |
| Ville ou église | 37 ou 38 ; 144 à la première lettre, 514 à la quatrième | la même |

## 5. Pas mesuré

- **Un vrai iPhone, et l'app compilée.** Donc aucun objectif n'est encore déclaré tenu.
- **Le défilement** (messe, Matines, Bible, carte) : un simulateur ne dit pas si un téléphone perd des images.
- **La copie des textes sur un vrai téléphone**, au tout premier lancement.
- **Android.**
- La carte des églises, un lieu choisi ; l'annuaire complet, avec OpenStreetMap ; la fiche d'une église.
- L'app publique : l'app d'essai a d'autres textes. La mémoire et la batterie.

## 6. Mesurer sur un vrai iPhone

Il faut : l'iPhone branché au Mac, un compte Apple dans Xcode pour signer l'app, CocoaPods, et de la place sur le disque pour la compiler.
Rien de cela n'est en place au 29 décembre 2026 (**vérifié** : aucune signature, pas de CocoaPods, 15 Go libres).

L'app de mesure devra porter un autre identifiant que Vigilia : installée à part, elle ne touche pas aux notes ni aux réglages de la personne.

L'instrument est jetable et n'entre pas dans l'app : un script chargé avant React note l'heure de chaque rendu et le nombre de lettres
posées, un autre ouvre les écrans l'un après l'autre. Il ne garde que des durées et des nombres, sur l'appareil, et n'envoie rien. Il est sur
le Mac de Nadley, avec les mesures brutes (`.cache/performance/`, hors de Git).

## 7. Ensuite

Un gain par PR, avec le temps avant et après sur le même téléphone. Pas de gain mesuré, pas de PR. Le texte affiché reste le même au mot
près, et aucune animation ne s'enlève pour gagner du temps. Le contrôle des bases à l'installation reste.

**Au propriétaire de choisir par quoi commencer.** Proposition, dans cet ordre :

1. **la recherche d'une église** (ligne 3) : la plus longue pause où l'app ne répond plus ; elle ne touche ni la messe ni l'office ;
2. **la pause après chaque lettre** (lignes 1 et 2) : la même attente revient à chaque lettre ;
3. **le calendrier** (ligne 5) ;
4. **les pages longues**, messe et Matines (lignes 4, 6 et 7) : à voir avec le propriétaire avant d'y toucher.
