# @vigilia/mobile

L'app Android et iOS de Vigilia (nom provisoire), en Expo (SDK 58) et Expo Router. Hors ligne, sans compte.

## Ce que l'app fait

| Écran | Ce qu'on y trouve |
|---|---|
| Accueil (onglet) | La gravure du moment à la couleur du jour, la fête, la classe ; la prière du moment et la messe à une touche ; quatre tuiles, dont l'heure de l'office du moment ; le calendrier de la semaine ou du mois ; le verset et l'évangile du jour, les prières du matin ou du soir, le lendemain |
| Bible (onglet) | Les Bibles que l'app contient, une ou deux à la fois : chapitres, recherche, surlignage, notes, signets. Sans elles, le psautier latin de l'office |
| Découvrir (onglet) | La recherche, le temps liturgique, puis une tuile par partie : lectio divina, prières, chapelets, confession, heures, livres, saints, grandes fêtes. Une partie sans texte dans l'app n'a pas de tuile |
| Messe (onglet) | La messe entière, au fil, en latin, avec ses gravures : celle du jour ou d'un autre jour. Aller à une partie, voir la source d'un texte (garder le doigt sur son titre), changer sa taille, reprendre à la même ligne |
| Moi (onglet) | Un prénom et une image, les favoris, les intentions, le cahier, les versets gardés, le rappel de confession, « Votre cierge ». Tout reste sur le téléphone |
| Office | Les huit heures, au fil, en latin : celles du jour et, de minuit à 3 h, celles de la veille ; un autre jour, par un lien daté seulement. L'écran s'ouvre à l'heure du moment. La reprise à la même ligne, même passé minuit. Au-dessus des heures, le choix entre l'office du jour et le Petit Office de la Sainte Vierge |
| Évangile du jour | Son texte, en latin et en français si l'app l'a, le même passage dans la Bible, et la messe à une touche |
| Prière du matin, prière du soir | Les prières de la bibliothèque, ou celles de la base, en latin |
| Calendrier | Les jours à venir, le mois, l'année, et la fiche d'un jour. S'ouvre par la date de l'accueil ou de l'office, par « Changer de date » dans la messe, et depuis « Grandes fêtes » |
| Chercher | Ce que l'app contient, par son nom ; dessous, un mot, un titre de fête ou une référence dans le latin de la messe, ordinaire compris. Une prière de l'ordinaire ouvre la messe à sa ligne |
| Prières | Celles de la bibliothèque, par occasion, puis celles que la base possède, par groupe : le texte entier, sa source, sa taille. Une prière sans texte n'est pas dans la liste |
| Chapelets | Une prière par page : toucher la page avance, glisser recule. Chaque dizaine s'ouvre par la page de son mystère. En latin ; avec la bibliothèque, aussi en français, avec d'autres chapelets. La place reprise pendant trois heures |
| Angélus et *Regina cæli* | Une seule page : celui du jour, l'autre à une touche. Le texte de l'Angélus manque à la base : sans la bibliothèque, le *Regina cæli* seul, sans choix |
| Neuvaines | Une fête à venir, transfert compris, ou aucune ; les prières de chaque jour. L'écran dit le jour, d'après la date. Trois au plus ; finie, une neuvaine s'efface |
| Lectio divina | La Bible en 260 jours, en quatre temps : lire, méditer, prier, contempler. Le plan de la bibliothèque, sinon celui que l'app calcule. Demande une Bible en français |
| Confession | L'examen de conscience (avec la bibliothèque), « Se confesser pas à pas », le cahier, le rappel. L'examen, le cahier et la date de la dernière confession sont chiffrés ; sur une app Android compilée, essayé à l'émulateur seulement ([vie-privee.md](../../docs/vie-privee.md)) |
| Où se confesser | Les églises proches et leurs horaires, un filtre pour la messe traditionnelle ([eglises.md](../../docs/eglises.md)). Avec la bibliothèque ; sans fond de carte aujourd'hui, donc la liste seule |
| Livres, Les saints | L'étagère des livres et les vies de saints. Avec la bibliothèque |
| Réglages | Lumière, texte, langue, messe, chapelet, confort, noms du pape et de l'évêque, diocèse ([dioceses.md](../../docs/dioceses.md)), sources et licences. Données : les garder dans un fichier, les restaurer, tout effacer. Un réglage dont les textes manquent ne se montre pas |

