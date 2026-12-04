# Design system

État : **pas encore conçu.** Le design system sera produit en phase 3, après validation des parcours
et des maquettes HTML par le propriétaire. Ce document fixe les principes qu'il devra respecter.

## Principes

- **Le texte est la star** : l'interface s'efface. Pas de publicité, pas de mécanique addictive, pas de
  série à ne pas casser, pas de notification culpabilisante.
- **Identité entièrement originale.** Iter Fidei a servi à repérer des fonctionnalités : ni son nom, ni son
  logo, ni ses couleurs, ni sa mise en page, ni ses textes, ni ses captures.
- Prier dans une église sombre, d'une main, quand on voit mal ou qu'on ne connaît pas le latin.

## Ce qui est prévu

| Élément | Exigence |
|---|---|
| Tokens | Centralisés : couleurs, espacements par pas de 4 px, rayons, typographie, durées. Aucune valeur en dur dans un composant |
| Thèmes | Clair, sombre, et sombre « église » (faible luminosité, peu de lumière bleue) |
| Polices | Embarquées, licence vérifiée et déclarée dans `content/sources/assets.json` : Cormorant (titres), EB Garamond (textes) |
| Caractères | Accents latins, ligatures æ et œ, signes ℣ ℟ ✠ testés |
| Rubriques | En rouge **et** distinguées autrement que par la couleur |
| Couleur liturgique | Accent discret, couleur du jour |
| Accessibilité | WCAG AA ; zones tactiles de 44 pt ; texte agrandi à 200 % sans casse ; mouvement réduit respecté ; langue `la` ou `fr` déclarée sur les textes |

## État provisoire de l'app

- Thème : `DefaultTheme` et `DarkTheme` d'Expo Router, selon le réglage du système.
- Images et couleurs d'icône (`#E6F4FE`, `#208AEF`) : celles du modèle Expo. Elles montrent le logo
  d'Expo et seront **remplacées** (voir `apps/mobile/ASSETS.md`).
- Aucune police embarquée.

## Contrôle à chaque PR visible

Captures en clair et en sombre, sur petit téléphone, grand téléphone et tablette. Vérifier : mode avion,
textes longs, traduction absente, très grand texte, lecteur d'écran.
