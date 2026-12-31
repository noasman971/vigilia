# Vie privée

La pratique religieuse est une donnée sensible (RGPD, article 9). D'où les principes de Vigilia :

- **aucun compte, aucun backend, aucune télémétrie, aucun traceur** ;
- tout ce qui sert à prier marche **hors ligne** ;
- **aucune donnée personnelle ne quitte le téléphone**, sauf si l'utilisateur l'exporte lui-même.

## Ce qui existe

Tout reste sur le téléphone. L'app n'appelle qu'un serveur, celui des horaires de Confessio, et ne lui dit rien de la
personne (« Horaires des églises »). Une exception, à régler avant tout build iOS : la sauvegarde iCloud. Et un essai à faire avant de diffuser un build Android : le transfert direct entre téléphones (tableau).

| Point | État |
|---|---|
| Réglages | Sur le téléphone (`expo-sqlite/kv-store`) : thème, taille, langue d'affichage, noms du pape et de l'évêque, diocèse trouvé ou choisi ([Diocèses](dioceses.md))… |
| Position de lecture | Une seule, la dernière : date, messe, ligne, heure. Sert à reprendre pendant trois heures. Seule la messe du jour en garde une, ou celle de demain (messe de minuit) si aucune place du jour n'attend. Mettre « Reprendre là où j'étais » sur « Non » l'oublie aussitôt |
| Place dans l'office | Une seule, la dernière : date, heure de l'office, ligne, heure du téléphone. Celle d'aujourd'hui ou de la veille, pendant trois heures : des Complies commencées avant minuit se reprennent. Ni compte des heures dites, ni heure finie : lue jusqu'au bout, une heure oublie sa place. S'oublie aussi comme la position de lecture |
| Place dans les livres | Pour chaque livre ouvert : le chapitre, la ligne et la part de la ligne déjà passée. Ni jour, ni liste des chapitres lus. Sans limite de temps : un livre se lit en plusieurs mois. Mettre « Reprendre là où j'étais » sur « Non » l'oublie aussitôt, et rien ne se garde plus |
| Moi | Prénom, image choisie, favoris, intentions écrites (200 au plus : à cette limite, l'app n'en prend plus et le dit ; elle n'efface aucune ancienne intention), et les jours où une prière a été ouverte (les 400 derniers), pour « Votre cierge ». Ni quelle prière, ni l'heure, ni combien. Rien n'est écrit tant que la personne n'ouvre pas une prière et ne change rien |
| Bible | Version choisie, dernier chapitre ouvert, surlignages, signets et notes écrites, avec leur jour et leur heure (3 000 au plus : au-delà, l'app refuse la suivante et n'en ôte aucune), et le choix de cacher les icônes de commentaire. Une marque s'ôte à la main. Celles posées quand l'app n'avait que le psautier latin sont reprises, puis leur ancien enregistrement est ôté |
| Marques dans les livres | Signets, surlignages et notes écrites dans les livres à lire (`book-notes.v1`), à part de ceux de la Bible. Pour chacun : le livre, l'empreinte de son chapitre, le chapitre, l'alinéa, le début et la fin du passage, la couleur ou la note, le jour et l'heure. **Jamais les mots du livre** : l'app les relit dans le livre. 3 000 au plus, comme pour la Bible. Si le chapitre change un jour, la marque reste, dite « Texte introuvable », et ne se pose pas ailleurs ; elle s'ôte alors à la main dans « Mes versets » |
| Examen et cahier | Points cochés à l'examen, avec leur nombre et le texte de la question (l'examen peut changer d'une version à l'autre), points écrits à la main, date de la dernière confession, cahier (500 notes au plus ; à cette limite, l'écran n'écrit plus, et n'ôte aucune ancienne note). **Chiffrés par le téléphone** (AES-256-GCM) dans une base à part, `vault/vault.db` ; la clé est dans le trousseau de l'iPhone (ADR 0013, ADR 0015). Rien n'est écrit tant que la personne ne coche ni n'écrit rien. Une ancienne copie, gardée en clair par une version précédente, passe au coffre à l'ouverture, puis s'efface une fois relue. Dans une sauvegarde seulement si la personne le demande, chaque fois : ils y sont alors en clair (« Sauvegarde », plus bas). Pas de verrou : qui ouvre le téléphone ouvre le cahier. Un build Android n'a pas encore de quoi garder la clé, ni Expo Go sur Android hors du mode développement : tout y reste en clair dans la base des préférences, et l'app le dit quand on ouvre l'examen ou le cahier. Clé perdue (nouvel iPhone, code du téléphone ôté) : ces notes ne se lisent plus, et l'app le dit. **Coffre qui ne s'ouvre pas, ou n'écrit pas** : les écrans le disent et proposent de réessayer. Ce que la personne coche ou écrit d'ici là reste à l'écran, dans la seule mémoire de l'app, jamais en clair sur le téléphone (sauf un téléphone sans coffre, comme dit plus haut) ; il rejoint le coffre dès qu'il répond, et se perd si l'app se ferme avant. **Clavier** : là où l'on écrit une faute ou une note du cahier, l'app coupe la correction, la vérification et le remplissage automatique, et demande au clavier d'Android de ne rien suggérer. Un clavier ajouté et la dictée peuvent quand même lire ce qu'on y écrit |
| Lectio et rappel de confession | Avancée de la lectio divina et ses notes, commentateur choisi, rythme, heure et libellé (discret ou précis) du rappel de confession, lieu d'où l'on cherche une église : une ville choisie, ou la position du téléphone à une centaine de mètres si elle est permise. Pas chiffrés : dans la base des préférences. Dans la sauvegarde depuis le 28 décembre 2026 |
| Effacement | « Effacer mes données » détruit la clé du coffre et ses fichiers, puis vide la base des préférences, et ôte la copie d'une sauvegarde et l'image d'un verset restées dans l'app ; la confirmation nomme tout ce qui part. Si la clé résiste, rien ne change ; si un fichier du coffre reste, l'app finit à l'ouverture suivante. SQLite y écrase ce qu'il efface (`PRAGMA secure_delete`, `apps/mobile/src/preferences/store.ts`) : sans ce réglage, le texte effacé resterait lisible dans le fichier. Essayé avec le SQLite de Node, **pas vérifié sur un téléphone** |
| Image d'un verset envoyée | Elle reste dans le cache de l'app après la feuille de partage, une seule à la fois. Elle s'ôte à l'envoi suivant, à l'ouverture suivante de l'app, et par « Effacer mes données » |
| Recherche | Ce que la personne cherche, dans la messe, la Bible ou les livres, n'est ni gardé ni noté. Un renvoi suivi, de la Bible à la messe ou à un livre, ne l'est pas non plus, ni une parole d'un Père ouverte ou partagée depuis l'accueil : c'est la même pour tous, sans demande au réseau. Ouvrir un passage trouvé ne change pas la place gardée d'un livre déjà commencé |
| Détail d'une erreur | Texte technique à copier soi-même, sans rien de la prière |
| Journal du téléphone | Les avertissements de l'app y vont (`console.warn`). Leur texte ne nomme ni le jour ni la messe |
| Position | Demandée à la première ouverture d'une messe, pour nommer l'évêque du lieu ([Diocèses](dioceses.md)), ou de « Où se confesser », ou par « Autour de moi » ([Églises](eglises.md)) et « Selon ma position » ; jamais au lancement ni en arrière-plan. Après un refus, l'app ne la redemande pas d'elle-même. Permise, elle se relit à l'ouverture d'une messe, et une réponse sert trente minutes ; l'app n'en garde alors que le diocèse. Elle ne quitte pas le téléphone : les églises et les limites des diocèses sont dans la bibliothèque, et l'app y cherche elle-même. Android et iOS peuvent la calculer par leurs propres services |
| Horaires des églises | Derniers horaires reçus de Confessio, sous `churches-update.v1` : des églises et des heures, rien de la personne. Dans la base des préférences, hors de la sauvegarde ; « Effacer mes données » les ôte |
| Écoute | La voix du téléphone lit le texte affiché (`expo-speech` ; [ecoute.md](ecoute.md)). L'app donne chaque phrase au service de lecture du téléphone : elle ne fait aucune demande au réseau, aucun fichier de son, et ne garde que la vitesse et « s'arrêter à la fin du chapitre », avec les réglages. **iPhone** : iOS n'annonce que des voix installées. **Android** : la lecture est faite par une autre app, celle que la personne a choisie dans son téléphone (Google, Samsung…). Certaines de ses voix peuvent demander le réseau, et `expo-speech` 58.0.4 **ne le dit pas** (lu dans son code). L'app écarte celles dont le nom porte « network » ou « online », et préfère celles dont le nom porte « local ». Un moteur qui nomme autrement ses voix en ligne échapperait à ce tri : le texte lu, une prière par exemple, irait alors à ses serveurs. En mode avion, rien ne sort |
| Presse-papiers | L'app y écrit le verset ou le passage d'un livre que la personne copie, et ne le lit jamais |
| Services externes | L'API publique de Confessio (`confessio.fr`), une fois par jour, et seulement si la personne ouvre « Où se confesser » ; interrompue, la demande reprend à l'ouverture suivante. Elle ne porte que la date des derniers horaires connus : ni position, ni ville, ni église, ni identifiant, ni cookie. Confessio voit l'adresse IP, comme tout site. Rien d'autre : ni `expo-updates`, ni projet EAS, ni analyse d'audience |
| Permissions Android | `ACCESS_COARSE_LOCATION` et `ACCESS_FINE_LOCATION` pour trouver le diocèse et l'église la plus proche, `POST_NOTIFICATIONS` pour le rappel de confession : la question ne vient qu'à ce moment-là. `RECEIVE_BOOT_COMPLETED` repose les rappels après un redémarrage. `app.json` bloque celles de Firebase et des pastilles (ADR 0012, section 8). `INTERNET`, et `VIBRATE` pour le chapelet (phase 6) : accordée sans question, elle ne donne accès à aucune donnée. `app.json` bloque `READ_EXTERNAL_STORAGE`, `WRITE_EXTERNAL_STORAGE` et `SYSTEM_ALERT_WINDOW`, que le modèle natif d'Expo ajoute par défaut |
| Sauvegarde Android | Coupée : `android.allowBackup` vaut `false` dans `app.json` (Expo la met à `true` sinon). Les données de l'app ne partent pas vers Google Drive |
| Transfert direct entre téléphones Android | Sous Android 12 et suivants, `allowBackup` ne l'empêche pas (lu dans le code d'Android 14 ; sa documentation dit « certains fabricants »). L'app pose donc ses propres règles, qui excluent toutes ses données, en ligne et vers un autre téléphone (`apps/mobile/plugins/with-no-data-transfer.ts`). **Codé, pas essayé sur un téléphone** ([ADR 0013](decisions/0013-carnet-de-confession.md), lot T, essai E9) |
| Sauvegarde iOS | **Pas coupée** : la base des préférences est dans Documents, que la sauvegarde iCloud copie (lu dans `expo-sqlite`, pas testé). Réglages, noms, places de lecture, intentions, jours de prière, notes de la Bible, lectio, lieu choisi et réglage du rappel de confession partiraient donc dans iCloud. Le coffre de l'examen et du cahier est au même endroit : il partirait chiffré, sans sa clé, qui reste sur cet iPhone (voir la limite notée plus bas pour un iPhone sans code). **À régler avant tout build iOS** : exclure ce dossier de la sauvegarde (aucun module Expo installé ne l'offre), ou changer la phrase « Tout reste sur ce téléphone. » sur iOS. Pas de déplacement dans le cache : iOS peut l'effacer |
| Vérification du manifeste final | Relu le 25 décembre 2026 après `expo prebuild`, dans une copie : `allowBackup` à `false`, règles de transfert posées, `INTERNET` et `VIBRATE` seules, les trois permissions bloquées marquées à retirer. **Reste à relire** : celui du build, où Gradle ajoute les manifestes des bibliothèques |