« Avec la bibliothèque » : ces textes ne sont pas dans le dépôt (« La bibliothèque », plus bas). Sans eux, le dessin reste le même.

Le design : [design-system.md](../../docs/design-system.md), [ADR 0015](../../docs/decisions/0015-maquette-finale.md) et
[ADR 0016](../../docs/decisions/0016-le-melange-des-deux-versions.md). Les chemins :
[parcours-utilisateur.md](../../docs/parcours-utilisateur.md).

## Ce qu'elle ne fait pas encore

| Quoi | Phase | Ce que l'app dit d'ici là |
|---|---|---|
| Rappels des prières et des neuvaines | 6 | Rien ne les propose. Ceux d'une sauvegarde restaurée sont gardés ; l'app dit qu'ils ne sonnent pas. Le rappel de confession, lui, existe |
| Texte de l'Angélus, en latin | 6 | Rien : sans la bibliothèque, sa page montre le *Regina cæli* ; avec elle, l'Angélus en français seulement |
| Gestes de la messe, consignes du servant | 7 | Rien : ces réglages ne se montrent que si la bibliothèque a le missel. Son accord est à demander |
| Français des heures | 7 | Rien |
| Verrou du cahier, contenu caché dans l'aperçu des apps | 8 | Rien |

Un texte absent s'affiche absent. L'app n'en invente aucun.

## Ouvrir l'app sur Android

L'app n'emploie que des modules présents dans **Expo Go** (choix du propriétaire, 3 décembre 2026).

Guide pas à pas pour un vrai téléphone, avec le mode avion et la liste d'essai :
[essai-sur-telephone.md](../../docs/essai-sur-telephone.md).

1. À la racine du dépôt, une seule fois :

   ```powershell
   npm install
   npm run contenu        # construit la base publique (réseau la première fois)
   ```

2. Installer Expo Go depuis le Play Store, sur le téléphone ou dans l'émulateur. Il doit prendre en charge le
   SDK 58 : le Play Store ne propose que la version du dernier SDK.
3. Au choix :
   - `npm run start -w @vigilia/mobile`, puis scanner le QR code avec Expo Go (même réseau Wi-Fi) ;
   - `npm run android -w @vigilia/mobile`, avec un émulateur démarré ou un téléphone branché en débogage USB
     (visible dans `adb devices`).

Avant ces commandes, couper les statistiques d'usage de l'outil d'Expo : `$env:EXPO_NO_TELEMETRY = "1"`.

Au premier lancement, l'app copie ses textes dans le téléphone et les contrôle. Il faut environ 30 Mo libres. Si elle est livrée
avec la bibliothèque, elle la copie ensuite ; elle demande alors 160 Mo libres.

### « Base absente »

Metro a besoin de `apps/mobile/assets/content/contenu.db`, une copie de `content/build/public.sqlite`. Elle n'est
jamais versionnée. `npm run contenu:app` la fait ; `start`, `android` et `ios` le lancent d'abord, tout seuls.

- « Base absente. Lancez d'abord : npm run contenu » : la base publique n'est pas construite.
- Une base privée, ou d'un autre schéma, est refusée.
- `npx expo …` lancé à la main ne passe pas par là : lancer `npm run contenu:app` avant.
- La base publique a changé : relancer `npm run contenu:app`. L'app voit une autre empreinte et installe les
  nouveaux textes.

### La bibliothèque

Le dépôt n'a que six de ses sources, dans `content/bibliotheque/` : les Bibles Fillion, Crampon (1894) et Glaire, la Chaîne d'or et les
méditations du chapelet
([ADR 0016](../../docs/decisions/0016-le-melange-des-deux-versions.md)). Les autres sont dans `content/private/bibliotheque/`, hors de Git.
Dans un clone, l'app garde le même dessin, avec les textes de la base publique.

`npm run contenu:bibliotheque`, une fois, puis après chaque changement de `content/bibliotheque`, de `content/private/bibliotheque` ou d'une fiche. Le lancement la
copie dans l'app. Elle ne prend que les sources `libre` et `licence_ouverte`. Jamais construite, l'app en reçoit une vide.

`npm run contenu:bibliotheque -- --prive`, puis `npm run start:prive -w @vigilia/mobile` : la même construction, avec toutes les
sources, pour un essai sur son propre téléphone. Ensuite, `start`, `android`, `ios` et `contenu:app` s'arrêtent plutôt que de
l'effacer ; `npm run contenu:app -- --publique` remet la publique.

