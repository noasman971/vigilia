# Vitesse de l'app

But : qu'on n'attende nulle part. Ce document dit où l'on attendait, ce qui a été accéléré, de combien, et comment ne pas le reperdre.

**État au 1er janvier 2027 : toute l'app a été mesurée, et chaque attente relevée le 29 décembre 2026 a été reprise.** La première ouverture
de la Bible et le calendrier y gagnent peu ; les autres, beaucoup (section 2). **Aucun vrai téléphone** : ces temps viennent d'un banc. Ils
disent ce que l'app gagne, pas qu'un objectif est tenu. Un vrai iPhone et un vrai Android, avec l'app compilée, restent à mesurer
(sections 5 à 7).

## 1. Objectifs

Sur un vrai iPhone, app compilée (« Release ») :

| Ce que fait la personne | Objectif |
|---|---|
| Ouvrir l'app, jusqu'à l'accueil lisible | moins de 1 s |
| Ouvrir un onglet ou un écran | moins de 100 ms |
| Ouvrir une messe ou une heure de l'office | moins de 200 ms |
| Chercher, après chaque lettre | moins de 100 ms |
| Faire défiler la messe, Matines, la Bible, la carte | aucune image perdue |

## 2. Ce qui a été accéléré (1er janvier 2027)

### Comment c'est mesuré

- **Le vrai code de l'app, compilé comme pour un téléphone** : React Compiler, puis Hermes, le moteur des téléphones. Les vrais écrans se
  montent avec les vraies bases, sur une fausse couche native qui compte les vues créées, les vues changées et les images posées.
- **Un cœur ARM Cortex-A78**, un modèle qu'ont aussi des téléphones Android. Sa vitesse d'horloge n'est pas connue.
- « Avant » est la branche `feature/lecture-audio` (`5f97fae`). Les deux versions passent sur la même machine, l'une après l'autre.
- **« Bloqué »** : le plus long moment où l'app ne répond pas. À 60 images par seconde, une image dure 16 ms.
- **Le code JavaScript seulement.** Le temps que met le téléphone à placer, dessiner et afficher les vues n'y est pas. Le nombre de vues créées
  d'un coup en donne une idée : c'est ce qui le fait travailler.
- Le banc est jetable et n'entre pas dans le dépôt, comme celui du 29 décembre.

### Avant, et maintenant

Durées en millisecondes.

| Ce que fait la personne | Avant | Maintenant |
|---|---|---|
| **Ouvrir l'app** : premier dessin de l'accueil | 89 | 17 |
| dont ouvrir la base de la messe | 73 | 1,4 |
| **Ouvrir la messe** la première fois, depuis l'accueil : premier texte | 92 | 16 |
| sans passer par l'accueil | 97 | 39 |
| la messe du Samedi saint, la première fois, puis ensuite | 108 et 106 | 54 et 12 |
| **Reprendre la messe** à l'évangile, ou l'ouvrir à une prière trouvée : premier texte | 115 | 31 |
| **Une longue page** : vues créées d'un coup, messe du jour | 3 028 | 206 |
| la même, reprise à l'évangile | 3 234 | 1 330 |
| messe du Samedi saint | 4 279 | 190 |
| Matines | 1 762 | 272 |
| **Le plus long chapitre des livres** : premier texte, et bloqué | 75 | 5 |
| **Chercher dans la Bible** : liste finie, après chaque lettre | 1 100 à 2 180 | 80 |
| **Chercher dans les livres** : liste finie, après chaque lettre | 2 900 à 4 940 | 85 |
| **Chercher dans l'app** : premiers résultats | 63 à 67 | 3 à 8 |
| liste finie | 267 à 309 | 67 à 120 |
| ouvrir l'écran, bloqué | 29 | 10 |
| **Chercher une église** : première lettre, bloqué | 150 | 9 |
| quatrième lettre, bloqué | 305 | 9 |
| **Ouvrir l'annuaire des églises** | 136 | 13 ; les points de la carte, 16 de plus, à la demande |
| un coin de carte jamais ouvert, 50 km autour | 93 | 33 |
| la carte vue de loin, à chaque geste : un pays, le monde | 31 et 75 | 14 et 33 |
| **Le calendrier** : un mois entier, par tranches de 10 au plus | 42 à 56 | 34 à 40 |
| **Ouvrir la Bible**, la première fois | 11 | 8 |
| **Changer un réglage**, messe ouverte : la commande répond | 55 à 114 | 3 |
| toute la page a suivi | 55 à 114 | 20 à 62 |

