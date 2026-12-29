# Essayer Vigilia sur votre téléphone

Première version, en latin : messe, calendrier, les huit heures de l'office, chapelet, prières. Sur le poste qui a la bibliothèque
d'essai, elle a en plus les Bibles, des textes français, l'examen de conscience et les églises. Elle s'ouvre dans **Expo Go**, une app
gratuite qui charge Vigilia depuis ce PC Windows. Rien n'est publié.

## 1. Ce qu'il faut

- **Un téléphone Android**, avec environ 30 Mo libres en plus d'Expo Go ; 160 Mo de plus avec la bibliothèque. **iPhone** : jamais
  essayé, commencer par Android.
- **Expo Go, au SDK 58**, depuis le Play Store. À vérifier au moment de l'essai : le Play Store ne propose qu'une version,
  celle du dernier SDK, et elle a pu changer. Si elle refuse le projet, voir « Si ça ne marche pas ».
- **Le même Wi-Fi** pour le téléphone et le PC. Pas un Wi-Fi « invité », pas de VPN.

## 2. Lancer l'app

Dans PowerShell, **depuis le dossier du dépôt**, une commande à la fois.

Prendre la dernière version (réseau) :

```powershell
git switch main
```

```powershell
git pull
```

Installer les outils (réseau, quelques minutes) :

```powershell
npm install
```

Construire les textes. Le réseau ne sert que la première fois :

```powershell
npm run contenu
```

Couper les statistiques d'usage d'Expo. À refaire dans chaque nouvelle fenêtre :

```powershell
$env:EXPO_NO_TELEMETRY = "1"
```

Lancer :

```powershell
npm.cmd run start -w "@vigilia/mobile" -- --no-dev --minify
```

- Écrire bien `npm.cmd`. Avec `npm` seul, PowerShell perd les deux options de la fin.
- Ces options donnent une app plus rapide et sans messages de développement.
- La copie des textes dans l'app (`npm run contenu:app`) se fait toute seule à ce moment.

**Avec la bibliothèque d'essai** (Bibles, français, églises), sur le poste qui a ses textes, construire puis lancer ainsi. Elle est pour
votre téléphone seulement, jamais à diffuser :

```powershell
npm run contenu:bibliotheque -- --prive
```

```powershell
npm.cmd run start:prive -w "@vigilia/mobile" -- --no-dev --minify
```

Pour revenir à la version publique : `npm run contenu:app -- --publique`.

Un QR code s'affiche. Dans Expo Go, choisir de scanner un QR code. Le premier chargement prend une minute ou plus. L'app
copie ensuite ses textes sur le téléphone, une seule fois, puis ouvre l'accueil. La bibliothèque se copie après, pendant que l'app
marche déjà. Pour arrêter : `Ctrl` + `C` dans PowerShell.

### Si ça ne marche pas

- **Windows demande si Node.js peut utiliser le réseau** : cocher « Réseaux privés », puis autoriser. Si la demande a été
  refusée : Sécurité Windows, « Pare-feu et protection du réseau », « Autoriser une application via le pare-feu »,
  cocher « Privé » pour Node.js.
- **Le téléphone ne trouve pas le PC** : sous le QR code, PowerShell écrit `Metro: exp://192.168.…:8081`. Dans le navigateur
  du téléphone, ouvrir `http://192.168.…:8081/status`, avec les mêmes chiffres. La page doit dire
  `packager-status:running`. Sinon, c'est le Wi-Fi ou le pare-feu. Vérifier que Windows tient ce Wi-Fi pour un réseau
  « privé ».
- **Toujours rien : passer par le câble** (pas encore essayé sur un vrai téléphone). Autoriser le « débogage USB » sur le
  téléphone, le brancher, puis :

  ```powershell
  npm.cmd run android -w "@vigilia/mobile" -- --localhost --no-dev --minify
  ```

  Si la commande propose de remplacer Expo Go alors qu'il marche déjà, répondre non : cela effacerait vos réglages.
- **Expo Go refuse la version du projet** : la version 58.0.6, celle des essais, est gardée sur ce PC. Désinstaller
  Expo Go du téléphone, le brancher comme ci-dessus, puis :

  ```powershell
  & "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" install "D:\Android\telechargements\expo-go-58.0.6\Expo-Go-58.0.6.apk"
  ```

## 3. Le mode avion, honnêtement

