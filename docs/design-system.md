# Design system

État : **en service** depuis le 26 décembre 2026. Le propriétaire a accepté la maquette D : sa propre page, mélangée avec
l'app de la maquette C. Décisions : [ADR 0014](decisions/0014-design-de-la-maquette-d.md). Choix techniques :
[ADR 0009](decisions/0009-architecture-de-l-app.md).

## L'idée

**L'image suit l'heure, la couleur suit le jour.** Une gravure ancienne ouvre l'accueil : celle du matin, du midi, du soir ou
de la nuit. Son encre est à la couleur liturgique du jour. Le texte, lui, reste composé comme un missel.

- Accueil : la gravure du moment se fond dans la couleur du jour. La date, la fête, et deux boutons pour prier.
- Messe et heures : une page de missel, avec quelques gravures entre les prières.
- Un fil descend en marge du texte. Chaque titre y pose une pastille rouge.
- Église : aucune image. Les mots restent seuls, à l'encre ambrée.

La lampe qui descendait le long du fil est **éteinte au départ**. « Éclairer la partie en cours », dans Réglages, la
rallume, avec son halo et la nappe de la partie lue. À la messe des défunts et à l'action liturgique du Vendredi saint, elle
reste alors à sa place, éteinte. L'écran d'installation des textes la garde aussi.

## Principes

- **Le texte est la star** : l'interface s'efface. Pas de publicité, pas de mécanique addictive, pas de série à
  ne pas casser, pas de notification culpabilisante. Un point est ouvert : la carte « Votre cierge » (plus bas).
- **Identité entièrement originale.** Iter Fidei a servi à repérer des fonctionnalités : ni son nom, ni son logo,
  ni ses couleurs, ni sa mise en page, ni ses textes, ni ses captures.
- **Aucune image faite par une IA.** Une gravure ancienne, du domaine public ou sous CC0, avec sa fiche ; ou rien.
- **Aucun crédit ni note au bas des écrans.** Les crédits sont à un seul endroit : Réglages, « Sources et licences ». D'où
  vient un texte prié se lit au lien « Source », après lui.
- Prier dans une église sombre, d'une main, quand on voit mal ou qu'on ne connaît pas le latin.

## Où sont les valeurs

Aucune couleur, mesure ou durée partagée n'est écrite dans un composant.

| Quoi | Fichier (`apps/mobile/src/`) |
|---|---|
| Couleurs des trois thèmes, espacements par pas de 4 dp, rayons, traits, cibles, durées | `theme/tokens.ts` |
| Encres et bandeaux de couleur : celles du jour, celles des parties de l'app | `theme/day-palette.ts` |
| Polices, tailles de l'interface, plafonds en part de la largeur | `theme/typography.ts` |
| Seuils de mise en page (étroit, très étroit, large dès 700 dp, tablette dès 700 × 600 dp, échelle du texte) | `layout/screen-shape.ts` |
| Force de la lueur et couleurs fondues, quand la lampe est allumée | `light/lamp-color.ts` |
| Quelle gravure pour un jour, une heure, un évangile | `gravures/choose-gravure.ts` |
| Cinq couleurs de surlignage de la Bible | `screens/bible/highlight-paint.ts` |

## Thèmes

| Thème | Usage | Particularité |
|---|---|---|
| Clair | De jour | Crème, `RGB(244, 239, 228)`, encre presque noire |
| Sombre | De nuit | Brun presque noir. Les gravures gardent un papier clair, un peu éteint |
| Église | Église sombre | Noir chaud, encre ambrée, presque pas de bleu, aucune gravure, aucune plage claire. Les lettrines ne sont pas rouges : l'œil va au texte |
| Système | Au départ | Clair ou sombre, selon le téléphone. « Église » se choisit toujours à la main |

- **Les barres du bas sont sombres dans les trois thèmes.** Un trait rouge marque l'onglet allumé, avec un nom plus gras.
- Le lancement est presque noir pour tous : l'écran de démarrage ne connaît pas le thème choisi, et un éclair blanc
  gênerait toute une église.

## Couleur du jour

| Couleur | Encre d'une gravure | Bandeau |
|---|---|---|
| Blanc | `#6b5316`, un or sombre | `#7a6428` |
| Vert | `#1f4a2d` | `#2c5c3a` |
| Violet | `#431d60` | `#4d2569` |
| Rouge | `#7d1414` | `#8c1a1a` |
| Rose | `#86405a` | `#9a4c69` |
| Noir | `#1c1813` | `#1c1813` |

