# Design system

État : **en service** depuis la phase 3 (décembre 2026). Le propriétaire a choisi, écran par écran, entre deux
maquettes, puis accepté leur fusion le 23 décembre 2026 : la mise en page de missel de l'une, la lumière et la
navigation de l'autre. Choix techniques : [ADR 0009](decisions/0009-architecture-de-l-app.md).

## L'idée

**Une lampe descend le long d'un fil.** Le fil est la prière, du début à la fin. La lampe est l'endroit où l'on
en est ; elle prend la couleur du jour. Elle éclaire la partie qu'on lit, comme une bougie sur un missel.

- Aujourd'hui : la lampe éclaire la date et la fête.
- Messe : elle suit la lecture, partie après partie.
- Noir (messe des défunts, action liturgique du Vendredi saint) : la lampe reste à sa place, **éteinte**. La page
  d'accueil du Vendredi saint garde la lueur violette de l'office, comme dans la maquette acceptée.
- Le texte, lui, est composé comme un missel : lettrines, rubriques en rouge, ℣ et ℟ en marge.

## Principes

- **Le texte est la star** : l'interface s'efface. Pas de publicité, pas de mécanique addictive, pas de série à
  ne pas casser, pas de notification culpabilisante.
- **Identité entièrement originale.** Iter Fidei a servi à repérer des fonctionnalités : ni son nom, ni son logo,
  ni ses couleurs, ni sa mise en page, ni ses textes, ni ses captures.
- Prier dans une église sombre, d'une main, quand on voit mal ou qu'on ne connaît pas le latin.

## Où sont les valeurs

Aucune couleur, mesure ou durée n'est écrite dans un composant.

| Quoi | Fichier (`apps/mobile/src/`) |
|---|---|
| Couleurs des trois thèmes, espacements par pas de 4 dp, rayons, traits, cibles, durées | `theme/tokens.ts` |
| Polices, tailles de l'interface, plafonds en part de la largeur | `theme/typography.ts` |
| Seuils de mise en page (étroit, très étroit, large dès 700 dp, tablette dès 700 × 600 dp, échelle du texte) | `layout/screen-shape.ts` |
| Force de la lueur et couleurs fondues | `light/lamp-color.ts` |

## Thèmes

| Thème | Usage | Particularité |
|---|---|---|
| Clair | De jour | Crème, `RGB(244, 239, 228)` (choix du propriétaire, 26 décembre 2026), encre presque noire |
| Sombre | De nuit | Fond presque noir |
| Église | Église sombre | Noir chaud, encre ambrée, presque pas de bleu. Les lettrines ne sont pas rouges : l'œil va au texte |
| Système | Au départ | Clair ou sombre, selon le téléphone. « Église » se choisit toujours à la main |

Le lancement est presque noir pour tous : l'écran de démarrage ne connaît pas le thème choisi, et un éclair blanc
gênerait toute une église.

## Couleur du jour

La lueur, la pastille et **le mot** (« Vert », « Violet ou rose »). Jamais la couleur seule. Une lueur blanche est
celle d'une flamme ; sa pastille reste blanche.

La lueur est dessinée **derrière** le texte. Sa force est plus faible que sur la maquette, pour que les signes
rouges et l'encre secondaire gardent un contraste de 4,5:1 sous la lampe. Un test refait le calcul pour chaque
thème et chaque couleur.

## Texte

- **Polices**, embarquées et déclarées dans `content/sources/assets.json` : Cormorant (titres), EB Garamond (texte
  et commandes), Vigilia Signes (✠, dessiné pour le projet).
- Une famille par fichier de police, sans `fontWeight` ni `fontStyle` : Android fabriquerait un faux gras.
- Taille du texte prié : neuf crans, de 16 à 40 dp. Le réglage du téléphone s'y ajoute, jusqu'à 200 %.
- Lettrine : la plus grande au canon ; deux ou trois lignes au propre, en rouge ; deux à l'ordinaire, à l'encre.
  Elle disparaît quand la colonne devient trop étroite.
