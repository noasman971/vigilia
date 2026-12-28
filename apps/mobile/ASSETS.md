# Médias de l'app mobile

Chaque fichier a sa ligne dans `content/sources/assets.json` (origine, licence, SHA-256), contrôlée par
`npm run verifier-droits`.

# Polices

| Fichier | Rôle | SHA-256 |
|---|---|---|
| `assets/fonts/Cormorant_500Medium.ttf` | Lettrines | `a7a0020882346bb68c661b4f2174049c2bf0bf31514d2cc6691575a0c4a217ce` |
| `assets/fonts/Cormorant_500Medium_Italic.ttf` | Texte prié en italique, lettre « Cormorant » | `ac076af0b2e090f6767e021caa43af6a527f547a1f8a3b54c415e7214e480dfe` |
| `assets/fonts/NotoSans_400Regular.ttf` | Texte prié, lettre « Simple » | `fe8c022f48d8dd29f17b744d16f9346f4357e16f7d4f7be58b000ae7c291b614` |
| `assets/fonts/NotoSans_400Regular_Italic.ttf` | Le même, en italique | `feb3e57888ce3acb604f270c278cfb304c674306518771619ddbdefca42a066b` |
| `assets/fonts/EBGaramond_400Regular.ttf` | Texte, petites capitales, ℣ et ℟ | `d5baed6e48bf4c99a770e6edc86ddaf67942bb1850491ed54f94d5c2c213531e` |
| `assets/fonts/EBGaramond_400Regular_Italic.ttf` | Rubriques, références | `228da33df456ec4e0a149f33cfc2264d5bd500bdfcf55ee36710ca8df923cbd6` |
| `assets/fonts/EBGaramond_500Medium.ttf` | Consécration, « N. » | `fa216955996d7490192e361eced78f5e3b50ae1742c5441bb635672f1600541a` |
| `assets/fonts/EBGaramond_600SemiBold.ttf` | Astérisque, première lettre en très grand texte | `32638f825bcb55d6940914fa0c3facdc81ce50d7761463efc46f3b7d1baf619d` |
| `assets/fonts/VigiliaSignes-Regular.ttf` | La croix ✠, absente d'EB Garamond | `051693bc70691f1f4a874496cc4a20dcd50b90925ba1130b8347d26508019569` |

## Origine et licence

- **Cormorant** : paquet npm `@expo-google-fonts/cormorant` 0.4.2. **EB Garamond** : paquet npm
  `@expo-google-fonts/eb-garamond` 0.4.3. Fichiers repris **sans modification** : leurs SHA-256 sont ceux
  des archives npm.
- Licence des deux : SIL Open Font License 1.1. Elle demande de joindre son texte et l'avis de droit
  d'auteur : `assets/fonts/OFL-cormorant.txt` et `assets/fonts/OFL-eb-garamond.txt`. Une police sous OFL ne
  se vend pas seule ; l'app, gratuite ou non, peut l'embarquer.
- **Vigilia Signes** : dessin original du projet, sous la licence du code (MPL-2.0). Aucune police n'a servi
  de source.

## Fichiers produits par un script

Depuis `apps/mobile` ; `--check` compare sans écrire (code 1 si le fichier versionné diffère).

- `node scripts/build-signs-font.mjs` écrit `VigiliaSignes-Regular.ttf`.
- `node scripts/build-font-metrics.mjs` lit les polices et écrit `src/prayer-text/font-metrics.generated.ts` :
  chasses et boîtes des capitales, qui servent à couper les lignes à côté d'une lettrine. À relancer si une
  police change, ou si un texte apporte un caractère nouveau (`test-content/prayer-text` le signale).

# Images

Trois images, les seules exigées par `app.json` : la lampe sur son fil, motif de tous les écrans.