`INTERNET` reste nécessaire : horaires de Confessio, et Metro en développement ; plus tard, audio à la demande et mises à jour.
Les permissions bloquées et `allowBackup` ne s'appliquent qu'aux builds, pas à Expo Go.

## Phase 6 : décidé, codé en partie

Codé : les neuvaines, sans rappel (lot D7 ; sans neuvaine, rien n'est écrit), la place dans le chapelet (lot D4), la
sauvegarde (lot D10), et le rappel de confession (ADR 0015). Pas codé : les rappels des
prières et des neuvaines (lot D9). Aucun écran n'en propose ; ceux d'une sauvegarde restaurée seraient
gardés sans sonner, et l'app le dit. La place du chapelet s'efface à la fin, quand « Reprendre là où j'étais » passe à « Non », ou
après trois heures : à l'ouverture de l'app, ou en rouvrant le chapelet. La place dans la messe s'efface maintenant aux
mêmes moments (lot D5). Le journal technique ne dit jamais quelle donnée n'a pas pu être lue ou gardée : sa clé nommerait une
prière.

Conception : [ADR 0012](decisions/0012-devotions-et-rappels.md). À vérifier sur un vrai téléphone à la fin de la phase.

| Donnée | Ce qui est gardé | Ce qui ne l'est jamais | Disparaît |
|---|---|---|---|
| Chapelet | Chapelet choisi, série, rang du pas et nombre de pas, grain, heure : une seule place | Nombre de chapelets, mystères déjà dits. Le jour, lui, est noté pour « Votre cierge », comme pour toute prière, sans dire laquelle | À la fin, à « Recommencer », ou à l'ouverture de l'app après trois heures |
| Neuvaines | Fête, premier jour, prières choisies, heure du rappel | Jours priés, jours manqués | À l'ouverture qui suit le neuvième jour, ou à la main |
| Rappels | Prière, heure, heures silencieuses, libellé | Si le rappel a été touché | À la main |

Tout cela est dans la base des préférences, avec les réglages : même protection, même effacement. « Effacer mes données »
la vide, avec la copie temporaire d'une sauvegarde et l'image d'un verset envoyée. Désinstaller l'app l'ôte aussi.
Au lot D9, « Effacer mes données » ôtera aussi les rappels confiés au téléphone.

**Rappel de confession.** La personne l'allume elle-même, et lit sur le même écran ce qu'il montrera.
- **Discret** au départ, et pour tout rappel réglé avant que ce choix n'existe : « Le moment que vous avez choisi », sous le nom
  de l'app. Ni le mot confession, ni une église.
- **Précis**, si elle le choisit : « Le moment de se confesser », et l'église qui confesse près de son lieu (une ville
  choisie, ou la position du téléphone), avec sa distance et son heure. Sans lieu, aucune église.