- Exposants : « 1ʳᵉ », « 2ᵉ », « 1ᵉʳ », en vrais caractères d'EB Garamond ; Cormorant ne les a pas. Le lecteur d'écran lit « 1er ».
- Rubriques : en rouge **et** en italique. Elles se masquent.
- Un texte absent se dit. Il ne s'invente pas.

## Office

Réalisé d'après la maquette acceptée ; Complies essayées sur l'émulateur Android seulement (25 décembre 2026), les sept autres
heures pas encore vues à l'écran. Page de lecture, fil, lampe et feuilles sont ceux de la
messe : rien n'est redessiné.

- **Tête** : la date (elle ouvre le calendrier), le nom de l'heure en grand titre, l'office en latin, sa couleur, entre
  deux filets doubles. Le soir, une ligne sous l'office : « Premières Vêpres du vendredi 25 décembre », « Secondes Vêpres ».
- **Heures du jour** : quatre par ligne, comme la maquette ; deux, puis une, quand le nom le plus large n'y tient plus. La
  largeur est calculée dans la police (`src/screens/office/hour-sizes.ts`). Noms en `small`, et non en `ui` : à cette
  taille, « Complies » dépassait sa case sur les téléphones courants. L'heure montrée est en gras.
- **« maintenant »** : un mot en italique sous le nom, jamais une couleur seule.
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
- **Fin de page** : « Heure suivante : Laudes », le bouton courant de l'app, centré.
- **Aujourd'hui** : l'heure du moment et « Chapelet » côte à côte sous la messe ; l'un sous l'autre sur un écran étroit.

## Prières et chapelet

- **Liste des prières** : le bloc « Chapelet » a 104 dp, les autres 76, au moins : les hauteurs de la maquette sur un petit écran.
  Il n'y prend pas un cinquième de l'écran, comme sur Aujourd'hui : il ne porte qu'un titre, et la liste suit.
- **Chapelet** : le fil s'ouvre autour de la croix, sans disque de fond ; la lueur passe derrière. L'aide des trois premières
  touches garde sa place quand elle s'en va.

## Accessibilité

| Règle | Comment |
|---|---|
| Contraste | 4,5:1 pour tout texte, 3:1 pour un contour utile |
| Cibles | 44 dp au moins |
| 200 % | Une seule colonne, rien de coupé ; les onglets passent sur deux rangées |
| Mouvement réduit | Suit le téléphone, ou le réglage de l'app ; toutes les durées tombent à zéro |
| Gestes | Chacun a son bouton |
| Main gauche | Le fil et les barres changent de côté |
| Lecteur d'écran | Titres navigables, signes remplacés par un mot (« Verset », « Répons »), rubriques annoncées (« Rubrique : … Texte : … »), barres jamais masquées, décor ignoré |
| Écran couché | Même app, dans la largeur que laissent l'encoche et les boutons. Pendant la messe, la rangée de lecture et les onglets partagent une ligne ; sur deux lignes si un nom ne tient plus |
| Téléphone tourné | La ligne lue reste à sa place, sans glisser d'un tour à l'autre |
| Texte court | Dans une rangée, il prend la place libre, jamais une case à sa mesure : Android 15 peut y couper « Répons / bref » (`src/ui/app-text.tsx`) |
| Chiffres | Elzéviriens dans une phrase, alignés dans un compte, et toujours autour de « 1ᵉʳ » et de « 1ʳᵉ », qui se liraient « Iᵉʳ » |
| Lien | Un trait sous le mot : celui de sa case, qu'un changement de thème ne fait pas perdre |
| Grand titre | Il rapetisse si son mot le plus long dépasse la colonne ; un mot n'est jamais coupé |
| Langue | `la` déclaré sur le latin. Sans effet avec TalkBack : React Native ne le transmet pas à Android |

## Icône et démarrage

La lampe sur son fil. Images écrites par `apps/mobile/scripts/build-images.mjs`, sans outil de dessin.

## Contrôle à chaque PR visible

Captures dans les trois thèmes, sur petit téléphone, grand téléphone et tablette. Vérifier : mode avion, textes
longs, traduction absente, très grand texte, lecteur d'écran.