| Fichier | Rôle | Dimensions | SHA-256 |
|---|---|---|---|
| `assets/images/icon.png` | Icône de l'app (iOS, et Android sans icône adaptative) | 1024 × 1024 | `9543ce7ff783e5232d3640990436cb9ffb2c4c010570f76016b952e681f25b38` |
| `assets/images/android-icon-foreground.png` | Premier plan de l'icône adaptative Android | 512 × 512 | `13046d1c9de22dc770b0de629b74ac65922f718e3f4625a1c9604645f491644e` |
| `assets/images/splash-icon.png` | Écran de démarrage (greffon `expo-splash-screen`) | 480 × 480 | `a5566d1fb9630a08dc39efab85423b708c155f5c764ff4469204fc606108882f` |

- **Dessin original du projet**, sous la licence du code (MPL-2.0). Aucune image n'a servi de source.
- `node scripts/build-images.mjs` les écrit, pixel par pixel, sans dépendance. Après un changement de dessin :
  mettre à jour les SHA-256 ici et dans `content/sources/assets.json`. Une autre version de Node peut compresser
  autrement : les pixels restent les mêmes, l'empreinte change.
- Fond de l'icône Android et de l'écran de démarrage : `#060301`, le noir chaud du thème Église.

Les images du modèle d'Expo (logo d'Expo) ont été retirées le 23 décembre 2026.

# Gravures

71 gravures anciennes (`assets/gravures/`, 7,32 Mo), toutes du domaine public ou sous CC0 ; aucune image faite par
IA. `vignette` est un détail d'`etienne`. Page d'origine, licence et SHA-256 de l'original et du fichier de
l'app : `content/sources/assets.json`.

- **D'où elles viennent** : Rijksmuseum, Metropolitan Museum, Cleveland Museum of Art, Internet Archive et Wikimedia
  Commons. Les seize `f-…` viennent du bréviaire romain de Pustet (Ratisbonne, 1888) ; leurs droits ont été examinés
  pour l'édition, pas planche par planche. Quatorze viennent de « Die Bibel in Bildern » de Schnorr von Carolsfeld (1860),
  dont cinq, et `ange`, `david`, sont des réductions de 960 px données par Wikimedia Commons.
- **Pochoir** : chaque original a été recadré et passé en gris, hors du dépôt. `scripts/build-gravures.mjs` en fait
  un fichier noir dont l'encre est dans le canal alpha (720 px de large au plus). L'app donne la couleur par
  `tintColor`. Il écrit aussi `src/gravures/gravure-names.ts` et `gravure-files.ts`.
- Refaire, depuis `apps/mobile` : `node scripts/build-gravures.mjs <dossier des gravures> <dossier de sharp>`, puis
  mettre à jour les SHA-256 de `content/sources/assets.json`. `sharp` s'installe hors du dépôt. Une autre version de
  `sharp` peut compresser autrement.