- Un jour blanc prend l'or : une encre blanche ne se verrait pas sur le papier. Sa **pastille** reste blanche.
- La couleur se dit aussi en **mots** (« rouge, 2ᵉ classe », « Violet ou rose ») sur l'accueil, dans la messe et dans le
  calendrier. La tête d'une heure de l'office ne l'écrit plus : à reprendre.
- Les parties de l'app ont leurs couleurs fixes (or, azur, vert, pourpre, rouge, rose, noir), pour leurs cartes et leurs
  en-têtes. Ce ne sont pas des couleurs liturgiques.
- Calendrier de l'accueil : chaque quantième est posé sur la couleur de son jour. Le lecteur d'écran dit la couleur.

La lueur de la lampe est dessinée **derrière** le texte. Sa force est limitée, pour que les signes rouges et l'encre
secondaire gardent un contraste de 4,5:1. Un test refait le calcul pour chaque thème et chaque couleur.

## Gravures

71 gravures, dans `apps/mobile/assets/gravures/`. Sujets, auteurs, dates : [ASSETS.md](../apps/mobile/ASSETS.md) ; origine et
licence de chacune : `content/sources/assets.json`.

- **Un pochoir** : le fichier ne porte que la forme de l'encre. L'app lui donne sa couleur, sur le papier du thème.
- **Un décor** : le lecteur d'écran ne la voit pas. Elle ne porte jamais une information que les mots n'ont pas.
- **Jamais déformée** : elle remplit son cadre, coupée au besoin autour du point utile (`gravures/place-in-frame.ts`).
- **Jamais dans « Église ».** Dans la messe et les heures, « Dessins » les masque aussi.
- Un jour sans gravure n'en a pas ; dans la messe, le calice la remplace.