- Sur Android, un écran verrouillé peut le cacher (réglage du téléphone).
- Éteint, ou après « Effacer mes données », l'app l'ôte du téléphone. Si le téléphone refuse, elle réessaie à chaque retour.
- Le toucher ouvre « Confession » : cet écran montre combien de points sont cochés, et combien de notes a le cahier.

**Écran verrouillé.** Un rappel se voit sans déverrouiller, et peut paraître sur une montre ou un ordinateur relié au
téléphone. Donc : libellé discret au départ, sans nom de prière ; nom affiché seulement si la personne le choisit ; jamais le
texte d'une prière ; pas de pastille.

**Sauvegarde.** Un fichier JSON créé par la personne. Sur Android, l'app l'écrit dans le dossier choisi, ou l'envoie à une autre
app ; sur iOS, il part par la feuille de partage.
- Android laisse à l'app l'accès au dossier choisi, à ce qu'il contient et contiendra (vu sur l'émulateur). L'app n'y écrit que ses
  sauvegardes et n'y lit rien d'autre. `expo-file-system` ne sait pas rendre cet accès : il se retire dans les réglages d'Android
  (l'app, « Stockage et cache »).
- Dedans : réglages, diocèse, noms du pape et de l'évêque, rappels, neuvaines ; depuis le 26 décembre 2026, tout « Moi » (prénom, image,
  favoris, intentions, jours de prière) et toute la Bible (version, dernier chapitre, surlignages, signets, notes) ; depuis le
  28 décembre 2026, la lectio divina et ses notes, le commentaire choisi, le rappel de confession et le lieu d'où l'on cherche une
  église ; depuis le 31 décembre 2026, les signets, surlignages et notes des livres. Un fichier plus ancien se restaure toujours : il laisse ceux du téléphone. Dehors : la place dans la messe, dans l'office, dans le chapelet et dans les livres. Dehors aussi, les horaires reçus de Confessio.