## Commandes

À lancer depuis la racine du dépôt.

| Commande | Rôle | Base publique ? |
|---|---|---|
| `npm run start -w @vigilia/mobile` | Lance Metro et affiche un QR code | oui |
| `npm run start:prive -w @vigilia/mobile` | Même chose, avec la bibliothèque privée | oui |
| `npm run android -w @vigilia/mobile` | Lance Metro et ouvre l'app sur l'appareil Android ou l'émulateur | oui |
| `npm run ios -w @vigilia/mobile` | Même chose sur iOS : demande un Mac | oui |
| `npm run contenu:app` | Copie la base publique dans les actifs de l'app | oui |
| `npm run typecheck -w @vigilia/mobile` | Types | non |
| `npm run lint -w @vigilia/mobile` | ESLint, aucun avertissement toléré | non |
| `npm run test -w @vigilia/mobile` | Logique pure (Vitest) | non |
| `npm run test:contenu -w @vigilia/mobile` | Logique pure sur les vrais textes (Vitest) | oui |
| `npm run test:ui -w @vigilia/mobile` | Écrans et navigation (Jest) | oui |

## Organisation de `src/`

Un dossier, un rôle. Raisons des choix : [ADR 0009](../../docs/decisions/0009-architecture-de-l-app.md). Vue
d'ensemble : [architecture.md](../../docs/architecture.md), « L'app ».

