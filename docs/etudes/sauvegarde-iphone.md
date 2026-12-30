# Sortir les données de l'app de la sauvegarde iCloud

Proposition pour l'issue `noasman971/vigilia#26`, écrite le 29 décembre 2026. **Rien n'est codé.** Trois questions à la fin.

Marques : **mesuré** (essai fait), **lu** (sur la page citée), **supposé**, **pas testé**.

## Ce qui se passe aujourd'hui

Sur un iPhone 17e simulé, dans Expo Go (**mesuré**) :

| Dossier, dans Documents | Contenu | Taille | Marqué « à exclure » |
|---|---|---|---|
| `SQLite` | Réglages, noms, intentions, jours de prière, notes de la Bible, lectio | 12 Ko | **Non** |
| `contenu` | Textes de l'app et bibliothèque, qui se refont seuls | 159 Mo | **Non** |
| `vault` | Examen et cahier, chiffrés | Absent pendant l'essai | Rien ne le marque dans le code |

Apple exclut d'office les dossiers temporaires et le cache (**lu** [1]). Documents partirait donc dans la sauvegarde (**supposé**), et « Tout reste sur ce téléphone. », dans Réglages, serait faux sur un iPhone.

## Comment se comporte la marque

Petit programme lancé dans le même iPhone simulé (**mesuré**) :

| Essai | Marque sur le dossier | Marque sur le fichier |
|---|---|---|
| Le fichier est remplacé | Reste | **Perdue** |
| Un fichier s'ajoute | Reste | — |
| Un autre lancement | Reste | — |
| Le dossier est effacé puis recréé | **Perdue** | — |

Il faut donc marquer les dossiers. C'est ce qu'Apple conseille pour un groupe de fichiers (**lu** [1]) ; sa page ne dit pas en toutes lettres que tout
le contenu suit (**supposé**). Elle demande aussi de reposer la marque, car des opérations sur les fichiers peuvent l'ôter (**lu** [1]).

## Solution proposée

Un petit module local, `apps/mobile/modules/backup-guard`, pour iOS seulement, en Swift.

- Il marque `SQLite`, `contenu` et `vault` **au lancement**, puis **chaque fois que l'app passe en arrière-plan**. Une sauvegarde iCloud se
  fait téléphone verrouillé (**supposé**) : l'app est alors déjà passée par là, même au premier jour ou après « Effacer mes données ».
- **Il ne crée, ne déplace et n'efface rien.** Une personne qui a déjà des réglages ne perd rien. Un dossier absent est laissé absent : le coffre se
  sert de cette absence pour savoir que tout est effacé.
- **L'app ne l'appelle jamais.** iOS le lance lui-même, comme d'autres modules d'Expo. Dans Expo Go et sur Android, il n'existe pas, et rien ne
  change.
- Aucune permission, aucune dépendance.

**Tests** : la logique, dans l'iPhone simulé ; un test de `npm test` qui compare la liste des dossiers du module à ceux que le code ouvre, pour
qu'un dossier nouveau ne soit pas oublié ; puis la marque relue sur l'app compilée, avant et après un redémarrage.

**Écartées** : déplacer les bases dans le cache (iOS peut l'effacer) ; marquer Documents entier (Apple n'en parle pas) ; seulement changer la
phrase de Réglages (les intentions partiraient quand même).

## Ce que cela ne garantit pas

- Apple dit que cette marque **guide** le système, sans promettre que rien n'apparaîtra jamais dans une sauvegarde (**lu** [1]).
- Le passage direct d'un iPhone à un autre : les deux pages ne disent pas s'il respecte la marque. **Pas testé.**
- Apple prévoit cette marque pour ce qui peut se refaire, et la déconseille pour les documents d'une personne (**lu** [2]). Pour les intentions et les
  notes, nous l'emploierions exprès, pour la vie privée.
- Un iPhone simulé ne fait pas de sauvegarde iCloud. La preuve finale demande un vrai iPhone.

## La conséquence pour les personnes

En changeant d'iPhone, les réglages, les intentions et les notes **ne suivent plus** par iCloud. Il faut créer une sauvegarde dans Réglages, avant.

Phrase proposée sous « Tout reste sur ce téléphone. », sur iPhone seulement : « Pour changer d'iPhone, créez d'abord une sauvegarde. »

## Questions pour le propriétaire

1. Cette solution te va-t-elle ?
2. La phrase proposée te va-t-elle ?
3. Le module de la PR du coffre Android (`device-guard`) devait aussi servir à cela (ADR 0013, 4.3). Je conseille deux modules : celui-ci peut
   entrer sans attendre les essais Android. D'accord ?

Pour compiler l'app iPhone, il faut aussi installer CocoaPods sur le Mac : je le demande à part à Nadley.

## Sources

1. [Apple, « Optimizing Your App's Data for iCloud Backup »](https://developer.apple.com/documentation/foundation/optimizing-your-app-s-data-for-icloud-backup)
2. [Apple, `isExcludedFromBackup`](https://developer.apple.com/documentation/foundation/urlresourcevalues/isexcludedfrombackup)

Pages lues le 29 décembre 2026.
