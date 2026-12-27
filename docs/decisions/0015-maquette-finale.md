# 0015. Maquette finale

- Date : 2026-12-27
- Statut : proposée. La maquette est de Nadleycode, qui l'a dite terminée ; le propriétaire n'a pas encore relu ce code
- Phase : 3, 5, 6, 8 et 10 ; touche tous les écrans
- Liens : ADR [0014](0014-design-de-la-maquette-d.md) (en partie remplacée ici), [0012](0012-devotions-et-rappels.md),
  [0011](0011-choix-de-la-bible-francaise.md)

## Principe

Les textes de cette maquette n'ont pas tous leurs droits. Ils ne sont donc pas dans le dépôt, mais dans la bibliothèque
privée (`content/private/bibliotheque.sqlite`, table `documents`).

- **Avec eux**, l'app a le visage de la maquette finale.
- **Sans eux**, chaque écran reste celui de l'ADR 0014. La CI, la version publique et le dépôt n'en voient rien d'autre.

`apps/mobile/src/companion/texts.ts` dit ce que chaque document contient. Un document absent rend `null`, et l'écran qui
en vit ne se propose pas.

## Ce qui change

| Sujet                   | Choix                                                                                                                             |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Messe                   | Français, gestes, attitudes et notes à côté du latin ; messe basse ou chantée                                                     |
| Écrans nouveaux         | Lectio divina, examen, confession, cahier, églises et leur carte, saints, livres, quatre chapelets, « Chercher » dans toute l'app |
| Bible                   | Commentaires, introductions et leurs notes, partage en image                                                                      |
| Calendrier de l'accueil | Le jour choisi vaut pour tout l'accueil et pour la messe                                                                          |
| Réglage « Lettre »      | Garamond, Cormorant ou Simple (Noto Sans 400), mesurées comme EB Garamond                                                         |
| Mouvements              | Les pages glissent, les blocs d'un onglet montent l'un après l'autre. « Réduire les animations » les coupe                        |
| Carte des églises       | Dessinée par l'app (`react-native-svg`), sans réseau et sans dépendance de plus                                                   |

## À décider par le propriétaire

- **Lettrines** : la maquette les veut en Cormorant, l'ADR 0014 en EB Garamond. Une ligne change tout : `FONT.capital`, puis
  `CAPITAL_FILE` dans `scripts/build-font-metrics.mjs`.
- **Mystères lumineux** : absents de la maquette. Ils restent dans l'app sans bibliothèque privée.
- **Cahier et examen** : gardés sans chiffrement dans la base des préférences, en attendant le carnet de l'ADR 0013.
- **Poids** : les gravures de Doré ajoutent environ 11,5 Mo, les polices 1,5 Mo.
- **Trois dépendances**, voulues par Nadleycode pour finir la maquette, dans un commit à part : `expo-clipboard` (« Copier »),
  `expo-location` (« Autour de moi »), `expo-notifications` (« Rappel de confession »). Toutes sous licence MIT. Pour les
  refuser, laisser ce commit.
- **Firebase** (ADR 0012, point 12) : `expo-notifications` le met dans l'app Android, dont une part sous une licence qui n'est pas
  libre. À trancher avant toute diffusion. En attendant, `app.json` bloque ses permissions, `plugins/with-firebase-off.js`
  l'empêche de démarrer seul, et `reminders/notification-port.ts` ne charge pas l'écoute des notifications à distance. **Pas
  mesuré** : aucun build Android n'a été fait, ni aucune capture du réseau.

## Rappel de confession

- Rythmes : une, deux ou quatre semaines, premier vendredi, premier samedi. « Chaque mois » vaut quatre semaines, pour garder le
  jour choisi.
- L'app confie 26 rappels datés au téléphone, et les refait à chaque ouverture. Restée fermée plus longtemps (six mois au
  rythme d'une semaine), elle se tait.
- L'église nommée est celle qui confesse le plus près **à l'heure du rappel**, d'après la bibliothèque. Un horaire peut avoir changé.
- Écart avec l'ADR 0012, qui voulait un libellé sans nom de prière : le rappel dit « Le moment de se confesser ». La personne le
  lit avant, dans l'écran.
- `ReminderKeeper` est monté dans toute l'app : sans rappel allumé, il ne fait que contrôler qu'il n'en reste aucun.

## Bibles

La bibliothèque privée a cinq Bibles : Fillion, Vulgate, Tours (1866), Crampon (1894) et Glaire (1905). Cette Bible Crampon n'est pas
la Néo-Crampon Libre de l'ADR 0011 : elle suit les numéros de la Vulgate, et porte l'identifiant `crampon-1894`. Celle de Glaire
vient de Wikisource, sous CC BY-SA 4.0 : la mention part avec chaque verset copié ou envoyé, en texte et en image.