| Nom | Sujet | Auteur | Date |
|---|---|---|---|
| `ange` | Tobie et l’ange Raphaël | Gustave Doré (1832-1883) | 1866 |
| `apotres` | Le Christ envoie les douze Apôtres, « Die Bibel in Bildern », planche 192 | Julius Schnorr von Carolsfeld (1794-1872) | 1860 |
| `avent` | S. Jean-Baptiste prêche au désert, « Die Bibel in Bildern », planche 174 | Julius Schnorr von Carolsfeld (1794-1872) | 1860 |
| `bapteme` | Le baptême du Christ, « Die Bibel in Bildern », planche 175 | Julius Schnorr von Carolsfeld (1794-1872) | 1860 |
| `beichte` | Die Beichtenden (Les pénitents) | Ludwig Passini (1832-1903) | 1870-1889 |
| `cahier` | Moine lisant | David van der Kellen (1804-1879) | entre 1814 et 1859 |
| `calice` | À l'élévation du calice (planche 22 des Tableaux de la messe) | Sébastien Leclerc I (1637-1714) | 1661 |
| `careme` | La tentation du Christ au désert, « Die Bibel in Bildern », planche 176 | Julius Schnorr von Carolsfeld (1794-1872) | 1860 |
| `cene` | La dernière Cène : le Christ communie un Apôtre, « Die Bibel in Bildern », planche 207 | Julius Schnorr von Carolsfeld (1794-1872) | 1860 |
| `chapelet` | Mains au chapelet, détail de la Vieille femme au chapelet | Abraham Bloemaert (1566-1651) | vers 1625-1630 |
| `choeur` | Moines chantant au chœur | Jean-Jacques de Boissieu (1736-1810) | 1795 |
| `christ-roi` | Le Christ en gloire entre les sept chandeliers (vision de S. Jean à Patmos), « Die Bibel in Bildern », planche 236 | Julius Schnorr von Carolsfeld (1794-1872) | 1860 |
| `cierge` | Bougie allumée dans une chambre vide | Jacques Callot (1592-1635) | entre 1621 et 1635 |
| `cloche` | Cloche « Maria hilf » (détail de la planche des cloches) | peut-être Jörg Breu l'Ancien (vers 1475-1537) | entre 1490 et 1537 |
| `confession` | Pénitents autour du confessionnal (« Pardonnez-nous nos offenses », supposé) | Joseph von Führich (1800-1876) | 1840 |
| `david` | Le roi David à la harpe, « Die Bibel in Bildern » | Julius Schnorr von Carolsfeld (1794-1872) | 1860 |
| `defunts` | La résurrection de Lazare, « Die Bibel in Bildern », planche 202 | Julius Schnorr von Carolsfeld (1794-1872) | 1860 |
| `etienne` | Saints Étienne, Sixte et Laurent | Albrecht Dürer (1471-1528) | 1504-1505 |
| `ev-jn` | St. John, avec l'aigle | Antonio Tempesta (1555-1630), monogramme visible | 1591 (Rome) ; fac-similé de 1873 |
| `ev-lc` | St. Luke, avec le bœuf ailé | Antonio Tempesta (1555-1630), monogramme visible | 1591 (Rome) ; fac-similé de 1873 |
| `ev-mc` | St. Mark, avec le lion ailé | Antonio Tempesta (1555-1630) | 1591 (Rome) ; fac-similé de 1873 |
| `ev-mt` | St. Matthew, avec l'ange | Antonio Tempesta (1555-1630) | 1591 (Rome) ; fac-similé de 1873 |
| `f-annonciation` | L’Annonciation : l’ange Gabriel et la Vierge | très probablement Johann Evangelist Klein (1823-1883), monogramme vu | 1874 (date lue sur la planche) |
| `f-ascension` | Le Christ s’élève devant la Vierge et les apôtres | graveur non établi (atelier de Pustet) | 1888 au plus tard |
| `f-assomption` | Le Christ accueille sa Mère au ciel | Fr. Max Schmalzl (1850-1930) | 1885 |
| `f-coeur` | Le Christ en gloire montrant son Cœur | Fr. Max Schmalzl (1850-1930) | 1885 |
| `f-dieu` | « Ecce panis angelorum » : le Saint-Sacrement adoré par les anges | graveur non établi (atelier de Pustet) | 1888 au plus tard |
| `f-epiphanie` | L’adoration des mages | probablement Johann Evangelist Klein (1823-1883) | 1888 au plus tard |
| `f-immaculee` | La Vierge en gloire, le serpent sous ses pieds, entre quatre anges | graveur non établi (atelier de Pustet) | 1888 au plus tard |
| `f-innocents` | L’Enfant Jésus en gloire entre les Innocents | très probablement Johann Evangelist Klein (1823-1883) | 1881 (lue sur la planche) |
| `f-jean` | S. Jean et l’aigle | Fr. Max Schmalzl (1850-1930) | 1888 au plus tard |
| `f-joseph` | S. Joseph, patron de l’Église universelle, au-dessus de Saint-Pierre de Rome | graveur non établi (atelier de Pustet) | 1888 au plus tard |
| `f-michel` | S. Michel entre les chœurs des anges | Fr. Max Schmalzl (1850-1930), signé F.M.S. | 1888 au plus tard |
| `f-noel` | L’Enfant entre Marie et Joseph | graveur non établi (atelier de Pustet, peut-être Johann Klein, 1823-1883) | 1888 au plus tard |
| `f-paques` | Le Christ sort du tombeau devant les gardes | graveur non établi (atelier de Pustet) | 1888 au plus tard |
| `f-pentecote` | La Vierge et les apôtres sous la colombe | graveur non établi (atelier de Pustet) | 1888 au plus tard |
| `f-pierre` | « Pais mes brebis » : le Christ confie le troupeau à S. Pierre | très probablement Johann Evangelist Klein (1823-1883) | 1888 au plus tard |
| `f-toussaint` | L’Agneau adoré par les saints | Fr. Max Schmalzl (1850-1930), monogramme vu | 1888 au plus tard |
| `jean-baptiste` | La naissance de S. Jean-Baptiste : Zacharie écrit son nom, « Die Bibel in Bildern », planche 164 | Julius Schnorr von Carolsfeld (1794-1872) | 1860 |
| `jour` | Femme en prière devant un crucifix (« Ne cherchons plus d'autre manière… ») | Albert Flamen (vers 1620 - après 1669) | milieu du XVIIe siècle |
| `livres` | Het twede is beter (Le second est meilleur) : femme au livre et à la bougie (titre du livre d’origine non établi) | Jan Luyken (1649-1712) | 1687 |
| `m-agonie` | The Agony in the Garden (The First Sorrowful Mystery) | graveur non établi (bloc publié dès 1854) | 1854 (copyright J. B. Kirker) ; page numérisée : réimpression P. J. Kenedy, sans date |
| `m-annonciation` | The Annunciation (The First Joyful Mystery) | graveur non établi (bloc publié dès 1854) | 1854 (copyright J. B. Kirker) ; page numérisée : réimpression P. J. Kenedy, sans date |
| `m-ascension` | The Ascension (The Second Glorious Mystery) | graveur non établi (bloc publié dès 1854) | 1854 (copyright J. B. Kirker) ; page numérisée : réimpression P. J. Kenedy, sans date |
| `m-assomption` | The Assumption of the B. V. Mary into Heaven (The Fourth Glorious Mystery) | graveur non établi (bloc publié dès 1854) | 1854 (copyright J. B. Kirker) ; page numérisée : réimpression P. J. Kenedy, sans date |
| `m-cana` | Les noces de Cana : le Christ change l’eau en vin, « Die Bibel in Bildern », planche 179 | Julius Schnorr von Carolsfeld (1794-1872) | 1860 |
| `m-couronnement` | The Coronation of the Blessed Virgin (The Fifth Glorious Mystery) | graveur non établi (bloc publié dès 1854) | 1854 (copyright J. B. Kirker) ; page numérisée : réimpression P. J. Kenedy, sans date |
| `m-crucifiement` | The Crucifixion of our Lord Jesus Christ (The Fifth Sorrowful Mystery) | graveur non établi (bloc publié dès 1854) | 1854 (copyright J. B. Kirker) ; page numérisée : réimpression P. J. Kenedy, sans date |
| `m-epines` | The Crowning with Thorns (The Third Sorrowful Mystery) | graveur non établi (bloc publié dès 1854) | 1854 (copyright J. B. Kirker) ; page numérisée : réimpression P. J. Kenedy, sans date |
| `m-flagellation` | The Scourging at the Pillar (The Second Sorrowful Mystery) | graveur non établi (bloc publié dès 1854) | 1854 (copyright J. B. Kirker) ; page numérisée : réimpression P. J. Kenedy, sans date |
| `m-nativite` | The Nativity (The Third Joyful Mystery) | graveur non établi (bloc publié dès 1854) | 1854 (copyright J. B. Kirker) ; page numérisée : réimpression P. J. Kenedy, sans date |
| `m-pentecote` | The Descent of the Holy Ghost (The Third Glorious Mystery) | graveur non établi (bloc publié dès 1854) | 1854 (copyright J. B. Kirker) ; page numérisée : réimpression P. J. Kenedy, sans date |
| `m-portement` | The Carriage of the Cross (The Fourth Sorrowful Mystery) | graveur non établi (bloc publié dès 1854) | 1854 (copyright J. B. Kirker) ; page numérisée : réimpression P. J. Kenedy, sans date |
| `m-presentation` | The Presentation (The Fourth Joyful Mystery) | graveur non établi (bloc publié dès 1854) | 1854 (copyright J. B. Kirker) ; page numérisée : réimpression P. J. Kenedy, sans date |
| `m-recouvrement` | The Finding of our Lord in the Temple (The Fifth Joyful Mystery) | graveur non établi (bloc publié dès 1854) | 1854 (copyright J. B. Kirker) ; page numérisée : réimpression P. J. Kenedy, sans date |
| `m-resurrection` | The Resurrection (The First Glorious Mystery) | graveur non établi (bloc publié dès 1854) | 1854 (copyright J. B. Kirker) ; page numérisée : réimpression P. J. Kenedy, sans date |
| `m-royaume` | Le Christ prêche sur la montagne, « Die Bibel in Bildern », planche 186 | Julius Schnorr von Carolsfeld (1794-1872) | 1860 |
| `m-visitation` | The Visitation (The Second Joyful Mystery) | graveur non établi (bloc publié dès 1854) | 1854 (copyright J. B. Kirker) ; page numérisée : réimpression P. J. Kenedy, sans date |
| `matin` | Sonntagsmorgen (« Geheiliget werde dein Name »), feuille 3 du Vater Unser | Ludwig Richter (1803-1884) | 1856 |
| `matinee` | Morgenandacht (La prière du matin) | Ludwig Richter (1803-1884), dessin ; graveur non établi | avant 1884, sans doute vers 1861 |
| `midi` | Dankgebet der Schnitter (prière d'action de grâces des moissonneurs) | Ludwig Richter (1803-1884) | 1866 (tirage numérisé : recueil daté 1919) |
| `nuit` | Friedhof und Kapelle im Schnee (chapelle et cimetière sous la neige), Hymne XII | Ludwig Richter (1803-1884) | 1846 |
| `office` | Reading the Office (Le bréviaire) | Alphonse Legros (1837-1911) | 1868 |
| `pieta` | Notre-Dame de Pitié (Pietà) | Hendrick Goltzius (1558-1617) | 1596 |
| `rameaux` | L’entrée du Christ à Jérusalem, « Die Bibel in Bildern », planche 205 | Julius Schnorr von Carolsfeld (1794-1872) | 1860 |
| `soir` | Führe uns nicht in Versuchung, partie droite (trois jeunes filles sur le chemin de l'église) | Ludwig Richter (1803-1884) | 1856 |
| `tombeau` | La mise au tombeau, « Die Bibel in Bildern », planche 217 | Julius Schnorr von Carolsfeld (1794-1872) | 1860 |
| `transfiguration` | La Transfiguration, « Die Bibel in Bildern », planche 195 | Julius Schnorr von Carolsfeld (1794-1872) | 1860 |
| `trinite` | La Sainte Trinité | Albrecht Dürer (1471-1528) | 1511 |
| `vierge` | La Vierge à l’Enfant (détail de « La Vierge au singe ») | Albrecht Dürer (1471-1528) | vers 1498 |
| `vignette` | Saints Étienne, Sixte et Laurent (détail) | Albrecht Dürer (1471-1528) | 1504-1505 |

## Gravures de Doré et bordures de Morris

- 85 gravures `dore-<planche>.webp` : Gustave Doré (1832-1883), « The Doré Bible Gallery », livre numérique 8710 du Projet
  Gutenberg, domaine public. Elles illustrent la lectio divina. Même pochoir, 600 px de large.
- `images/verset-jour.png` et `images/verset-nuit.png` : bordures de vigne de William Morris (1834-1896), Kelmscott Press, 1892 et 1897,
  domaine public. Le quart haut gauche est répété en miroir ; un double filet est ajouté autour. Elles encadrent l'image
  d'un verset à partager.

La fiche de chacune, avec sa page d'origine : `content/sources/assets.json`.

## Cormorant

`Cormorant_500Medium.ttf` (OFL 1.1, `OFL-cormorant.txt`) sert aux lettrines, au texte de l'image d'un verset, au compte du silence de
la lectio divina et à la lettre « Cormorant » du réglage, comme dans la maquette. Avec son italique, et Noto Sans 400 pour la
lettre « Simple », elle vient des mêmes archives npm que les autres (cormorant 0.4.2, noto-sans 0.4.2), sans modification.