Les textes et le calcul du jour sont **dans le téléphone**. Mais dans Expo Go, le **code** de l'app vient du PC à chaque
ouverture. Donc :

| Ce que vous faites | Ce qui se passe | D'où on le sait |
|---|---|---|
| Couper le réseau, l'app ouverte | Tout continue : messe, office, calendrier, prières | Lu dans le code : l'app arrive en un seul morceau, avec ses polices, et ne demande plus rien au PC. Reste à voir : c'est votre essai |
| Passer à une autre app, puis revenir | L'app est encore là, sauf si Android l'a fermée pour gagner de la place | Supposé |
| Fermer l'app, puis la rouvrir **sans le PC** | Elle ne s'ouvre pas | Lu dans Expo Go 58.0.6 : il refuse sa copie d'un projet venu d'un PC, et la redemande |

**La bonne façon d'essayer une messe en mode avion :**

1. Ouvrir l'app avec le PC allumé, et attendre l'accueil.
2. Mettre le mode avion. Vérifier que le **Wi-Fi** est coupé aussi : Android le garde parfois.
3. Sur le PC, arrêter par `Ctrl` + `C`. L'app ne peut alors plus rien recevoir.
4. Suivre la messe entière. Ne pas fermer l'app, et ne pas changer la taille des lettres **du téléphone** : cela relance
   Expo Go (vu sur le téléphone simulé). La taille dans l'app, par le bouton des réglages de lecture, ne risque rien.

À l'église, gardez votre livre avec vous : si Android ferme l'app, elle ne reviendra pas sans le PC. Une app qui s'ouvre
seule, sans PC, demande un vrai build. Il n'existe pas encore ([publication.md](publication.md)).

## 4. La liste d'essai

- [ ] **Une messe entière en mode avion**, sans chercher une page (ce que demande la phase 4).
- [ ] La messe d'un autre jour, depuis le calendrier de l'accueil.
- [ ] **Une journée d'office**, de Matines à Complies, sans blocage (ce que demande la phase 5).
- [ ] Quitter une heure au milieu, puis y revenir : l'app reprend à la même ligne.
- [ ] Un chapelet entier : toucher avance, glisser recule. Sentir la **vibration** : un coup pour l'*Ave*, deux pour le
      *Pater*, un long pour le *Glória Patri*.
- [ ] La **taille du texte** : le bouton des réglages, dans la barre du bas, puis « Taille du texte ». La plus petite, la plus grande.
- [ ] Le thème **« Église »**, dans le noir : bouton en haut de l'accueil. Un second appui rend le thème d'avant.
- [ ] Une prière, par « Découvrir », « Prières », et la recherche d'un mot latin.
- [ ] Le **rappel de confession** : l'allumer, choisir une heure proche, fermer l'app. Sonne-t-il ? Dit-il bien ce que l'écran annonçait ?
- [ ] Avec la bibliothèque d'essai : un chapitre de la Bible et ses commentaires, un jour de lectio, l'examen, « Où se confesser » avec
      et sans la position.
- [ ] Le téléphone couché, pendant une lecture.
- [ ] Une **sauvegarde** : Réglages, « Mes données », « Créer une sauvegarde », dossier « Documents ». Changer un réglage,
      « Restaurer une sauvegarde » : l'ancien réglage revient.

**L'examen et le cahier** : dans cet essai, ils ne sont pas chiffrés, et l'app le dit. N'y mettre rien de vrai.

**Dire ce qui gêne** : dans la conversation avec Claude, une ligne par chose qui gêne. Dans l'app,
« Signaler une erreur » n'envoie encore rien.

> Jour affiché : 27 décembre 2026. Où : Vêpres (ou messe, chapelet…). Partie : hymne. Ce qui gêne : …
> Taille du texte et thème : 25 pt, Église. Capture jointe.

Pour un **texte** qui semble faux, ajouter ce que dit votre livre, et lequel. Rien n'est corrigé de mémoire.

## 5. Ce qui n'y est pas encore

- **Le français de l'office.** La messe a le français de trois vieux livres, canon compris. Restent en latin : au canon, saint Joseph
  et les prières propres aux grandes fêtes (jusqu'au 1ᵉʳ janvier pour Noël) ; les fêtes d'après 1882.
- **Les rappels des prières.** Seul celui de confession sonne.
- **Le verrou du cahier de confession.**
- **Le texte de l'Angélus, en latin.** Sans la bibliothèque, sa page montre le *Regina cæli*.