- **L'examen, le cahier et la date de la dernière confession n'y sont pas**, sauf si la personne le demande : « Y mettre aussi mon
  examen et mon cahier », dans Réglages, sur « Non » à chaque ouverture. Ils sont alors en clair dans le fichier, et l'écran le dit
  avant : qui ouvre le fichier peut les lire. Restaurés, ils retournent dans le coffre. Un fichier qui ne les a pas laisse ceux du
  téléphone.
- Il n'est **pas chiffré**. L'app le dit avant de le créer. L'envoyer dans un nuage ou par courriel, c'est le confier à ce
  service.
- Envoyé, le fichier laisse une copie dans le cache, le temps que l'app choisie le lise : l'examen et le cahier y sont en clair, si
  la personne les y a mis. Elle s'ôte au retour dans l'app, après « Je me suis confessé », à l'ouverture suivante, à l'envoi suivant,
  et par « Effacer mes données » ; jamais pendant que la feuille de partage est ouverte. Si l'envoi échoue, elle s'ôte
  aussitôt. L'app n'efface pas un fichier gardé dans un dossier ou envoyé ailleurs : elle le dit.
- Restaurer remplace les données, après confirmation. Un fichier refusé ne change rien. Un fichier plus ancien, sans « Moi », sans
  Bible ou sans lectio, laisse ce que garde le téléphone, et l'app le dit avant.