- « Chercher » compte l'attente voulue après chaque lettre : 200 ou 220 ms avant, 60 maintenant.
- Les églises viennent d'un annuaire inventé, aux dimensions du vrai (123 163 églises, 47 000 villes) : le vrai ne se construit pas sur cette
  machine.
- Un mot tapé dès l'ouverture de l'écran attend que les textes soient prêts, une seule fois : 0,2 s pour la Bible, 0,6 s pour les dix-sept livres de
  l'app d'essai. Chaque tranche bloque 15 ms au plus.
- **Une longue page finit plus tard qu'avant**, et c'est voulu : un morceau par image, pour que le doigt passe entre deux. La messe du jour a tous ses
  textes 0,35 s après l'ouverture (0,17 avant), Matines 0,17 (0,05 avant).
- **Les autres écrans** montrent leur premier texte en 22 ms au plus. Un grain du chapelet, un verset, une phrase, une feuille qui s'ouvre
  répondaient déjà en 1 à 10 ms.

### Ce qui a changé, et pourquoi

| Attente | Cause trouvée | Ce qui est fait |
|---|---|---|
| Ouvrir l'app | Les en-têtes des 3 215 fichiers se lisaient tous avant la première image ; un jour en demande huit | Ils se lisent un par un, quand le moteur les demande (`openCalendarData`, [modele-de-donnees.md](modele-de-donnees.md)). Les polices se demandent dès le chargement |
| Ouvrir la messe | La page se préparait deux fois ; des motifs s'essayaient pour rien sur chaque ligne | Une fois, et une ligne n'essaie que les règles que son premier caractère permet. L'accueil prépare la messe du jour quand le téléphone est libre (`screens/mass/prepared-mass.ts`) |
| Les longues pages | Tout se montait d'un bloc, après les trente premiers textes ; ou d'un seul coup, s'il y avait une place à reprendre | Par morceaux de trente, un par image (`reading/page-stages.ts`), les chapitres des livres et de la Bible aussi. Une page reprise se monte d'abord jusqu'à sa place |
| Chercher dans la Bible et les livres | Chaque lettre relisait et repliait tous les textes | Ils se replient une fois, par tranches, quand l'écran s'ouvre ; un mot se cherche ensuite dans de longues chaînes (`search/folded-lines.ts`) |
| Chercher une église | Les noms du monde entier se lisaient à la quatrième lettre, d'un bloc | Ils se préparent par morceaux quand l'écran s'ouvre, et se cherchent du plus proche au plus lointain ([eglises.md](eglises.md)) |
| La carte | Toutes les églises se triaient pour en garder quatorze ; deux règles lourdes passaient sur chaque fiche | Quatorze se gardent en passant. Un bout de mot écarte d'abord les fiches où la règle ne peut pas se lire ; elle seule tranche |
| Les longs calculs | Entre deux tranches, l'app dormait jusqu'à l'image suivante | Ils reprennent dès que le téléphone est libre, après les gestes (`device/free-time.ts`) |
| Un réglage | Tous les textes ouverts se redessinaient, et la commande ne bougeait qu'après | La commande répond d'abord (`useSettingControls`), la page suit, et seul ce qui change se redessine (`reading/text-block.tsx`) |
| Écouter | Les phrases et l'empreinte d'un chapitre se calculaient à chaque ouverture | À la première écoute, à la première marque ([ecoute.md](ecoute.md)) |