| Dossier | Rôle |
|---|---|
| `app/` | Routes d'Expo Router. Une route ne fait que poser son écran ; `_layout.tsx` pose les fournisseurs, dans l'ordre. `+native-intent.ts` dit où ouvrir l'app, `+not-found.tsx` renvoie une adresse inconnue à l'accueil |
| `screens/` | Un dossier par écran : `today` (l'accueil), `bible`, `discover` (Découvrir et le temps liturgique), `mass`, `me` (Moi et le profil), `office`, `gospel`, `feasts`, `calendar`, `search`, `settings`, `prayers`, `moment` (prières du matin et du soir), `rosary` (grains, gestes et mesures dans des `.ts` purs), `lectio`, `confession` (examen, cahier, rappel), `churches` (Où se confesser), `books`, `saints`, `installation` |
| `sheets/` | Feuilles du bas communes à plusieurs écrans : liste des parties, source d'un texte, réglages de lecture (interligne compris, à la messe aussi), signaler une erreur. `reading-controls.tsx` : la barre de lecture et sa liste |
| `gravures/` | Quelle gravure pour un jour, une heure, un évangile ; la dessiner à l'encre voulue. `gravure-names.ts` et `gravure-files.ts` sont écrits par un script |
| `content/` | Installer la base de contenu, l'ouvrir, dire où elle en est |
| `library/` | La bibliothèque, seconde base : l'installer, l'ouvrir, y lire Bibles et documents ([architecture.md](../../docs/architecture.md), « La bibliothèque ») |
| `companion/` | Les textes que les écrans montrent : ceux de la bibliothèque, sinon ceux de la base publique (`use-texts.ts`, `public-devotions.ts`, `public-rosaries.ts`) ; plan de la lectio (`lectio-plan.ts`) ; examen, cahier, lectio et rappel gardés sur le téléphone (`diary.ts`, `diary-store.ts`, `diary-vault.ts`) |
| `churches/` | Églises : lecture de l'annuaire, distance, prochaine confession, carte, horaires demandés à Confessio (`confessio-update.ts`), lieux écartés (`excluded-places.ts`) ([eglises.md](../../docs/eglises.md)) |
| `dioceses/` | Diocèse où l'on est, son évêque, et les noms que le canon dit ([dioceses.md](../../docs/dioceses.md)) |
| `personal/` | Prénom, image, favoris, intentions, jours de prière : gardés avec les réglages, et dans la sauvegarde |
| `liturgy/` | Le moteur pour l'app : calculs gardés en mémoire, jour décrit en mots français, changement de jour |
| `devotions/` | Prières hors de la messe : catalogue d'adresses, lecture de leurs textes, pas du chapelet et place gardée, Angélus ou *Regina cæli*, neuvaines ([devotions.md](../../docs/devotions.md)) |
| `confession/` | Carnet de confession : document, ouverture et fermeture, phrases, points du propriétaire (`owner-choices.ts`) ; coffre chiffré et sa clé (`vault.ts`, `device-vault.ts`). Le coffre garde l'examen, le cahier et la date de confession (`companion/diary-store.ts`) ; ni verrou, ni écran ([ADR 0013](../../docs/decisions/0013-carnet-de-confession.md)) |
| `search/` | Index de recherche, dans sa propre base ; recherche en mémoire dans l'ordinaire ; requêtes, extraits, prochain jour d'un texte |
| `device/` | Ce qui touche le téléphone sans rien dessiner : vibrations (`haptics.ts`), presse-papiers, position, image à partager |
| `preferences/` | Réglages et place de lecture, gardés sur le téléphone ; ce qu'on efface est écrasé (`secure_delete`). `set-all.ts` : écrire plusieurs valeurs, tout ou rien |
| `reminders/` | Rappels : formes, plan, heure de la montre, lecture. Seul celui de confession est confié au téléphone (`notification-port.ts`, `reminder-post.ts`) ; ceux des prières n'ont pas d'écran |
| `backup/` | Sauvegarde : prendre les données, écrire le fichier, le contrôler, le restaurer ; ménage de l'ouverture. `backup-port.ts` : seul à toucher les fichiers, le dossier choisi et la feuille de partage |
| `prayer-text/` | Un texte prié à l'écran : appels aux prières communes, blocs, lettrines, coupure des lignes, signes |
| `reading/` | Page de lecture : largeur de la colonne, défilement, repères, sauts, barres qui s'effacent, écran gardé allumé |
| `light/` | Le fil et ses pastilles ; la lampe et sa lueur, si « Éclairer la partie en cours » est allumé |
| `navigation/` | Les cinq onglets et leur barre, « Retour », barre de lecture, messe, office ou chapelet à reprendre au lancement (`launch-resume.ts`, `latest-place.ts`), lien touché pendant le démarrage (`early-address.ts`) |
| `theme/` | Couleurs, mesures, polices, durées ; encres et bandeaux du jour (`day-palette.ts`) ; thème de la fenêtre et démarrage |
| `layout/` | Forme de l'écran : étroit, large, échelle du texte |
| `accessibility/` | Mouvement réduit, lecteur d'écran, annonces |
| `ui/` | Pièces communes : charpente d'un écran (`page.tsx`), texte, boutons, cartes à gravure, lignes, feuille, icône, mots liturgiques |

À côté de `src/`, `plugins/` change le projet natif au moment de le créer. `with-no-data-transfer.ts` exclut les données de l'app des
sauvegardes et des transferts d'Android ; il reste le premier de la liste d'`app.json`, pour s'appliquer en dernier.
`with-firebase-off` interdit à Firebase, venu avec `expo-notifications`, de démarrer seul.

`modules/device-guard` est un module natif à nous, en Kotlin, pour Android seulement et sans aucune permission : une clé du Keystore, qui
n'en sort pas, emballe celle du coffre. `npx expo run:android` le trouve seul. Expo Go ne l'a pas, et s'ouvre quand même.

**Compiler l'app Android** (fait sur un Mac M1, le 29 décembre 2026 : JDK 17, plateforme 37.0, build-tools 36.0.0 et 37.0.0, NDK 27.1.12297006,
CMake 3.22.1 ; `JAVA_HOME` et `ANDROID_HOME` les désignent). Compter 15 Go libres, et une demi-heure la première fois. Depuis `apps/mobile` :

- `npx expo run:android` : app de développement, sur l'émulateur ou le téléphone branché (**pas essayé** : l'émulateur d'essai n'a reçu que
  des apps compilées par Gradle) ;
- `npx expo prebuild -p android --no-install`, puis, dans `android/`, `./gradlew :app:assembleRelease
  -PreactNativeArchitectures=arm64-v8a` : app « release », sans Metro, signée par la clé d'essai de React Native. Jamais pour un store.

Expo crée `android/`, que Git ignore, et change deux lignes de `package.json` (« android » et « ios ») : ne pas les committer. La CI ne
compile pas l'app : un changement de `modules/device-guard` se compile et s'essaie à la main (ADR 0013, section 12, « État des lots »).