| Où | Laquelle |
|---|---|
| Accueil | Matin (5 h à 11 h), midi (jusqu'à 17 h), soir (jusqu'à 21 h), nuit |
| Tête de la messe | La fête du jour, d'après son titre latin |
| Dans la messe | Encensement, Gloria, Évangile (l'évangéliste), quatre au canon, communion, dernier Évangile |
| Tête de l'office | Un clerc qui dit son bréviaire, la date à côté de lui |
| Dans une heure | Une sous l'hymne ; à Matines, l'invitatoire, l'évangéliste et le *Te Deum* ; *Magnificat*, *Nunc dimittis*, antienne à la Vierge |
| Chapelet | Une par mystère, vingt en tout |
| Bible | Au premier chapitre des psaumes et des évangiles |

## Texte

- **Polices**, embarquées et déclarées dans `content/sources/assets.json` : **Noto Sans** pour les titres et tout ce qui se
  touche ; **EB Garamond** pour tout ce qui se lit, lettrines comprises ; Vigilia Signes (✠, dessiné pour le projet).
- Une famille par fichier de police, sans `fontWeight` ni `fontStyle` : Android fabriquerait un faux gras.
- Taille du texte prié : neuf crans, de 16 à 40 dp. La feuille « Aa » en montre quatre ; Réglages les a tous. Le réglage du
  téléphone s'y ajoute, jusqu'à 200 %.
- Lettrine : la plus grande au canon ; deux ou trois lignes au propre, en rouge ; deux à l'ordinaire, à l'encre.
  Elle disparaît quand la colonne devient trop étroite.
- Exposants : « 1ʳᵉ », « 2ᵉ », « 1ᵉʳ », en vrais caractères. L'app ne les pose que dans EB Garamond
  (`src/ui/app-text.tsx`). Le lecteur d'écran lit « 1er ».
- Rubriques : en rouge **et** en italique. Elles se masquent.
- Un texte absent se dit. Il ne s'invente pas.

## Pièces communes

| Pièce | Règle | Fichier (`src/ui/`, sauf mention) |
|---|---|---|
| Bouton en pastille | Plein, à l'encre du thème, pour l'action principale ; un filet pour les autres | `pills.tsx` |
| Bouton rond | Une icône seule, 48 dp. Sur une gravure, il a un rond de papier. Son nom est dit | `pills.tsx` |
| Choix fermé | Tous les choix visibles, dans une pastille. Le choisi est plein et plus gras | `segments.tsx` |
| Interrupteur | La ligne entière se touche. Le bouton change de côté, la glissière de couleur | `switch-row.tsx` |
| Cartes | Bandeau, paire, tuile, ligne : une gravure et des mots. En « Église », les mots seuls | `picture-cards.tsx` |
| En-tête d'une partie de l'app | Sa gravure, puis son nom sur un bandeau de couleur | `page.tsx` |
| En-tête d'une page seule | « Retour » en haut à gauche, le titre, les boutons ronds à droite | `page.tsx` |
| Feuille du bas | Un titre, une croix. Moitié d'écran sans voile pour « Aa », haute et voilée pour une liste | `bottom-sheet.tsx` |
| Barre de lecture | Une pastille flottante : passage précédent, lieu lu, passage suivant, « Aa » | `src/navigation/reading-row.tsx` |

« Retour » est en haut à gauche, sauf dans le calendrier, où il est en bas, et dans l'office, où il est en haut à droite : la
date y prend la gauche.

## Messe

- **Tête** : un feuillet au double filet. Gravure de la fête, titre latin, date, couleur et classe, Gloria et Credo. Dessous :
  mémoires, préface, « Changer de date », puis les messes du jour s'il y en a plusieurs.
- **Titre d'une partie** : sa pastille rouge sur le fil, son nom français, et dessous le nom latin et « propre » ou « ordinaire ».
- **Une omission** : une ligne en italique, centrée.
- **Barres** : elles s'effacent après 24 dp vers le bas et reviennent après 36 dp vers le haut. Effacées, le nom de la partie
  lue reste en bas de l'écran.

## Office

Page de lecture, fil et feuilles sont ceux de la messe : rien n'est redessiné.

- **Tête** : la gravure de l'office, « Office », et la date, qui ouvre le calendrier. L'année ne s'écrit que si ce n'est pas celle
  du téléphone.
- **Heures du jour** : huit panneaux, quatre par ligne ; deux, puis une, quand le nom le plus large n'y tient plus. La largeur est
  calculée dans la police (`src/screens/office/hour-sizes.ts`). L'heure montrée est pleine.
- **« maintenant »** : un mot sous le nom, jamais une couleur seule.
- **Titre** : l'heure en latin (« Ad Laudes »), son cœur pour les favoris, puis l'office en latin. Le soir, une ligne de plus :
  « Premières Vêpres du vendredi 25 décembre », « Secondes Vêpres ». Le lecteur d'écran dit le nom français de l'heure.
- **Psaumes** : un verset par ligne, son numéro en marge, sans la lettre des demi-versets ; « † » et « * » en rouge. La marque
  « ‡ » dit où finit l'antienne, quand le psaume commence par elle.
- **Cantique de l'Évangile** : la partie porte son nom français (« Cantique de Siméon ») et son étiquette latine ; le cantique,
  après l'antienne, son seul titre latin : deux fois le même nom, à quelques lignes, n'apprenait rien. Le Vendredi saint, aucune
  partie ne le nomme : il porte les deux. Un autre cantique garde aussi son seul titre latin : l'app n'a pas de nom français pour lui.
- **Matines** : chaque nocturne est une partie ; ses psaumes et ses leçons sont des étapes, un cran plus bas dans la feuille des
  parties. Une leçon porte « Leçon 4 », l'étiquette latine dessous ; sa référence biblique ou l'ouvrage d'où elle vient, en
  petit, comme la référence d'une lecture de la messe.
- **Flèches** : de partie en partie, puis d'étape en étape (psaume, leçon), dans l'ordre de la feuille des parties. Une étape
  commence à ce qui s'y dit d'abord : l'antienne d'un psaume, la bénédiction d'une leçon. La première leçon d'un nocturne, au
  verset qui suit les psaumes, avant le « Pater » et l'absolution : aucune flèche ne les saute. Elles se nomment « Passage
  précédent » et « Passage suivant ».
- **Fin de page** : « Heure suivante : Laudes ».

## Chapelet

- **Chapelets** : la carte noire du jour, puis les cinq mystères de la série choisie, chacun sous sa gravure.
- **Page d'un mystère**, avant chaque dizaine : la gravure se fond dans la page ; le nom ; le passage de l'Écriture et la
  méditation, si l'app les a.
- **Page d'une prière** : le chapelet dessiné, « 4 sur 10 » en son centre, le nom de la prière, le mystère, puis le texte.
  Le texte masqué, le compte se lit de loin.
- « Précédent » et « Suivant » en bas ; la page entière se touche aussi.

## Votre cierge

Une carte sombre de l'onglet Moi. Un cierge par jour de la semaine, allumé si l'on a ouvert ce jour-là un évangile, une
heure, une prière ou un chapelet. La messe n'en allume pas. La carte écrit « 3 jours de suite ». Elle ne rappelle rien et ne
reproche rien.

**Point ouvert** : compter des jours de suite est ce que la spécification écarte. Question au propriétaire dans
[parcours-utilisateur.md](parcours-utilisateur.md).

## Accessibilité

| Règle | Comment |
|---|---|
| Contraste | 4,5:1 pour tout texte, 3:1 pour un contour utile. Mesures et exceptions plus bas |
| Cibles | 44 dp au moins ; 48 pour les pièces communes |
| 200 % | Une seule colonne, rien de coupé ; les onglets passent sur deux rangées |
| Mouvement réduit | Suit le téléphone, ou le réglage de l'app ; toutes les durées tombent à zéro |
| Gestes | Chacun a son bouton |
| Main gauche | Le fil, « Aa » et l'ordre des onglets changent de côté. Les flèches, non : celle de gauche mène toujours en arrière |
| Lecteur d'écran | Titres navigables, signes remplacés par un mot (« Verset », « Répons »), rubriques annoncées (« Rubrique : … Texte : … »), barres jamais masquées, gravures et décor ignorés |
| Écran couché | Même app, dans la largeur que laissent l'encoche et les boutons. Pendant la messe, la barre de lecture et les onglets partagent une ligne ; sur deux lignes si un nom ne tient plus |
| Téléphone tourné | La ligne lue reste à sa place, sans glisser d'un tour à l'autre |
| Texte court | Dans une rangée, il prend la place libre, jamais une case à sa mesure : Android 15 peut y couper « Répons / bref » (`src/ui/app-text.tsx`) |
| Chiffres | Elzéviriens dans une phrase, alignés dans un compte, et toujours autour de « 1ᵉʳ » et de « 1ʳᵉ », qui se liraient « Iᵉʳ » |
| Lien | Un trait sous le mot : celui de sa case, qu'un changement de thème ne fait pas perdre |
| Grand titre | Il rapetisse si son mot le plus long dépasse la colonne ; un mot n'est jamais coupé |
| Langue | `la` déclaré sur le latin. Sans effet avec TalkBack : React Native ne le transmet pas à Android |

### Contrastes

Calculés le 26 décembre 2026 sur les couleurs de `src/theme/`, par la formule de WCAG 2. Le plus faible de chaque ligne.
`test/theme/contrast.test.ts` refait le calcul pour toutes ces lignes, sauf le trait rouge de l'onglet allumé.

| Couple | Clair | Sombre | Église |
|---|---|---|---|
| Encre, sur la page et les blocs | 13,9 | 12,9 | 7,5 |
| Encre secondaire, sur la page et les blocs | 5,2 | 6,9 | 5,1 |
| Rubriques, sur la page et les blocs | 6,2 | 6,5 | 5,0 |
| Noms des onglets et de la barre de lecture | 8,2 | 5,7 | 5,1 |
| Mots sur un bandeau de couleur | 5,1 | 5,1 | 7,5 |
| Bouton plein, choix choisi | 15,4 | 14,5 | 7,9 |
| Contour utile, sur la page et les blocs | 3,6 | 3,8 | 3,3 |
| Trait rouge de l'onglet allumé | 3,4 | 3,8 | 3,7 |

**Sous le seuil, à reprendre :**

| Où | Mesure |
|---|---|
| Calendrier de l'accueil, « Église » : quantième sur le violet et sur le rouge | 4,0 |
| Le même : jours du mois voisin, pâlis à 35 % | 1,4 à 3,0 |
| Bible, verset surligné : numéro rouge | 3,2 à 4,4 en « Sombre », 2,8 à 4,1 en « Église » |
| Le même : seconde Bible, sous le verset | 3,9 à 4,3 en « Clair » (vert, rose, pourpre), 3,4 à 4,4 en « Sombre » (or, azur, vert, rose), 2,8 à 4,1 en « Église » |
| Le même : le texte, sur l'or, en « Église » | 4,2 |

Le filet fin (`hairline`) et le fond d'un bloc restent sous 3:1, exprès : ce sont des décors. Un bouton au filet se reconnaît à son
mot. Un bouton éteint est pâli : la règle ne le vise pas.

## Icône et démarrage

La lampe sur son fil. Images écrites par `apps/mobile/scripts/build-images.mjs`, sans outil de dessin. Le motif date de la
maquette C : il n'est plus celui de tous les écrans.

## Contrôle à chaque PR visible

Captures dans les trois thèmes, sur petit téléphone, grand téléphone et tablette. Vérifier : mode avion, textes
longs, traduction absente, très grand texte, lecteur d'écran.
