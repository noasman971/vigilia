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
- Rubriques : en rouge **et** en italique. Elles se masquent.
- Un texte absent se dit. Il ne s'invente pas.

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
| Grand titre | Il rapetisse si son mot le plus long dépasse la colonne ; un mot n'est jamais coupé |
| Langue | `la` déclaré sur le latin. Sans effet avec TalkBack : React Native ne le transmet pas à Android |

## Icône et démarrage

La lampe sur son fil. Images écrites par `apps/mobile/scripts/build-images.mjs`, sans outil de dessin.

## Contrôle à chaque PR visible

Captures dans les trois thèmes, sur petit téléphone, grand téléphone et tablette. Vérifier : mode avion, textes
longs, traduction absente, très grand texte, lecteur d'écran.
