# 0014. Design de la maquette D

- Date : 2026-12-26
- Statut : remplacée par l'ADR [0015](0015-maquette-finale.md) sur la branche de Nadleycode. Avant : acceptée par le propriétaire (maquette, puis app essayée sur son téléphone, le même jour)
- Phase : 3, « Design et socle de l'app » ; touche aussi la messe, l'office, les prières et le chapelet
- Liens : ADR [0009](0009-architecture-de-l-app.md) (en partie remplacée ici),
  [0011](0011-choix-de-la-bible-francaise.md) (Bibles), [0012](0012-devotions-et-rappels.md) (prières et chapelet) ;
  [design-system.md](../design-system.md), [parcours-utilisateur.md](../parcours-utilisateur.md),
  [sources-et-droits.md](../sources-et-droits.md)

Le numéro 0013 est réservé au carnet de confession, préparé sur une autre branche.

## Contexte

- L'app suivait la maquette C, acceptée le 23 décembre 2026 : une page de missel, une lampe qui descend le long d'un fil,
  quatre onglets.
- Le propriétaire avait sa propre page. Il a voulu la **mélanger** avec l'app : la maquette D.
- Il l'a acceptée le 26 décembre 2026 (« code le »). Codée le même jour, puis essayée sur son téléphone : « c'est bon pour
  moi ».
- Le moteur, les textes et les règles de lecture ne changent pas. Seuls changent le visage de l'app et ses chemins.

## Décisions du propriétaire

| Sujet | Choix | Ce qui est remplacé ou écarté |
|---|---|---|
| Polices | **Noto Sans** pour les titres et tout ce qui se touche ; **EB Garamond** pour tout ce qui se lit, lettrines comprises | Cormorant pour les titres et les lettrines (maquette C) |
| Onglets | Cinq : **Accueil · Bible · Découvrir · Messe · Moi**. L'office et les prières s'ouvrent depuis Accueil et Découvrir | Quatre onglets : Aujourd'hui, Messe, Office, Prières |
| Images | Des **gravures anciennes**, du domaine public ou sous CC0. **Jamais une image faite par une IA** | Aucune image (maquette C) |
| Barres | Sombres : la barre des onglets est brune ou noire dans les trois thèmes. La barre de lecture flotte au-dessus d'elle | De jour, une barre claire ; la rangée de lecture collée aux onglets |
| Parties d'une messe ou d'une heure | Le nom du lieu, au milieu de la barre de lecture, **ouvre la liste des parties**. Dessous, ce qui suit : « puis Kyrie ». Toucher l'onglet Messe déjà allumé l'ouvre aussi | Le mot « Parties » au-dessus du lieu, dans un bouton sur le côté, sans la suite |
| Lumière | Le halo de la partie en cours est **éteint au départ**. Il se rallume dans Réglages | Lampe et lueur toujours là |
| Mentions | **Aucun crédit ni note** au bas des écrans. Les crédits sont dans Réglages, « Sources et licences » | Lignes d'explication sous les pages |
| Fond clair | Crème, `RGB(244, 239, 228)` | Gris vert de la maquette C |

## Choix techniques

