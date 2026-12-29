# 0009. Architecture de l'app

- Date : 2026-12-23
- Statut : acceptée (décisions techniques déléguées ; maquette acceptée par le propriétaire)
- Phase : 3, « Design et socle de l'app », et 4, « Aujourd'hui, messe, calendrier »
- Liens : ADR [0001](0001-expo-typescript.md), [0002](0002-sans-backend-ni-compte.md),
  [0003](0003-sqlite-embarque-et-liste-blanche-des-droits.md), [0007](0007-schema-definitif-du-contenu.md),
  [0008](0008-moteur-du-calendrier-et-de-la-messe.md) ; [design-system.md](../design-system.md),
  [parcours-utilisateur.md](../parcours-utilisateur.md), [architecture.md](../architecture.md)

## Contexte

- Le moteur calcule un jour et sa messe, de façon synchrone, sur une base SQLite de 19 Mo.
- Le propriétaire a choisi, écran par écran, entre deux maquettes, puis accepté leur fusion le
  23 décembre 2026 : la page de missel de l'une, la lumière et la navigation de l'autre.
- L'app doit s'ouvrir hors ligne, sans compte, et se lire dans une église sombre, à 200 %, ou au lecteur
  d'écran.

## Décisions du propriétaire (3 décembre 2026)

- Polices Cormorant et EB Garamond (licence OFL 1.1), par les paquets `@expo-google-fonts`. Seules les
  graisses employées sont embarquées et déclarées dans `content/sources/assets.json`.
- Rester sur **Expo Go** : aucun module natif qui en est absent. SQLCipher attend la phase 8 (remplacé depuis
  par le chiffrement du téléphone, décision du 25 décembre 2026 : [ADR 0013](0013-carnet-de-confession.md)).

## Choix techniques

| Sujet | Choix | Écarté, et pourquoi |
|---|---|---|
| Réglages, position de lecture | `expo-sqlite/kv-store`, lecture synchrone au premier rendu | MMKV (spécification) : module natif absent d'Expo Go |
| Effacement des préférences | `PRAGMA secure_delete` dès l'ouverture : SQLite écrase ce qu'il efface | `VACUUM` après l'effacement : s'il échouait, l'app dirait que rien n'a changé alors que tout est effacé |
| Reprise au lancement | `+native-intent.ts` donne au routeur la messe quittée depuis moins de trois heures, avant tout rendu. Un lien garde son écran. Sur Android, la messe et l'office passent par Aujourd'hui, qui les rouvre derrière une page vide : le « Retour » du téléphone y mène (27 décembre 2026) | Rediriger depuis Aujourd'hui : cet écran paraîtrait un instant |
| Livraison de la base | Actif du paquet (`assets/content/contenu.db`, copié par `npm run contenu:app`), jamais versionné | Téléchargement au lancement : l'app doit marcher sans réseau |
| Installation de la base | Copie vers un fichier « .partiel », MD5 comparé à celui de l'actif, puis renommage. Le nom porte l'empreinte : le fichier final n'existe que vérifié. L'ancienne version reste jusqu'à l'ouverture de la nouvelle | `importDatabaseFromAssetAsync` : ni atomique, ni contrôlé. `quick_check` seul : ne voit pas un octet changé (mesuré) |
| Lecture | `expo-sqlite` synchrone, `query_only`, dans une transaction ouverte jusqu'à la fermeture | API asynchrone : le moteur est synchrone (ADR 0008) |
| Recherche | Index FTS5 dans une base à part, construit après le premier affichage, effaçable | Index dans la base de contenu : elle n'est jamais réécrite |
| Recherche dans l'ordinaire (24 décembre 2026) | En mémoire, dans l'ordinaire composé de six ou sept messes : aujourd'hui (celle qu'on suivait, s'il y en a plusieurs), le prochain dimanche, le premier jour qui a le Gloria si ce dimanche ne l'a pas, les prochains Défunts, Pâques, les deux du Jeudi saint. Ensemble, elles disent chaque ligne de l'ordinaire d'une année (mesuré sur 366 jours). Refait si le jour, la messe suivie, la base ou les noms du pape et de l'évêque changent. L'adresse de la messe dit la partie et la ligne à ouvrir | L'ajouter à l'index : la base le garde en une section pleine de conditions, l'index ne connaît ni le jour ni les noms, et il faudrait le refaire chaque jour. Trois messes seulement (aujourd'hui, dimanche, Défunts) : le Gloria manquait 58 jours sur 366, le psaume 42 six jours, l'encensement presque toujours. Ouvrir au titre de la partie seulement : « Unde et memores » est loin sous celui du canon |
| Mise en forme des textes | Paquet pur `@vigilia/text-markup` : du texte de la base à des blocs, sans perdre un caractère | Dans le moteur : une retouche de style demanderait toute la comparaison avec Divinum Officium |
| Page de lecture | `ScrollView`, un bloc par enfant direct | FlashList (suggérée) : le fil a besoin des 18 positions exactes avant le premier défilement ; la messe compte environ 300 blocs. Reste le repli si le montage est trop lent |
| Montage d'une longue messe | En deux temps (`useDeferredValue`) : les 30 premiers blocs, puis la page entière en arrière-plan. D'un coup si une place est à reprendre | Tout d'un coup : 300 blocs retardent la première image |
| Lumière | Dégradés natifs (`backgroundImage`), **derrière** le texte, couleurs déjà fondues | `mixBlendMode` : ignoré avant Android 10, et deux couches plein écran par image |
| Lettrine | Fins de ligne calculées en JavaScript, à partir des chasses lues dans les polices | Mesure à l'écran (`onTextLayout`) : la première image serait fausse, puis sauterait |
| Feuilles du bas | `Modal` de React Native | Route `formSheet` : ne ferme pas le fond au lecteur d'écran sans voile |
| Taille du texte | `allowFontScaling={false}` et calcul en JavaScript, de 100 à 200 % du réglage du téléphone | Agrandissement d'Android : corps et interligne suivent deux courbes différentes |
| Écran couché | Permis (`orientation: default`), iPad compris. La largeur utile ôte l'encoche et les boutons une fois pour toutes (`useSafeWindow`) | Bloqué en portrait : une tablette posée sur un support se tient souvent couchée |
| Adresse inconnue | Retour à Aujourd'hui par `dismissTo` ; plan du site d'Expo Router coupé | `Redirect` : il empile une seconde copie des onglets. Page d'erreur d'Expo Router : en anglais |
| Lancement | Fond de fenêtre et écran de démarrage presque noirs pour tous | Fond clair : un éclair dans une église sombre. L'écran natif ne connaît pas le thème choisi dans l'app |