- L'app ne lit que le fichier que la personne choisit. iOS en fait une copie pour l'app : elle s'efface après lecture. Android
  laisse à l'app le droit de relire ce fichier-là, et de le modifier si le téléphone l'accorde ; elle ne se sert d'aucun des
  deux (vérifié dans le code ; droit gardé, vu sur l'émulateur).

**Permissions Android de plus**, avec les rappels : `POST_NOTIFICATIONS` (demandée au premier rappel, jamais avant),
`RECEIVE_BOOT_COMPLETED` (reposer les rappels après un redémarrage). Aucune alarme exacte. Celles que Firebase et ses voisins
ajoutent seront bloquées ; le manifeste final est à relire.

**Firebase.** La bibliothèque des rappels, `expo-notifications`, met du code de Google (Firebase) dans l'app Android, même
pour des rappels purement locaux. Sans compte ni fichier Firebase, il ne devrait rien envoyer : **supposé**, à prouver par une
capture du réseau avant toute diffusion. La page de confidentialité devra le nommer. Le propriétaire doit confirmer ce choix
(ADR 0012, point 12).

**iOS.** Tant que la base des préférences part dans la sauvegarde iCloud (tableau ci-dessus), les rappels, les neuvaines, les
intentions et les notes y partiraient aussi. La dette devient plus grave : à régler avant tout build iOS.

## Outils de développement

L'outil en ligne de commande d'Expo envoie des statistiques d'usage. Pour les couper (PowerShell) :

```powershell
$env:EXPO_NO_TELEMETRY = "1"
```

Pendant la phase 0, un premier lancement de `create-expo-app` a envoyé un événement anonyme à Expo (nom du
modèle), avant que la variable soit posée. Cela concerne la machine de développement, pas l'app.

## Prévu

Rien de ce tableau ne sert encore, sauf une part des rappels : ceux d'une sauvegarde restaurée sont déjà gardés dans la base
des préférences, sans sonner. Le coffre du carnet de confession sert à l'examen et au cahier (plus haut) ; le verrou et l'écran caché dans l'aperçu des apps restent à faire. Chaque ligne sera vérifiée sur un vrai téléphone dans sa phase.

| Donnée | Où | Protection | Effacement | Phase |
|---|---|---|---|---|
| Notes sur la messe et l'office | Seconde base SQLite, jamais mêlée au contenu | Stockage privé de l'app, hors des sauvegardes Android (`allowBackup` à `false`) ; iOS à régler | Réglages, ou désinstallation | 8 |
| Rappels | Base des préférences, et notifications locales du système | Aucun serveur ; libellé discret | Réglages | 6 |
| Carnet de confession, verrou et aperçu caché ([ADR 0013](decisions/0013-carnet-de-confession.md), proposé) | Base séparée, chiffrée par le téléphone (AES-256-GCM), clé gardée par le système du téléphone. Qui lit les fichiers du téléphone voit que le carnet a servi, le jour et l'heure de la dernière écriture, et environ combien il y en a eu ; pas ce qu'il dit | Verrou du téléphone, facultatif ; contenu masqué dans l'aperçu des apps ; exclu des sauvegardes du téléphone. Sur iPhone, cette exclusion est une demande au système, pas une garantie : une copie ne s'ouvrirait que sur ce même iPhone | Effacement total, après une confirmation. **Limite** : sur un iPhone sans code, ou qui n'en avait pas à la première note, restaurer une sauvegarde de cet iPhone peut rendre des notes effacées | 8 |
| Journal d'erreurs | Local | Sans donnée de prière ni de confession ; partagé seulement si l'utilisateur le décide | Réglages | 3 et suivantes |

**À vérifier** dans leur phase : exclusion réelle des sauvegardes cloud sur Android et iOS, masquage dans
l'aperçu des apps, illisibilité du carnet hors de l'app.

## Réseau

Aujourd'hui, dans l'app, le réseau ne sert qu'aux horaires de Confessio et aux liens que la personne ouvre. Le fond de carte n'est pas encore dans
la bibliothèque : l'écran des églises n'a que la liste. Prévus : les audios à la demande et les mises à jour.
Un échec réseau ne bloque jamais une prière. Les dons passent par un lien HelloAsso ouvert dans le navigateur.

## Site web

Le site (phase 11) n'aura ni compte, ni télémétrie, ni traceur. Sa page de confidentialité reprendra ce
document, relue par une personne compétente.