**Ce que cela coûte** :

- de la mémoire, tant que l'écran de recherche est ouvert. 5 Mo pour la Bible, 4 pour les livres de l'app publique, 10 pour ceux de l'app d'essai
  (mesuré sous Hermes). Rien ne se garde ensuite ;
- 0,04 Mo de code : 7,77 Mo pour l'app Android de la CI, 7,73 avant. **Le plafond est à 7,80** (`apps/mobile/export-budget.json`) : la prochaine fonction
  le touchera sans doute. Le relever se décide par le propriétaire.

### Ce qui prouve que rien d'autre n'a changé

Chaque règle réécrite a été comparée à l'ancienne, sur les vrais textes. **Aucune différence** :

| Quoi | Réponses comparées |
|---|---|
| Messes entières, 400 jours de suite | 2 460 |
| Heures de l'office, un jour sur trois pendant 400 jours | 2 710 |
| Marques des 36 667 textes de la base, et de 60 000 lignes tirées au hasard | 620 004 |
| Lettrines, et lignes coupées à côté | 47 832 |
| Phrases et morceaux des 2 074 chapitres des livres | 188 296 |
| Recherches dans la Bible, le psautier et les livres | 2 314 |
| Villes, églises, cadres et ronds de la carte | 3 960 |

**Le dessin non plus.** 35 écrans et réglages, dessinés dans un navigateur par l'ancien et le nouveau code, puis comparés au pixel : en clair et en
sombre, et la plupart aussi dans le thème Église et à 200 %. Aucune différence visible : quelques dizaines de pixels au bord d'un rond, que le
navigateur change aussi entre deux dessins du même code. Ce n'est pas le dessin d'un téléphone. Les églises, les diocèses, les saints, l'examen et la
recherche latine n'ont pas leurs textes dans cet aperçu : leurs écrans n'y sont pas comparés.

Aucune animation n'est ôtée ni raccourcie, et le contrôle des bases à l'installation reste.

## 3. Ne pas le reperdre

- **Un long calcul se coupe en tranches** (`device/free-time.ts`, `liturgy/compute-range.ts`), jamais par `setTimeout(…, 0)`, qui attend l'image
  suivante. Si rien à l'écran ne l'attend, `isBackground` : même sa première tranche passe après les gestes.
- **Une longue page passe par `useStagedPage`** : un saut demandé trop tôt attend la page entière (`whenWhole`).
- **Une page lit les réglages par `useSettings`, une commande par `useSettingControls`.** Les confondre ferait attendre la touche.
- **Un objet neuf donné à trois cents blocs les redessine tous.** Ce que lisent les blocs (mesures du texte, gestes) garde son identité.
- **Le React Compiler lit d'avance `objet.propriété`** si une fonction du composant s'en sert : une propriété calculée à la demande (`get units()`) le
  serait à chaque dessin. Passer l'objet entier à une fonction de module.
- **Sous Hermes, un motif coûte à chaque essai** : `includes` ou `startsWith` d'abord ; `[\u0300-\u036f]` plutôt que `\p{M}`, dix fois plus lent ;
  `trimEnd` plutôt que `\s*$`.
- **Les tests des écrans voient la page entière** (`test-ui/support/setup.ts`) ; les morceaux ont les leurs (`staged-page.test.tsx`). Jest n'a pas le React
  Compiler : un composant s'y redessine plus que dans l'app.

## 4. Premières mesures (29 décembre 2026)

Elles ont dit par quoi commencer. Les durées de cette section sont celles d'avant la section 2, sur un iPhone simulé : les deux bancs ne se comparent pas.

### Ce qui a été mesuré, et comment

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

### Les attentes, de la plus gênante à la moins gênante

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

### Toutes les mesures

#### Ouvrir l'app