Relire le manifeste sans compiler : copier l'app hors du dépôt, puis, depuis cette copie, `node ../node_modules/expo/bin/cli prebuild
--platform android --no-install`, avec `EXPO_OFFLINE=1` et `EXPO_NO_TELEMETRY=1`. Sous Windows, `node_modules` se place **à côté** de
la copie, jamais dedans : Expo y chercherait ses fichiers sans fin, par les liens des paquets `@vigilia/*`.

Trois règles :

- **La logique est à part du dessin.** Un module pur est un fichier `.ts` qui n'importe ni `react-native` ni Expo,
  et dont les imports portent l'extension `.ts`. Il reçoit ce dont il a besoin en argument : fichiers, base,
  horloge. Vitest le lit tel quel.
- **Aucune valeur en dur dans un composant** : couleurs, espacements, tailles et durées viennent de `theme/`
  ([design-system.md](../../docs/design-system.md)).
- **Le journal ne dit pas la prière** : un `console.warn` ne nomme ni le jour, ni la messe, ni une prière.

Une prière hors de la messe : `screens/prayers/prayer-list.ts` donne la liste, `prayer-frame.tsx` la page (« Retour », les réglages de
lecture et le cœur en haut, la colonne de la messe, « Source » après le texte), `prayer-body.tsx` le texte lu dans la base. Une clé
inconnue ramène à la liste.

La page de la messe a trois particularités :

- `screens/mass/mass-place.ts` décide quelle place se garde : celle de la messe du jour, ou de demain (messe de minuit) si
  aucune place du jour n'attend. Couper « Reprendre » l'oublie.
- `reading/use-staged-page.ts` monte une longue messe en deux temps : 30 blocs, puis la page entière. Un saut demandé
  entre les deux attend la page entière. Une place à reprendre fait tout monter d'un coup.
- `screens/mass/requested-place.ts` lit l'endroit que l'adresse demande : `/messe?date=2026-12-23&messe=1&partie=canon&ligne=35`.
  `partie` est une clé de `MASS_PART_KEYS`, `ligne` le rang d'un bloc dans la partie. Il passe avant la place à reprendre,
  que « Revenir à » garde ; il sert une fois, puis sort de l'adresse. Une partie inconnue, ou que cette messe omet, est
  ignorée.

Six règles de mise en page, chacune née d'un défaut vu à l'écran (25 décembre 2026, émulateur Android, Expo Go) :

- **La largeur utile vient de `layout/use-safe-window.ts`**, qui part de la taille mesurée de l'app (`useSafeAreaFrame`). Dans
  Expo Go sous Android, `useWindowDimensions` a déjà ôté l'encoche et les barres ; ailleurs, non : l'encoche s'y ôtait deux
  fois. Un dessin qui suit un cadre prend sa place par `onLayout`.
- **Un arrêt de la page ne vient pas toujours du lecteur** (`reading/page-rest.ts`). Téléphone tourné, la page est recoupée et
  bouge toute seule. La ligne tenue ne se relève que si le lecteur a bougé ; sinon elle se remet à sa place. Le défilement se
  mesure (`ContentRuler.scrollY`) : Android perd parfois le dernier événement. Un geste au bout de la page ne la fait pas
  défiler : son début demande déjà un arrêt.
- **Un texte de plusieurs mots n'a pas de case à sa mesure.** React Native mesure la chasse des lettres, Android 15 coupe
  d'après leur encre, et une fraction de point suffit. Dans une rangée : `flexGrow: 1`. Si le cadre doit épouser le texte
  (nom d'un livre, date soulignée) : une espace insécable à la fin (`screens/bible/bible-header.tsx`,
  `screens/office/hour-cover.tsx`). React Native 0.88 le corrige ; Expo Go 58.0.6, non.
  Un paragraphe qui remplit sa ligne au point près peut donc chevaucher le suivant dans Expo Go : trop rare pour un
  contournement (dette connue de `CLAUDE.md`).
- **La hauteur d'une feuille est en dp, jamais en « % »** (`ui/bottom-sheet.tsx`). Android ouvre la fenêtre sans la place des
  barres, puis l'agrandit ; un pourcentage ne se recalcule qu'au premier changement du contenu, sous le doigt.
- **Un texte serré est une vue neuve quand le thème ou ses mots changent** (`key`, dans `ui/app-text.tsx` ; dans `prayer-text/`,
  le thème seul, car la page est refaite avec l'heure ou la messe). Serré : un titre, ou un texte dont l'appelant donne
  l'interligne. Repeint à sa place, un texte se coupe à sa boîte malgré `overflow: 'visible'`, et perd son soulignement : le
  trait d'un lien est donc celui de sa case (`ui/button.tsx`). Le titre d'une feuille, réécrit quand son contenu change, a une marge
  intérieure reprise à l'extérieur (`ui/bottom-sheet.tsx`) : le remède à donner à un autre titre qui se couperait. Vu dans
  l'Expo Go 58.0.6 ; React Native 0.88.2 le corrige (lu dans son code ; **supposé** pour un vrai build).
- **Pas de `top: '50%'` dans une ligne qui a une marge intérieure** : Yoga compte sans elle. Centrer dans une vue qui prend
  toute la hauteur (`sheets/parts-sheet.tsx`).

La page d'une heure de l'office réemploie celle de la messe (`reading/`, `prayer-text/`, `sheets/`). Ce qui lui est propre,
dans `screens/office/` :

- `hours.ts` : noms des heures, et la table de l'heure du moment. `test-content/screens/office/` échoue si une heure rend une
  part non assemblée.
- `hour-request.ts` : de l'adresse (`/office?date=2026-12-23&heure=complies`) à l'heure montrée, l'heure que nomme
  l'accueil, et le passage de minuit. Une demande servie quitte l'adresse : sans cela, la même, faite deux fois, ne
  mènerait nulle part.
- `liturgy/office-book.ts` : le livre lu, office du jour ou Petit Office (`/office?livre=vierge`). Il est dans l'adresse d'une
  heure (`HourAddress`), donc dans la clé de sa page et dans sa place gardée : un livre ne reprend pas la place de l'autre. Un jour ou une
  heure demandés sans livre sont de l'office du jour. Le Petit Office n'a en tête que son nom ; son texte vient de
  `AppEngine.littleOfficeHour`.
- `hour-heading.ts` : la tête. Le titre est celui du jour de l'office, comme sur l'accueil (`readOfficeTitle`) : le moteur
  y ajoute la semaine du mois et les Quatre-Temps de septembre. Un soir qui dit un autre office que Laudes de ce jour (samedi
  23 décembre) prend le titre du fichier de cet office. « Premières » et « Secondes Vêpres » se lisent dans l'office que rend le
  moteur pour ce soir et pour la veille, mémoires comprises (`AppEngine.hourOffice`, sans texte).
- `use-hour-place.ts`, `hour-place.ts` : la place dans l'heure. La page de lecture dit si la dernière ligne du texte est à
  l'écran (`RestPlace.isEndInView`) : la place s'oublie alors, l'heure est dite. La messe reçoit la même chose et ne s'en sert pas.
- `hour-page-parts.ts` : les parties de la page, celles du moteur. Trois changements : chaque nocturne en est une ; un titre
  que la base met en tête du texte (« Hymnus », à Laudes) devient l'étiquette de sa partie ; les petites heures et Complies
  du Petit Office, écrites en entier dans la base, retrouvent leurs parties d'après leurs étiquettes.
- `hour-page.ts`, `hour-passages.ts` : de l'heure composée aux blocs à montrer. Aucun caractère du moteur ne se perd.
- `hour-part-names.ts` : noms français des parties et des leçons, à valider par le propriétaire.
- `hour-engravings.ts` : où une gravure se pose dans le texte. Elle est un bloc de plus : aucun texte ne change de place. La messe
  a le même fichier, `screens/mass/mass-engravings.ts`.
- Les psaumes d'une partie qui en a plusieurs, et les leçons, sont des étapes (`isStep`) : les flèches s'y arrêtent, comme la
  feuille des parties les liste (`reading/reading-marks.ts`, `findNeighbourStep`).
- `office-screen.tsx` : la tête s'affiche d'abord, l'heure se compose après cette première image. Seule l'heure ouverte se
  compose, jamais les huit d'avance.
- Longueur des pages en 2026, médiane et maximum : Matines, 291 et 455 blocs (25 décembre) ; la messe, 303 et 587 (4 avril), sans
  compter sa tête. Le montage en deux temps de la messe sert donc tel quel. Pas mesuré sur un téléphone.
- Durée du 25 décembre 2026, composition et page, sous Node 22, poste partagé : 5 à 6 ms pour Matines, 1,5 à 2,2 ms pour
  chacune des autres (médiane de 15 fois) ; première heure après l'ouverture de la base, environ 50 ms.
- Complies seules, mesurées sous Node 22, sur un poste chargé à 100 % (25 décembre 2026), composition et page ensemble :
  médiane de 5 à 6 ms par jour en 2026, 95e centile de 37 à 77 ms selon le lancement ; le premier jour après l'ouverture, 80
  à 200 ms, lecture de la base comprise. L'objectif de la spécification (moins de 50 ms) est donc tenu en médiane, pas au premier jour. Pas mesuré
  sous `--jitless`, ni sur un téléphone.

L'ordinaire se cherche à part de l'index, car la base le garde en une seule section pleine de conditions :

- `search/witness-dates.ts` donne les jours à lire ; `screens/search/prepare-ordinary.ts` en choisit les messes et les
  compose, par tranches, à l'ouverture de la recherche. Un autre jour, une autre messe suivie ce jour-là
  (`screens/mass/followed-mass.ts`), une autre base, ou d'autres noms du pape et de l'évêque les font refaire.
- `screens/search/ordinary-prayers.ts` ne garde que ce qui se dit. Les propres, les inserts du canon et la préface commune
  sont déjà dans l'index, avec leur jour. Ce qu'un propre appelle (« Laus tibi, Christe ») est de l'ordinaire, bien que la
  page le montre avec le propre.
- `search/ordinary.ts` cherche dans une prière entière, même coupée en plusieurs lignes.
- Mesuré sous Node 24, sur un poste de bureau occupé (24 décembre 2026) : préparation, 100 à 180 ms en médiane (200 à
  600 ms la première fois) ; recherche dans l'ordinaire, 0,3 à 0,5 ms. L'attente à l'ouverture vient surtout des dates des
  textes (`search/date-of-file.ts`), environ 600 ms. Pas mesuré sous `--jitless`, ni sur un téléphone.

## Tests

| Dossier | Outil | Ce qu'il éprouve |
|---|---|---|
| `test/` | Vitest | Logique pure, avec un faux téléphone : installation des textes, recherche, réglages, lettrines, repères |
| `test-content/` | Vitest | La même logique sur la base publique : jours, messes, recherche, sources |
| `test-ui/` | Jest (`jest-expo`) et React Native Testing Library | Les écrans : ce qui s'affiche, ce qu'une touche ouvre |

Pourquoi deux outils : un écran demande Babel et les simulacres d'Expo, que Jest a et que Vitest n'a pas.

Page de lecture dans Jest : `test-ui/support/reading-page.ts` simule la hauteur des blocs et le défilement ; le test y donne
lui-même les gestes, les arrêts et le téléphone tourné.

Jest ne voit ni la mise en page, ni les polices, ni la fluidité, ni la voix du lecteur d'écran. Un rendu se juge
sur un appareil : captures dans les trois thèmes, à 100 et 200 %.

## Fichiers produits par un script

Depuis `apps/mobile`. Les deux premiers acceptent `--check`, qui compare sans écrire.

| Script | Ce qu'il écrit |
|---|---|
| `node scripts/build-signs-font.mjs` | La police Vigilia Signes (la croix ✠) |
| `node scripts/build-font-metrics.mjs` | `src/prayer-text/font-metrics.generated.ts` (texte prié) et `src/ui/title-metrics.generated.ts` (grands titres) : largeur de chaque lettre, lue dans les polices |
| `node scripts/build-images.mjs` | Icône et image de démarrage |
| `node scripts/build-gravures.mjs <dossier des gravures> <dossier de sharp>` | Les gravures (`assets/gravures/`), `src/gravures/gravure-names.ts` et `gravure-files.ts`. Les images de départ ne sont pas dans le dépôt, et `sharp` ne s'installe pas dans l'app |

Après chaque fichier refait : son SHA-256 dans `content/sources/assets.json`. Origine et licence de chaque police, image et
gravure : [ASSETS.md](ASSETS.md).

`node scripts/measure-export.mjs dist` donne la taille de chaque partie d'un export Android (`npx expo export
--platform android --output-dir dist`) : code, base, polices, reste. Avec `--check`, il échoue au-dessus d'un plafond de
`export-budget.json` ; il refuse aussi une base qui n'est pas publique. La CI le fait. `dist` contient des textes : ne pas le partager.

`node scripts/search-marker.mjs <vide> <apres>` cherche une phrase témoin et la clé du coffre dans les fichiers pris sur un téléphone
d'essai (ADR 0013, section 10, essais E1, E2 et E7). `<vide>` : ces fichiers avant la première note ; `<apres>` : ensuite. Code 0,
introuvable ; 1, trouvé ; 2, la recherche ne prouve rien. Jamais avec de vraies notes.

## Configuration (`app.json`)

- **Identifiants provisoires** : `ios.bundleIdentifier` et `android.package` valent `org.vigilia.app`. Ils ne
  changent plus après la première publication : **à confirmer avant** (phase 12), avec le nom définitif et le
  domaine de l'association.
- **Permissions Android** : `blockedPermissions` retire `READ_EXTERNAL_STORAGE`, `WRITE_EXTERNAL_STORAGE`,
  et `SYSTEM_ALERT_WINDOW`, que le modèle natif d'Expo ajoute par défaut, et celles de Firebase et des pastilles d'icône. Restent
  `VIBRATE`, pour le chapelet ; la position (`expo-location`), pour « Où se confesser » et pour trouver le diocèse à l'ouverture d'une messe ; les notifications (`expo-notifications`), pour
  le rappel de confession ; `INTERNET`, pour les horaires de Confessio, et pour Metro en développement.
- **Sauvegarde Android coupée** : `android.allowBackup` vaut `false`. Sans ce réglage, Expo le met à `true`, et
  Android peut copier les données de l'app vers Google Drive ([vie-privee.md](../../docs/vie-privee.md)).
- **Sauvegarde iOS pas coupée** : à régler avant tout build iOS ([vie-privee.md](../../docs/vie-privee.md)).
- Permissions et sauvegarde ne s'appliquent qu'aux builds, pas à Expo Go.
- **Page technique d'Expo Router coupée** : `sitemap` vaut `false` dans le greffon `expo-router`. Sans ce réglage,
  `vigilia://_sitemap` montre la liste des écrans.
- **Pas de version web** : le site est un projet à part (`apps/website`). `platforms` vaut `["ios", "android"]` et
  `react-native-web` n'est pas installé.
- **Démarrage presque noir** pour tous (`#060301`) : l'écran natif ne connaît pas le thème choisi dans l'app.
- Routes typées (`typedRoutes`) et React Compiler (`reactCompiler`) sont actifs.

## Dépendances

- Ajouter ou changer un module : `npx expo install <paquet>` (version du SDK), puis `npx expo-doctor`, qui repère
  un React en double.
- `react-dom`, `react-native-gesture-handler`, `react-native-reanimated` et `react-native-worklets` sont fixés aux
  versions du SDK 58 : `expo-router` et ses modules les attendent. Sans eux, npm en installe d'autres, dont un
  second React. `react-dom` n'entre pas dans le bundle Android.
- `npx expo install` reformate `app.json`, y ajoute parfois un greffon (celui d'`expo-sharing` ne fait rien sans option :
  ôté), et peut récrire d'autres entrées de `package-lock.json`. Relire les deux diffs, et n'y garder que le nouveau paquet.
- Un module absent d'Expo Go demande une app compilée (`npx expo run:android`). Un seul l'est : `modules/device-guard`, qui garde la clé
  du coffre sur Android. Dans Expo Go, cette clé va dans `expo-secure-store`, pour essayer seulement.
- `expo-secure-store` est exclu de l'app Android compilée (`expo.autolinking`, dans `package.json`), et doit le rester : lire peut y
  détruire la clé. Lot C6 de l'[ADR 0013](../../docs/decisions/0013-carnet-de-confession.md).

## Vérifié, pas testé

- **Vérifié le 3 décembre 2026** : l'app vide de la phase 0 s'ouvre dans Expo Go **58.0.6** sur l'AVD `Pixel_9`
  (Android 16). Expo Go venait de sa publication officielle (`github.com/expo/expo-go-releases`), SHA-256 contrôlé.
- **Vérifié le 29 décembre 2026** : l'app compilée par Gradle, « release », s'ouvre et garde l'examen et le cahier chiffrés à l'émulateur,
  sous Android 16 et 11 ; son manifeste est relu ([ADR 0013](../../docs/decisions/0013-carnet-de-confession.md), section 12).
- **Pas testé** : iOS (le poste de développement est sous Windows) ; une app Android compilée, sur un vrai téléphone.