| Sujet | Choix | L'autre voie, et pourquoi non |
|---|---|---|
| Gravure | Un pochoir : l'encre dans le canal alpha d'un WebP de 720 px au plus. L'app donne la couleur par `tintColor` | Un fichier par couleur : bien plus lourd. Une image en gris : elle ne suit ni le jour ni le thème |
| Couleur d'une gravure | « L'image suit l'heure, la couleur suit le jour. » Encre et bandeau dans `src/theme/day-palette.ts` | Une couleur par écran, sans lien avec le jour |
| Thème Église | Ni gravure ni plage claire : les mots restent seuls | Gravures assombries : trop de lumière dans une église |
| Quelle gravure | Lue dans le titre latin du jour, ou dans la référence de l'évangile (`src/gravures/choose-gravure.ts`) | Une date ou une clé par gravure : à tenir à la main. Un jour sans gravure n'en montre pas |
| Bible et chapelet entiers | Une seconde base, la bibliothèque (`src/library/`), avec les droits de chaque texte | Dans la base de contenu : elle reste comparable à Divinum Officium |
| Prénom, image, favoris, intentions, jours de prière | Sur le téléphone, avec les réglages (`src/personal/`). « Effacer mes données » les efface ; la sauvegarde les contient, avec les marques et les notes de la Bible | Un compte : contraire à l'[ADR 0002](0002-sans-backend-ni-compte.md) |
| Onglets sans case | `/office` et `/prieres` gardent la barre du bas, et allument Découvrir | Écrans empilés sans barre : l'office perdrait la sienne |

## Ce qui reste de l'ADR 0009

- **Tous ses choix techniques** : Expo Go, `expo-sqlite/kv-store`, `secure_delete`, installation contrôlée des textes, lecture
  synchrone, index de recherche à part, `ScrollView`, montage en deux temps, reprise au lancement, feuilles `Modal`, écran
  couché, démarrage presque noir, Vitest et Jest.
- La **page de missel** : lettrines, rubriques en rouge et en italique, ℣ et ℟ en marge, légende des signes, omissions dites.
- Le **fil** : un trait fin en marge, une pastille rouge à chaque titre. La lampe et sa lueur existent encore, pour qui les
  rallume, et pendant l'installation des textes.
- Les trois thèmes, « Église » à une touche de l'accueil, la main gauche, 200 %, le lecteur d'écran.

Remplacé : la police Cormorant, les quatre onglets, l'accueil de la maquette C, la lumière allumée au départ.

## Ce qui n'entre pas dans l'app

L'app ne montre pas de case vide pour ces sujets, et n'écrit rien à la place.

| Quoi | Pourquoi |
|---|---|
| Français de la messe et des heures | Aucune traduction aux droits réglés et relue. La langue ne se choisit que si la base a du français |
| Gestes (à genoux, debout, assis) | À écrire d'après une source, puis à faire relire |
| Notes et explications | Personne ne les a écrites ni relues. Le réglage existe, l'écran ne le montre pas |
| Examen de conscience | Contenu doctrinal : relecture par une personne compétente d'abord |
| Vies de saints | Droits des recueils à établir |
| Églises et horaires | Données à trouver et à tenir à jour : phase 10 |

Les Bibles et les textes français du chapelet sont à part : ceux dont les droits ne sont pas réglés restent dans la
bibliothèque privée, jamais dans une app diffusée ([ADR 0011](0011-choix-de-la-bible-francaise.md),
[ADR 0012](0012-devotions-et-rappels.md), 1.1).

## Conséquences

- L'app pèse plus : 71 gravures, 7,3 Mo. Chacune a sa fiche dans `content/sources/assets.json`, contrôlée par
  `npm run verifier-droits`.
- Une gravure est un décor : le lecteur d'écran ne la voit pas. Elle ne porte jamais une information seule.
- La spécification refuse les « séries à ne pas casser ». La carte « Votre cierge » de l'onglet Moi compte pourtant les jours
  de suite. **À confirmer par le propriétaire** ([parcours-utilisateur.md](../parcours-utilisateur.md), « Questions encore
  ouvertes »).
- Les parcours de la maquette C écartaient cinq onglets, car leurs noms ne tenaient pas à 200 %. Ils passent maintenant sur
  deux rangées quand le texte est grand (`src/navigation/tabs.ts`).
- Aucun crédit au bas des écrans : tout repose donc sur « Sources et licences ». Celui des **Bibles** n'y est pas encore. La licence
  de la Crampon révisée (CC BY-SA) le demande : à faire avant toute diffusion.
- **Pas essayé avec ce design** : iPhone, tablette, TalkBack et VoiceOver.
