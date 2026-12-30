# Essai sur iPhone : VoiceOver et texte à 200 %

Essai du 29 décembre 2026, sur un **iPhone 17e simulé**, dans Expo Go, thème clair, version `feature/app-melange` (`6398376`), avec la bibliothèque
d'essai. 36 écrans ouverts à 200 %.

**VoiceOver n'existe pas dans un iPhone simulé.** On a lu ce que l'app lui donne (nom, rôle, état de chaque touche), sur neuf écrans. L'écoute sur un
vrai iPhone **reste à faire**.

## Défauts trouvés

| N° | Où | Défaut | État |
|---|---|---|---|
| 1 | Toute l'app | VoiceOver lirait des mots **anglais** : « radio button, checked », « checkbox », « expanded », « busy ». Le fichier français de React Native 0.88 est vide (lu) | **Corrigé** |
| 2 | Onglets | iOS ne dit rien du rôle « onglet » : rien n'annonçait une touche | **Corrigé** : « bouton », et « sélectionné » pour l'onglet ouvert |
| 3 | Où se confesser, 200 % | « Itinérai / re » coupé dans son bouton | Corrigé dans la PR `noasman971/vigilia#36` |
| 4 | Messe, 200 % | La barre de lecture coupe « Prières au bas… ». VoiceOver, lui, a le nom entier | Au propriétaire |
| 5 | Office, 200 % | Le titre « Office » passe sur le visage de la gravure, et la date touche sa partie sombre | Au propriétaire |
| 6 | Lectio, 200 % | Les quatre étapes (« Lire, Méditer… ») restent plus petites que le reste, pour tenir sur une ligne | Au propriétaire |
| 7 | Chercher, 200 % | L'exemple gris du champ rapetisse pour tenir. Le texte tapé : pas essayé | Au propriétaire |
| 8 | Chapelet | La croix « ✠ » est donnée telle quelle à VoiceOver, au milieu de la prière. Ce qu'il en dit : pas essayé | À écouter |

Sur les autres écrans ouverts, aucun mot coupé ni texte caché dans ce qui se voit à l'ouverture. Seuls la messe, l'examen et les églises ont été défilés.

## Correction des mots anglais

`toReaderProps` (`src/accessibility/reader-words.ts`), appliquée par la touche commune `Touchable` et par la barre d'installation. **Sur iPhone
seulement** ; Android ne change pas, et rien ne change à l'écran.

| Dans le code | Sur iPhone |
|---|---|
| Un choix parmi d'autres (`radio`) | Un bouton, « sélectionné » ou non |
| Une case (`checkbox`) | Un bouton à bascule, avec son état, comme « Clair ou sombre » dans les réglages |
| Un onglet (`tab`) | Un bouton, « sélectionné » ou non |
| Une ligne dépliée (`expanded`) | « ouvert » ou « fermé » |
| `busy` | Rien |

iOS dit lui-même « bouton » et « sélectionné », dans la langue du téléphone. Deux mots seulement viennent de l'app : « **ouvert** » et
« **fermé** », à valider par le propriétaire.

## Pas essayé

Une case à cocher relue dans l'iPhone simulé après la correction (seuls les tests la voient), un vrai iPhone, l'écoute de VoiceOver, les gestes, le thème sombre et le thème Église à 200 %, l'écran couché, les panneaux qui montent du bas, une
app compilée.