## Ce que l'app ne sait pas faire, et dit

- **Lecteur d'écran d'Android et latin.** React Native n'y déclare pas la langue d'un texte : TalkBack lit
  le latin avec la voix du téléphone. iOS reçoit la langue (`accessibilityLanguage`). Un module natif le
  corrigera quand l'app quittera Expo Go.
- **Barres effacées et Contrôle de sélection d'iOS.** Avec un clavier, atteindre une barre effacée la rappelle. Le
  Contrôle de sélection n'envoie pas ce signal : le réglage qui garde les barres y répond.
- **Traductions.** La base publique n'a que le latin. L'app part donc en latin seul, et dit une fois que les
  traductions viendront.
- **Office.** Complies d'abord (lot L18 de la phase 5), puis les huit heures quand le moteur les a composées en entier. Une
  heure est une page de lecture, comme la messe ; Matines sont de sa longueur. Seule l'heure ouverte se compose.

## Dépendance corrigée

`react-native-svg` demande `css-select` ^5, touché par une alerte de sécurité (« high », `domutils`).
`package.json` impose `css-select` ^7 à ce seul paquet. L'app n'importe pas `react-native-svg/css`, seul
module qui s'en sert. À ôter quand `react-native-svg` suivra.

## Tests des écrans

La spécification demande Vitest, React Native Testing Library et Maestro. **Jest s'ajoute à Vitest**, pour les
écrans seulement (choix laissé à la phase 3 par l'ADR 0001).

| Quoi | Outil | Dossier de `apps/mobile` | Commande |
|---|---|---|---|
| Logique pure, sans React Native | Vitest | `test/`, `test-content/` | `npm test`, `npm run test:contenu` |
| Écrans et navigation | Jest (`jest-expo`), React Native Testing Library | `test-ui/` | `npm run test:ui` |
| Parcours sur téléphone | adb, puis Maestro quand les écrans seront stables | | |

- **Pourquoi Jest.** `renderRouter`, l'outil de test de navigation d'Expo Router, appelle Jest et ne tourne pas
  sous Vitest. React Native est publié en Flow et en JSX : il lui faut Babel, que `jest-expo` règle. Aucun
  greffon de Vitest pour React Native n'est tenu par Expo.
- **Peu de tests**, un par comportement qui compte : routes, « Retour », lien profond, noms et états lus par un
  lecteur d'écran, réglages enregistrés, états de la base. Tout le reste se teste en Vitest, bien plus vite.
- **Vraies routes, vraie base.** `test-ui/support/` ne remplace que ce qui touche le téléphone : fichiers,
  préférences, dossier de l'index. `test:ui` exige donc la base publique, comme `test:contenu` ; la CI le lance
  dans le job « Contenu ».
- **Ce que Jest ne voit pas** : mise en page, polices, fluidité, voix du lecteur d'écran, modules natifs. À
  juger sur un appareil.
- **Versions fixées.** `jest-expo` 58.0.18, `@react-native/jest-preset` 0.88.2 et `test-renderer` 1.3.0,
  exactement. `jest-expo` demande le préréglage de la même version que React Native : sinon npm refuse l'ensemble. Les
  relever avec React Native, jamais seules (fait le 24 décembre 2026).
- **Audit.** `expo-router` déclare React Native Testing Library en dépendance facultative. npm ne range donc plus
  Jest parmi les seuls outils : `npm audit --omit=dev` le compte aussi. Aujourd'hui, aucune alerte « high » ; une
  alerte de Jest pourrait un jour faire échouer « Qualité » sans toucher l'app.

## Conséquences

- Un rendu se juge sur un appareil : captures dans les trois thèmes, à 100 et 200 %, à chaque PR visible.
- La table des chasses et les polices doivent rester d'accord : un test relance le script qui l'écrit.
- iOS n'est pas testé : le poste de développement est sous Windows. À faire sur un Mac. Avant tout build iOS :
  empêcher la sauvegarde iCloud de copier les préférences ([vie-privee.md](../vie-privee.md)).