| | Médiane | Les cinq |
|---|---|---|
| Accueil lisible, textes déjà copiés | 1 200 | 1 154, 1 198, 1 200, 1 346, 1 230 |
| Tout premier lancement : accueil lisible | 1 204 | 1 173, 1 204, 1 139, 1 387, 1 351 |
| Tout premier lancement : textes de la messe copiés et contrôlés (18,9 Mo) | 895 | 875, 895, 839, 1 071, 982 |
| Tout premier lancement : bibliothèque copiée et contrôlée (83,8 Mo, app d'essai) | 1 787 | 1 821, 1 680, 1 649, 1 787, 1 969 |

Compté depuis le début du code de l'app : le temps d'iOS et d'Expo Go avant lui n'y est pas. **La copie ne dit rien d'un téléphone** :
ici, les bases viennent du Mac et vont sur son disque. L'accueil s'affiche avant la fin de la copie de la bibliothèque.

#### Onglets et écrans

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

#### Messes, heures et chapitres, par leur adresse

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

#### Chercher, lettre après lettre

Mots tapés : « sanctus », « berger », « paris ». Première fois ; ensuite, les durées sont les mêmes à 40 ms près, sauf les deux pointes des villes.

| Recherche | Première réponse | Réponse complète |
|---|---|---|
| Noms de l'app (prières, saints, livres) | 20 à 30 | 20 à 30 |
| Mots latins de la messe | 295 à 374 | 295 à 374 |
| Mots de la Bible, à partir de deux lettres | 297 à 364 | 576 à 720 ; dernier changement à 1 121 pour « be » |
| Ville ou église | 37 ou 38 ; 144 à la première lettre, 514 à la quatrième | la même |

## 5. Pas mesuré

- **Un vrai téléphone, et l'app compilée**, iPhone ou Android. Donc aucun objectif n'est encore déclaré tenu.
- **Le défilement** (messe, Matines, Bible, carte) : ni un simulateur ni le banc ne disent si un téléphone perd des images.
- **Ce que fait la couche native** : placer, dessiner, afficher. Le banc ne compte que les vues.
- **La copie des textes sur un vrai téléphone**, au tout premier lancement.
- L'annuaire complet des églises, avec OpenStreetMap ; la fiche d'une église. La batterie.

Regardé, et laissé tel quel :

- charger le code au départ : 25 ms pour tous les modules du vrai code Android (2 100), le plus lent 2 ms ;
- geler les onglets cachés : à juger sur un téléphone ;
- un autre journal pour la base des préférences : ce qu'on efface n'y serait plus écrasé aussitôt ;
- les images, 720 points au plus, et le contrôle des bases à l'installation.

## 6. Mesurer sur un vrai iPhone

Il faut : l'iPhone branché au Mac, un compte Apple dans Xcode pour signer l'app, CocoaPods, et de la place sur le disque pour la compiler.
Rien de cela n'est en place au 29 décembre 2026 (**vérifié** : aucune signature, pas de CocoaPods, 15 Go libres).

L'app de mesure devra porter un autre identifiant que Vigilia : installée à part, elle ne touche pas aux notes ni aux réglages de la personne.

L'instrument est jetable et n'entre pas dans l'app : un script chargé avant React note l'heure de chaque rendu et le nombre de lettres
posées, un autre ouvre les écrans l'un après l'autre. Il ne garde que des durées et des nombres, sur l'appareil, et n'envoie rien. Il est sur
le Mac de Nadley, avec les mesures brutes (`.cache/performance/`, hors de Git).

## 7. Ensuite

**Mesurer sur un vrai iPhone et un vrai Android**, app compilée : ouvrir l'app, la messe du jour, Matines, un long chapitre ; chercher dans la Bible et dans
les livres ; faire défiler. C'est ce qui dira si les objectifs de la section 1 sont tenus.

Pour la suite : un gain se mesure avant et après sur la même machine, et s'écrit dans son commit. Pas de gain mesuré, pas de changement. Le texte affiché
reste le même au mot près, et aucune animation ne s'enlève pour gagner du temps. Le contrôle des bases à l'installation reste.
