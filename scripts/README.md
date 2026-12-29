# Scripts

## `setup-windows.ps1`

Vérifie l'environnement de développement sous Windows. Il **n'installe rien** et ne change aucun réglage.

Depuis la racine du dépôt :

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/setup-windows.ps1
```

Pour chaque outil, le script affiche ✓ (prêt) ou ✗, avec la commande à lancer soi-même, souvent `winget`.

| Groupe | Vérifié |
|---|---|
| Requis | Node.js 22.13 ou plus, npm, Git, Perl (celui de Git pour Windows : `<Git>\usr\bin\perl.exe`) |
| Facultatif : GitHub | GitHub CLI et sa connexion à github.com |
| App Android | **Requis** : Android Studio avec au moins un AVD, ou un téléphone autorisé en débogage USB. **Facultatif** : JDK 17 ou plus dans `JAVA_HOME`, Android Studio seul, SDK (`ANDROID_HOME`), émulateur, adb |
| Facultatif : dépôt | Dépôt hors de OneDrive |

- Pourquoi un appareil est requis : la phase 0 n'est finie que si l'app vide s'ouvre sur Android
  (spécification, section 7).
- Code de sortie : `0` si tout le requis est prêt, `1` sinon. Le facultatif ne change pas le code.
- Le bilan ne cite que les groupes qui ont un point facultatif en échec.
- Aucun jeton n'est affiché. Les chemins du profil utilisateur sont abrégés en `%USERPROFILE%`.
- Seul effet de bord : si le serveur adb ne tourne pas, le script le démarre pour lister les
  téléphones, puis l'arrête.
- `java` sur le PATH peut être un vieux Java 8 : ce n'est pas grave si `JAVA_HOME` désigne un JDK 17
  ou plus, car Gradle le prend en priorité.

### Modifier le script

- Il doit rester compatible avec **Windows PowerShell 5.1**, celui livré avec Windows.
- Le fichier est en **UTF-8 avec BOM** et en **CRLF** (`.editorconfig` et `.gitattributes`).
  Sans BOM, PowerShell 5.1 lit le fichier comme de l'ANSI et abîme les accents.
- Les commandes externes passent par `Invoke-NativeTool`, avec un délai maximal : PowerShell 5.1
  change la sortie d'erreur des exécutables en erreurs, et `gh auth status` interroge le réseau.

## `setup-mac.sh`

L'équivalent sous macOS. Il **n'installe rien** et ne change aucun réglage. Guide complet :
[docs/installer-sur-mac.md](../docs/installer-sur-mac.md).

Depuis la racine du dépôt :

```bash
bash scripts/setup-mac.sh
```

| Groupe | Vérifié |
|---|---|
| Requis | Node.js 22.13 ou plus, npm, Git, Perl |
| App iOS | **Requis** : Xcode 16.1 ou plus, sélectionné, premier lancement fait ; au moins un simulateur iPhone |
| Facultatif : GitHub | GitHub CLI et sa connexion à github.com |
| Facultatif : dépôt | Dépôt hors d'iCloud Drive et de `~/Library/CloudStorage` (OneDrive, Dropbox…) |

- Code de sortie : `0` si tout le requis est prêt, `1` sinon. Le facultatif ne change pas le code.
- Une version de Node.js différente de `.nvmrc` donne une précision, pas un échec.
- Aucun jeton ni nom de compte n'est affiché. Le dossier personnel est abrégé en `~`.
- Seul effet de bord : lister les simulateurs peut démarrer un service de Xcode (CoreSimulator). Aucun
  simulateur n'est démarré.
- Les outils Android ne sont pas vérifiés.

### Modifier le script

- Il doit rester compatible avec **bash 3.2**, celui de macOS.
- `/usr/bin/git` ouvre une fenêtre d'installation si aucun outil d'Apple n'est là : `check_git` regarde
  `xcode-select -p` avant de le lancer.
- Les commandes externes passent par `run_with_timeout` : macOS n'a pas de commande `timeout`.
