# 0012. Dévotions et rappels

- Date : 2026-12-25
- Statut : acceptée pour la conception (décisions techniques déléguées le 3 décembre 2026). Points 3 et 5 tranchés le
  26 décembre 2026 (section 1.1) ; les autres points de la section 11 attendent le propriétaire.
- Phase : 6, « Dévotions et rappels » (spécification, sections 6 et 7)
- Liens : ADR [0002](0002-sans-backend-ni-compte.md), [0006](0006-divinum-officium-reference-latine.md),
  [0009](0009-architecture-de-l-app.md) ; [devotions.md](../devotions.md) (règles et adresses des textes) ;
  [parcours-utilisateur.md](../parcours-utilisateur.md), [vie-privee.md](../vie-privee.md),
  [design-system.md](../design-system.md)
- Dans d'autres branches : ADR 0010 (office divin), ADR 0011 (Bible française), étude des rappels du collaborateur
  (`docs/etudes/rappels.md`, PR `noasman971/vigilia#8`), qui apporte les mesures sur iOS citées ici.

Marques : **vérifié**, lu pour cette note dans le code, la base ou une documentation officielle ; **lu**, repris d'une étude
sans nouvelle lecture ; **mesuré** ; **supposé** ; **pas testé**.
Rien n'a été essayé sur un vrai téléphone ; les rappels l'ont été sur un iPhone simulé (6.8). État du code : section 9.5. Note relue et corrigée le même jour : adresses relues dans
la base, faits techniques relus à leur source, lots redécoupés.

## 1. Contexte

- La spécification demande chapelet, Angélus, neuvaines, prières courantes, litanies, rappels et sauvegarde locale. Fin de
  phase : « rappels vérifiés sur un vrai téléphone pendant une semaine, changement d'heure simulé ».
- L'app a déjà la route du chapelet, ses liens, le réglage `rosaryVibration` (caché) et une maquette acceptée. Les prières,
  les neuvaines, les rappels et la sauvegarde n'ont **aucune maquette**.
- La base a les prières du chapelet et une quarantaine d'autres. Elle n'a ni l'Angélus entier, ni les noms des mystères,
  ni leur répartition, ni les litanies de Lorette ([devotions.md](../devotions.md)).
- Tout ce que l'app garde ici dit quelque chose d'une pratique religieuse : donnée sensible. Rien ne part, rien ne compte
  la personne, rien ne la culpabilise.

### 1.1 Mise à jour du 26 décembre 2026 : le chapelet entier

Le propriétaire a remis cinq documents : les mystères joyeux, lumineux, douloureux et glorieux, chacun sous une forme
simplifiée et une forme complète, et le chapelet de la Miséricorde. Ils disent ce qui se récite, dans quel ordre, et donnent
pour chaque mystère un passage de l'Écriture, une méditation et une grâce. Avec la maquette acceptée le même jour, ils
tranchent les **points 3 et 5**.

- **Les textes français sont dans la bibliothèque**, jamais dans le code ni dans le dépôt (document `rosary`,
  [modele-de-donnees.md](../modele-de-donnees.md), « La bibliothèque »). Le latin reste celui de la base de contenu.
- **Quatre formes** : `simple`, `full`, `mercy`, et `latin` quand la bibliothèque n'a pas ces textes. Ce qui se dit dans
  chacune : [devotions.md](../devotions.md), section 2.
- **Les mystères lumineux** sont au choix, comme les trois autres séries. L'app ne les propose jamais d'elle-même : la série du
  jour reste l'une des quinze (point 4).
- **Droits non réglés.** Auteur et licence inconnus ; des passages viennent sans doute de traductions modernes protégées
  (**supposé**). Fiche `content/sources/chapelet-documents.json` : `a_clarifier`. Donc bibliothèque privée seulement : une app
  publiée aujourd'hui n'aurait que le chapelet latin, sans méditation ni Miséricorde.
- **Un écart à connaître.** Les mystères lumineux et le chapelet de la Miséricorde ne sont pas dans les livres de 1962. C'est
  un choix du propriétaire, dans l'écran « Chapelets » ; il ne touche ni la messe ni l'office.

## 2. Ce qui se fait tout de suite, ce qui attend

État du 25 décembre 2026. Pour le chapelet, voir 1.1.

| Sujet | Sans aucune réponse du propriétaire | Ce qui attend, et quoi |
|---|---|---|
| Chapelet | Cinq dizaines grain par grain, série au choix, vibration, reprise | Noms des mystères (3), série du jour (4), début et fin (5) |
| Angélus | *Regina cæli* au temps pascal ; choix de la prière selon le jour | Texte de l'Angélus (1), bornes du soir (2) |
| Prières | 42 prêtes : 35 courantes, 5 pour la messe, 2 pour l'office | Textes à fournir (1, 6, 10) ; « Dóminus vobíscum » de trois d'entre elles (19) |
| Litanies des saints, psaumes | Rien avant que l'office soit sur `main` | Phase 5, pas le propriétaire |
| Neuvaines | Dates, jour du jour, prières au choix, rappel | Verset et oraison de la fête (7), dernier jour (8) |
| Rappels | Tout le code, l'essai à l'émulateur | Firebase avant toute diffusion (12) ; un téléphone pendant une semaine (18) |
| Sauvegarde | Tout | — |

**Un agent ne peut pas déclarer la phase finie** : la semaine d'essai demande un vrai téléphone et une personne.

## 3. Décisions techniques

| Sujet | Choix | Écarté, et pourquoi |
|---|---|---|
| Place de la logique | Dans l'app, modules purs : `src/devotions/`, `src/reminders/`, `src/backup/` | Un paquet `@vigilia/devotions` : l'app en est le seul usage ; les modules purs se déplaceront sans changement le jour où le site en aura besoin. Le moteur : il ne calcule que la liturgie |
| Textes | Catalogue d'adresses, aucun mot latin dans le code ; morceau = première ligne et nombre de lignes, empreinte gardée par un test | Repérer un morceau par ses premiers mots : ce serait écrire du latin dans le code |
| Psaumes et litanies | `splitHourText`, `expandPrayer` et `readPsalm` de la phase 5 | Les récrire dans l'app |
| Données gardées | `expo-sqlite/kv-store`, une clé JSON versionnée par sujet | Seconde base SQLite dès maintenant (spécification, section 3) : quelques objets courts, sans requête ni jointure. Elle viendra avec les notes (phase 8). **Écart avec la spécification** : point 14 |
| Rappels de chaque jour | Rappel **répété**, à heure fixe | Une date à la fois : à 12 rappels par jour, la réserve de 60 se vide en cinq jours. **Écart avec la spécification** : point 13 |
| Rappels d'une neuvaine | Rappels **datés**, les plus proches d'abord : c'est la fenêtre glissante | Répétés : ils sonneraient après la fin |
| Recharge | À l'ouverture, au retour au premier plan, à chaque changement | `expo-background-task` : ne tourne qu'avec du réseau, quand le système le veut (vérifié). Contraire à « hors ligne d'abord » |
| Bibliothèque des rappels | `expo-notifications` ~58.1.12, derrière un port d'un seul fichier | Module natif à soi : quitter Expo Go, du Kotlin et du Swift à tenir. Reste le repli : le port seul changerait |
| Heure exacte (Android) | Aucune permission d'alarme exacte. L'app écrit « vers 7 h » : jusqu'à une heure de retard dès Android 12, plus en économie de batterie (vérifié) | `USE_EXACT_ALARM` : réservée par Google Play aux réveils, minuteurs et agendas (vérifié). `SCHEDULE_EXACT_ALARM` : pas accordée sur une installation neuve (vérifié) ; à offrir plus tard si le retard mesuré gêne |
| Vibration | Android : `Vibration` de React Native, durées choisies. iOS : `expo-haptics` ~58.0.8, sans durée réglable. `VIBRATE` rétablie | `performAndroidHapticsAsync`, qui se passe de `VIBRATE` et que Google conseille : ses effets changent d'un téléphone à l'autre, et il se tait si le retour tactile du système est coupé (vérifié). Or distinguer *Ave*, *Pater* et *Glória Patri* sans regarder est le but. Google juge les durées choisies « souvent trop fortes » (vérifié) : à essayer en main. `VIBRATE` s'accorde sans question et ne donne accès à aucune donnée |
| Garder la sauvegarde | Android : un dossier choisi, par `Directory.pickDirectoryAsync`, déjà installé ; la feuille de partage en second. iOS : la feuille de partage, `expo-sharing` ~58.0.25 (vérifié : aucune permission, MIT) | La feuille de partage seule, choix du départ, corrigé le 25 décembre 2026 : sur l'émulateur, elle n'offrait aucun moyen de garder le fichier sur le téléphone. Limite acceptée : Android 11 et suivants refusent « Téléchargements » et la racine (vérifié) ; le choix s'ouvre donc sur « Documents ». « Enregistrer sous » n'existe pas dans `expo-file-system` 58 (vérifié dans son code) |
| Lecture de la sauvegarde | `File.pickFileAsync`, déjà installé | `expo-document-picker` : un paquet de plus pour rien. Limite acceptée : `File.pickFileAsync` rend la même réponse si la personne renonce ou si le choix échoue (vérifié dans son code) ; l'app ne dit alors rien |
| Format de la sauvegarde | JSON versionné | Copie de la base SQLite : liée au schéma, et un fichier inconnu à ouvrir |
| Place du « Retour » au chapelet | En haut, comme la maquette, sous le nom « Retour » | En bas : la barre du bas a déjà « Précédent », « Mystères », « Aa », « Suivant » |
| « 3e dizaine » | « Troisième dizaine » | Cormorant n'a pas l'exposant « ᵉ » |

Tout reste dans **Expo Go** pour coder (ADR 0009). L'essai d'une semaine demande un build : Expo Go a d'autres
permissions et une autre icône. De plus, une anomalie ouverte (expo/expo n. 53907, vérifié le 25 décembre 2026) dit que les
canaux y échouent sous Android 13, donc peut-être l'invite. Une seule personne l'a signalée, Expo n'a pas répondu : essayer
les rappels sur un build de développement si l'émulateur le confirme.

## 4. Modèle de données

Types en anglais, comme tout le code. Une forme peut gagner un champ facultatif sans changer de version.

### 4.1 Prière

```ts
/** Adresse d'un texte dans la base. `excerpt` : morceau d'une section, lignes comptées depuis 1. */
type TextAddress = {
  readonly domain: TextDomain;
  readonly file: FileId;
  readonly section: string;
  readonly excerpt?: { readonly firstLine: number; readonly lineCount: number };
};

type Prayer = {
  /** Clé stable (« salve-regina ») : liens, rappels, neuvaines, sauvegarde. */
  readonly id: PrayerId;
  /** Nom montré : un mot de l'app, sans accents de lecture (« Salve Regina », comme la maquette). */
  readonly title: string;
  readonly group: PrayerGroup;
  readonly parts: readonly TextAddress[];
};
```

- `readPrayer(prayer, texts)` rend des parties prêtes pour `buildDisplayBlocks`. Une adresse vide rend un bloc « absent »,
  jamais un trou. Les réglages d'affichage (croix, *Allelúja*) s'appliquent ensuite, dans `buildDisplayBlocks`, comme à la
  messe ; le lot D11 ajoutera ici ceux que les psaumes et le nom du pape demandent.
- Un appel (`$Oremus`, `&Gloria`) se lit dans le domaine de l'adresse, car les deux fichiers de prières diffèrent
  ([devotions.md](../devotions.md), « Appels dans un texte »). L'ordre de plusieurs `parts` cite toujours sa source.
- Une prière en attente de l'office, à relire ou à fournir **n'est pas au catalogue**. La liste ne grise rien et ne promet
  rien.

### 4.2 Dévotion et étape : le chapelet

Refait le 26 décembre 2026 (`rosary-forms.ts`, `rosary-steps.ts`) :

```ts
type MysterySeries = 'joyful' | 'sorrowful' | 'glorious' | 'luminous';
type RosaryFormId = 'simple' | 'full' | 'mercy' | 'latin';

/** Prières d'un même pas, dans l'ordre où elles se disent. */
type SaidPrayers = readonly [RosaryPrayer, ...RosaryPrayer[]];

type RosaryForm = {
  readonly opening: readonly OpeningStep[];
  /** Vrai : la page du mystère vient avant chaque dizaine. */
  readonly hasMysteries: boolean;
  readonly largeBead: RosaryPrayer;
  readonly smallBead: RosaryPrayer;
  readonly decadeEnd: readonly SaidPrayers[];
  readonly closing: readonly SaidPrayers[];
};

type RosaryStep =
  | { readonly kind: 'mystery'; readonly decade: Decade }
  | { readonly kind: 'prayer'; readonly moment: 'opening' | 'decade' | 'closing'; readonly decade: Decade | null;
      readonly prayers: SaidPrayers; readonly count: BeadCount | null; readonly bead: number };
```

- `listRosarySteps(form)` rend la suite : 72 pas en `simple` et en `latin`, 84 en `full`, 60 en `mercy`. Tout l'écran s'en
  déduit : titre, phrase dite, grain allumé, vibration. Aucun écran ne compte les pas lui-même.
- Grains : 0 la croix, 1 à 5 le pendant, 6 à 59 le tour, 60 la médaille. Une prière sans grain à elle garde le grain d'avant.
- Changer la forme est une donnée. Changer de forme en priant garde le même grain (`findSamePlace`).
- Le lot D3 avait 60 étapes, une seule forme `decades-only` et trois séries : cette version n'existe plus.

### 4.3 Place dans le chapelet (le compteur de grains)

```ts
type RosaryPlace = { readonly form: RosaryFormId; readonly series: MysterySeries; readonly step: number; readonly savedAt: number };
```

- Une seule place, clé `rosary-place.v1`, écrite à **chaque** grain : une app tuée ne prévient pas.
- Au dernier pas, « Suivant » devient « Terminer » : lui seul ferme l'écran. Toucher la page n'y fait plus rien, pour ne pas
  sortir sans le vouloir quand on ne regarde pas.
- **Effacée** à la fin, à « Recommencer », quand « Reprendre là où j'étais » passe sur « Non », et à l'ouverture de
  l'app si elle a plus de trois heures. Si la forme a changé entre-temps, elle se reprend au même grain. Une Miséricorde
  commencée ne se reprend que si la Miséricorde est demandée.
- Le jour n'est pas exigé : un chapelet passe minuit. La messe, elle, l'exige.
- Ni total, ni date de chapelet fini, ni série de jours. Rien ne permet de les reconstruire.
- `takeLaunchResume` rend une messe, une heure de l'office (phase 5, lot L18) ou un chapelet, la plus récente des trois
  places, sous un type à `kind`. Les deux entrées suivent : `+native-intent.ts`, et
  `(tabs)/index.tsx` pour Expo Go.

### 4.4 Neuvaine

```ts
type Novena = {
  readonly id: string;
  /** Fête et son jour cette année-là ; `null` : neuvaine sans fête. */
  readonly feast: { readonly file: FileId; readonly date: string } | null;
  /** Premier jour, « 2026-11-29 ». */
  readonly firstDay: string;
  readonly prayers: readonly PrayerId[];
  /** Heure du rappel, ou `null`. */
  readonly reminder: WallTime | null;
};
```

- `computeNovenaStart(feastDate, end)` ; `end` vaut `'eve'` ou `'feast'` (point 8). Réglé sur `'eve'`.
- `findNovenaDay(novena, today)` rend « pas commencée », le jour de 1 à 9, ou « finie ». Le jour se **déduit** de la date.
- « Reprise possible » : « Changer de jour » déplace `firstDay`. L'app ne garde ni les jours priés, ni les jours
  manqués, et ne demande jamais si le jour a été prié.
- La fête se choisit dans les jours calculés par le moteur (fiche d'un jour, ou fêtes à venir) : aucune liste choisie à la
  main. Transfert compris.
- Fête à moins de neuf jours : la neuvaine s'ouvre à son jour du moment, et l'écran le dit. Rien n'est « manqué ».
- Finie, elle s'efface à l'ouverture suivante. Trois neuvaines à la fois au plus.
- `listNovenaReminders(novena)` rend ses neuf rappels datés (4.5). Le plan ne connaît pas les neuvaines.

### 4.5 Rappel

```ts
/** Heure de la montre, sans fuseau. */
type WallTime = { readonly hour: number; readonly minute: number };

type ReminderTarget =
  | { readonly kind: 'rosary' }
  | { readonly kind: 'angelus' }
  | { readonly kind: 'mass' }
  | { readonly kind: 'novena'; readonly novena: string }
  // Plus tard : 'office', avec son heure. L'écran d'une heure existe (phase 5, lot L18).
  /** Clé du catalogue. Une clé inconnue ouvre la liste des prières (lot D9). */
  | { readonly kind: 'prayer'; readonly prayer: string };

/** Un rappel de chaque jour ne vise jamais une neuvaine : il sonnerait après elle. */
type DailyTarget = Exclude<ReminderTarget, { readonly kind: 'novena' }>;

type Reminder = { readonly id: string; readonly target: DailyTarget; readonly time: WallTime; readonly isOn: boolean };

/** Rappel d'un seul jour : « 2026-11-29 ». */
type DatedReminder = {
  /** Identifiant donné tel quel au téléphone : « novena:<id>:<date> ». */
  readonly id: string;
  readonly target: ReminderTarget;
  readonly date: string;
  readonly time: WallTime;
};

type ReminderSettings = {
  readonly reminders: readonly Reminder[];
  /** Heures silencieuses, début compris, fin exclue ; peuvent passer minuit. `null` au départ. */
  readonly quietHours: { readonly from: WallTime; readonly to: WallTime } | null;
  /** `discreet` au départ : le rappel ne nomme pas la prière. */
  readonly wording: 'discreet' | 'named';
};
```

- Ces types sont dans `reminders.ts` et n'importent rien de `devotions/` : le lot D8 se code seul.
- Une clé gardée (rappel, prière, neuvaine) a 1 à 64 signes : lettres sans accent, chiffres, tirets (`isStoredId`).
- Le rappel d'une neuvaine est dans la neuvaine : il finit avec elle.
- 24 rappels de chaque jour au plus. Il reste au moins 36 places pour les rappels datés ; trois neuvaines en demandent 27.
  **La file ne peut donc pas être pleine avec ces bornes** (51 au plus, sur 60). Le cas reste codé et testé avec une limite
  plus basse : les heures de l'office s'y ajouteront.
- Le rappel de l'Angélus n'est pas proposé tant que son texte manque : un rappel ne doit pas ouvrir une page vide. Depuis l'ADR 0016, la
  page n'est plus vide sans lui : elle montre le *Regina cæli*, toute l'année. La règle tient quand même (lot D9) : ce rappel mènerait
  au *Regina cæli* en plein Avent. L'ajout et la cloche se masquent donc ; un rappel déjà là, venu d'une sauvegarde, reste dans la
  liste, pour qu'il puisse s'éteindre. Au propriétaire : point 1.

### 4.6 Sauvegarde

```json
{
  "format": "vigilia-sauvegarde",
  "version": 1,
  "createdOn": "2026-12-25",
  "excluded": ["confession"],
  "data": {
    "settings": {}, "reminders": { "reminders": [] }, "novenas": [],
    "personal": { "favourites": [], "intentions": [], "prayedDays": [] }, "bibleNotes": { "marks": [] }
  }
}
```

`personal` et `bibleNotes` sont facultatifs : ajoutés le 26 décembre 2026, sans changer de version. Une app plus ancienne les ignore.

Détail et contrôle : section 7.

### 4.7 Clés gardées sur le téléphone

| Clé | Contenu | Dans la sauvegarde | Disparaît |
|---|---|---|---|
| `settings.v1` (existe) | Réglages | oui | « Effacer mes données » |
| `reading-position.v1` (existe) | Place dans la messe | non | idem. Après trois heures, elle s'efface à l'ouverture de l'app (lot D5) |
| `rosary-place.v1` | Place dans le chapelet | non | idem, à la fin, ou trois heures |
| `novenas.v1` | Neuvaines en cours | oui | idem, ou à la fin |
| `reminders.v1` | Rappels, heures silencieuses, libellé | oui | idem |
| `personal.v1` | « Moi » : prénom, image, favoris, intentions, jours de prière | oui, depuis le 26 décembre 2026 | idem |
| `bible-notes.v2` | Bible : version, dernier chapitre, surlignages, signets, notes | oui, depuis le 26 décembre 2026 | idem |
| `reminders-posted.v1` | **N'existe pas** (lot D9) : le téléphone garde la signature de chaque rappel (6.5) | — | — |

## 5. Où va le code

Couches de l'app : [architecture.md](../architecture.md), « L'app ». `devotions/`, `reminders/` et `backup/` sont au
niveau des données, avec `liturgy/` et `preferences/`.

| Dossier (`apps/mobile/src/`) | Pur (Vitest, sans téléphone) | Touche le téléphone, ou dessine |
|---|---|---|
| `devotions/` | `text-address.ts`, `prayer-catalogue.ts`, `read-prayer.ts`, `prayer-blocks.ts`, `rosary-steps.ts`, `rosary-place.ts`, `angelus.ts`, `novena.ts`, `stored-novenas.ts` | — |
| `screens/rosary/` | `rosary-ring.ts` (place de chaque grain), `rosary-words.ts` | écran, tour, zone de touche, barre, feuille des mystères |
| `screens/prayers/` | `prayer-list.ts` | liste, page d'une prière, Angélus, neuvaine |
| `reminders/` | `reminders.ts`, `stored-reminders.ts`, `plan-reminders.ts`, `wall-time.ts` | `notification-port.ts`, seul à importer `expo-notifications` ; `reminder-session.ts` |
| `screens/reminders/` | `reminder-words.ts` | écran « Rappels » |
| `preferences/` | `set-all.ts` (écriture groupée, tout ou rien) ; `stored-json.ts` : lecture d'une liste, élément par élément | `store.ts` |
| `backup/` | `backup-file.ts`, `collect-backup.ts`, `read-picked-backup.ts`, `restore-backup.ts`, `clean-up-at-launch.ts` | `backup-port.ts` |
| `device/` | — | `haptics.ts` |

Routes nouvelles : `/priere/[id]`, `/angelus`, `/neuvaine/[id]`, `/rappels`. `/chapelet` existe.

Règles qui valent pour tous les lots :

- Un module pur reçoit textes, horloge et stockage en argument, et n'importe ni React Native ni Expo.
- Un port par module natif. Chacun a son faux dans `test-ui/support/`.
- Le journal (`console.warn`) ne nomme ni prière, ni rappel, ni neuvaine.
- La zone du chapelet prend les gestes sur le contenu du défilement, jamais par un `Pressable` autour (piège connu
  d'Android). Aucune propriété SVG n'est animée : le halo bouge par `transform` et `opacity`.

## 6. Rappels

### 6.1 Le plan

`planReminders({ now, settings, dated, limit })` est pure ; `dated` : `DatedReminder[]`. `now` est une date et une heure
**de la montre** : le plan ne connaît ni fuseau, ni instant, ni neuvaine.

1. Ôter les rappels éteints, puis ceux des heures silencieuses. Un rappel dans cette plage **ne sonne pas** ; il n'est
   pas déplacé. **Aucun écran ne règle ces heures** (lot D9) : la demande n'en parle pas, et le plan sait déjà les suivre.
2. Un rappel de chaque jour prend une place, pour toujours.
3. Les rappels datés à venir se rangent du plus proche au plus lointain, jusqu'à **60** places en tout.
4. Rendre les rappels à poser, ceux qui sont ôtés et pourquoi, et le dernier jour couvert si la file est pleine.

Précisions du lot D8 :
- Un rappel daté à la minute présente est passé.
- Heures silencieuses de même début et de même fin : aucune, plutôt que toute la journée.
- « Dernier jour couvert » : la veille du premier rappel daté laissé faute de place. Un jour servi à moitié n'est pas couvert.

Pourquoi 60 et pas 64 : iOS ne garde que 64 rappels par app, sans rien dire de plus. **Mesuré** par l'étude du
collaborateur sur iOS 27.3 : il garde les **derniers ajoutés**, pas les plus proches. On ne compte donc pas sur lui.

### 6.2 Heure locale et changement d'heure

| Rappel | Android | iOS |
|---|---|---|
| De chaque jour | `DAILY` : l'instant est recalculé après chaque envoi, avec le fuseau du moment (vérifié dans le code) | `DAILY` : heure de la montre (vérifié : `UNCalendarNotificationTrigger` répété) |
| Daté | `DATE` : un instant, calculé par `toInstant(date, time)` | `CALENDAR`, sans répétition : heure de la montre. Jamais `DATE` : Expo en fait un compte à rebours (vérifié dans le code) |

- `toInstant` est `new Date(année, mois, jour, heure, minute)` : JavaScript applique les règles du fuseau. **Vérifié**
  sous Node : 2 h 30 le 28 mars 2027 à Paris, heure qui n'existe pas, donne 3 h 30 ; 2 h 30 le 31 octobre 2027, qui
  existe deux fois, donne la première. Sous Hermes : **supposé**.
- **Pour le lot D9.** La nuit où l'on recule, la montre annonce une seconde fois 2 h 30 : le plan dit « à venir », alors que
  l'instant est passé. Ne pas confier au téléphone un rappel daté dont l'instant est passé. *Limite acceptée* : la nuit où
  l'on avance, un rappel daté à 2 h 30 est ôté si l'app s'ouvre entre 3 h et 3 h 30, car la montre a sauté son heure.
- Tests du « changement d'heure simulé » : `process.env.TZ`, comme `test/liturgy/day-clock.test.ts`. Fuseaux : Paris,
  New York, Lord Howe (décalage de 30 minutes), et un fuseau sans changement d'heure.

### 6.3 Voyage

La bibliothèque n'écoute pas le changement de fuseau (vérifié dans son manifeste). Sur Android, le premier rappel après
un vol peut sonner à l'ancienne heure, puis se corrige.

Chaque rappel posé porte le fuseau de son plan, dans sa signature (6.5). S'il a changé à l'ouverture ou au retour au premier plan, tout est
reposé. Pas de récepteur natif : il demanderait de quitter Expo Go.

**Reste supposé.** Hermes garde le décalage du fuseau en mémoire et ne voit pas seul qu'il a changé : l'app doit
appeler `resetTimezoneCache()` (vérifié, `hermes-interfaces.h`). Rien dans les sources de React Native 0.88.2 ne l'appelle
(vérifié par recherche). Une app restée ouverte pendant un vol poserait donc les rappels datés d'une neuvaine à l'ancienne
heure, et `useToday` pourrait garder l'ancien jour, jusqu'au prochain démarrage (**supposé**, pas testé). Les rappels de
chaque jour n'y sont pas exposés : le système calcule leur instant. La signature porte aussi l'instant calculé : au démarrage
suivant, il diffère, et le rappel se repose (test « le décalage lu était périmé »). `resetTimezoneCache()` n'est appelé nulle part :
rien ne l'offre à l'app sans module natif. Sur iPhone, l'heure d'un rappel daté est celle de la montre : seul l'ancien jour resterait à craindre.

### 6.4 Temps pascal

Le texte d'un rappel répété est fixe : « Angélus » serait faux à Pâques si l'app n'était pas rouverte. Donc :

- le rappel ne dit jamais laquelle des deux prières est celle du jour. Libellé discret : aucune n'est nommée. Libellé
  précis : les deux le sont, « Angélus ou *Regina cæli* » (mots à valider, point 15) ;
- l'écran `/angelus` choisit la prière à l'ouverture, d'après `computeLiturgicalSeason` ;
- l'autre prière reste à une touche. Aucun soir n'est donc sans issue, quelle que soit la réponse au point 2.

### 6.5 Confier le plan au système

`syncPrayerReminders()` (`reminders/phone-reminders.ts`) : lire l'heure, le fuseau et l'autorisation ; calculer le plan ; le comparer
à la liste du système ; si tout concorde, ne rien faire ; sinon ôter ce qui n'est plus voulu, puis poser le reste. Le rappel de confession
passe par le même guichet (`reminder-post.ts`) : les deux familles se partagent les 60 places, et chacune n'ôte que les siens.

**Pas de `reminders-posted.v1`** (lot D9) : chaque rappel posé porte sa signature (jour, heure, fuseau, instant, mots, destination), que le
téléphone rend avec sa liste. Elle dit seule s'il faut le refaire, même quand le téléphone en a perdu un.

- Identifiants stables : `daily:<id>`, `novena:<id>:<date>`. L'app n'ôte que les siens.
- Un appel à la fois ; une demande pendant le calcul en lance un seul autre après.
- Le contenu d'un rappel : une phrase et sa destination. **Aucun texte de prière.** Ni son choisi, ni pastille, ni relance.
- Une base des préférences vide donne un plan vide, donc plus aucun rappel : un effacement interrompu se répare à
  l'ouverture.

### 6.6 Ouverture par un rappel

La destination passe **avant** la reprise de la messe ou du chapelet : la dernière réponse (`getLastNotificationResponse`,
synchrone, vérifié dans le SDK 58) se lit aux deux entrées du lancement, puis s'efface (`clearLastNotificationResponse` ; les
formes en `…Async` sont dépréciées). Lire cette réponse dans `+native-intent.ts` marche : un rappel touché app fermée a ouvert sa page,
pas la messe quittée (iPhone simulé, Expo Go, 29 décembre 2026 ; tests : `launch.test.tsx`, `prayer-reminders.test.tsx`). Dans une app
installée : **pas testé**.

### 6.7 Ce que l'app dit

- L'autorisation se demande quand la personne allume son premier rappel, jamais au lancement. Sur Android 13 et suivants, le
  canal se crée avant : l'invite ne paraît pas sans lui (vérifié).
- Refus : « Votre téléphone n'autorise pas les rappels de l'app. », et un bouton vers les réglages du téléphone. Une fois.
- Toujours, en bas de l'écran : le téléphone peut retarder un rappel, et en taire si l'app reste longtemps fermée.
  Android 13 et suivants : au bout de huit jours sans usage, une seule alarme par jour, exacte ou non ; avant cela, deux
  par heure, puis une, pour une app peu ouverte (vérifié). Toucher un rappel compte comme un usage, l'écarter non (vérifié).
- File pleine (impossible avec les bornes de 4.5, texte prêt pour l'office) : jusqu'à quel jour les rappels sont posés, et
  qu'il faut rouvrir l'app avant.
- Jamais : « vous avez manqué », un compte, un encouragement à continuer.

### 6.8 Essais du 29 décembre 2026

Sur un iPhone 17e **simulé** (iOS 27.3, Expo Go 58.0.9) seulement. Détail : [devotions.md](../devotions.md), section 12. Pas de vrai téléphone,
pas d'Android, pas d'autre fuseau, pas de mode silencieux, pas de VoiceOver.

## 7. Sauvegarde locale

**Dedans** : réglages (noms du pape et de l'évêque compris), rappels, neuvaines, « Moi », marques et notes de la Bible.
**Dehors** : place dans la messe et dans le chapelet, fuseau du dernier plan. Le carnet de confession (phase 8) n'y entrera pas par défaut : `excluded` le dit déjà.

**Pas chiffrée, et l'app le dit avant l'envoi** : « Ce fichier n'est pas protégé par un mot de passe. Il contient vos
réglages, vos rappels et vos neuvaines. Gardez-le où vous seul pouvez le lire. » (mots à valider). Un chiffrement
demanderait un module et un mot de passe qu'on oublie ; à revoir en phase 8, avec le carnet.

**Écrire dans un dossier** (Android, « Créer une sauvegarde »), JSON en UTF-8, nom `vigilia-sauvegarde-2026-12-25.json` :
1. Choix du dossier. Y renoncer n'écrit rien et ne dit rien.
2. Le fichier est écrit, et l'app le dit. Nom déjà pris : Android ajoute « (1) », rien n'est écrasé (vu sur l'émulateur).
3. Écriture coupée : le fichier est ôté du dossier, et l'app dit l'échec.

**Envoyer** (iOS, « Créer une sauvegarde » ; Android, « Envoyer la sauvegarde à une autre app »)
1. Le même fichier, dans le cache de l'app.
2. Feuille de partage. Elle ne dit pas si la personne a gardé le fichier : l'app n'affirme pas « sauvegardé ».
3. Copie du cache ôtée au lancement suivant, et par « Effacer mes données ». Pas aussitôt : l'app qui reçoit peut encore
   la lire (**supposé**). Si l'écriture échoue ou si la feuille ne s'ouvre pas, la copie part aussitôt : aucune app ne l'a
   reçue (vérifié dans le code d'`expo-sharing`, **pas essayé sur un téléphone**).

**Lire**, tout ou rien :
1. Montrer tous les fichiers, sans filtre de type : une app peut avoir gardé le JSON sous un autre type (**supposé**).
   Refuser au-delà de 20 Mo, avant de lire. Une vraie sauvegarde fait quelques Ko ; la plus grosse possible, 3 000 longues notes
   de la Bible, une douzaine de Mo.
2. `JSON.parse`, puis `format`, puis `version`.

| Cas | Ce que fait l'app |
|---|---|
| Fichier illisible, ou autre `format` | « Ce fichier n'est pas une sauvegarde de Vigilia. » |
| `version` plus grande | « Cette sauvegarde vient d'une version plus récente de l'app. » |
| `version` plus petite | Migration écrite et testée, une par version |
| Champ inconnu | Ignoré |
| Réglage faux | Valeur de départ (`parseSettings`, déjà écrit) |
| Rappel ou neuvaine de forme inconnue | Laissé de côté, et compté dans le résumé |
| Partie absente ou d'un autre type (`settings`, `reminders`, sa liste `reminders.reminders`, `novenas`) | Fichier abîmé, refusé comme illisible : le restaurer viderait ce que le téléphone garde. L'app écrit toujours ces listes, même vides |
| `personal` ou `bibleNotes` absents | Fichier plus ancien : lu ; ceux du téléphone restent, et l'app le dit avant |
| `personal` ou `bibleNotes` d'un autre type, ou sans leurs listes | Fichier abîmé, refusé |
| Nom du pape ou de l'évêque que la saisie n'aurait pas pu garder : plus de 80 caractères, deux lignes, espaces au bord ou doublés, blancs seuls | Laissé de côté sous ses deux formes, et compté. 80 est la longueur que la saisie permet (`MAX_NAME_LENGTH`) ; les espaces sont ceux que `cleanName` ôte. Un nom fait de blancs effacerait « N. » du canon |
| Jour de création absent ou impossible | Fichier lu ; l'app ne dit pas de quand il date |

3. Montrer ce qui sera remplacé, demander, puis écrire ces clés **en une transaction** : `PreferencesStore` gagne
   `setAll(entries)`, dans `securedDatabase.withTransactionSync`. `kv-store` écrit une valeur sans transaction à lui, et
   `expo-sqlite` donne la même connexion à deux ouvertures de même chemin et de mêmes options, sur Android et sur iOS
   (vérifié dans le code installé, **pas testé** sur un téléphone). Si `securedDatabase` vaut `null`, la restauration est
   refusée, sans rien changer. La première lecture de `kv-store` ouvre sa propre transaction (vérifié) : elle doit avoir eu
   lieu avant, ce que fait la lecture des réglages au lancement.
4. `syncReminders()`. Demander l'autorisation si des rappels arrivent sur un téléphone neuf.

**Remplacer, pas fusionner** : pas de doublon, un résultat prévisible.

**« Effacer mes données »** remplace « Effacer mes réglages, mes neuvaines et ma place dans la messe et le chapelet » :
vider les préférences, ôter tous les rappels du système et la copie du cache. Si le système refuse d'ôter un rappel, l'app
le dit, et réessaie à l'ouverture suivante (6.5).

## 8. Permissions et code tiers

Permissions Android après la phase, à relire dans le manifeste final au lot D12 (`npx expo prebuild`, sur une copie).
**Pas testé.**

| Permission | Vient de | Décision |
|---|---|---|
| `INTERNET` | Modèle d'Expo | Garder (inchangé) |
| `POST_NOTIFICATIONS`, `RECEIVE_BOOT_COMPLETED` | `expo-notifications` (vérifié : les deux seules de son manifeste) | Garder : montrer un rappel, le reposer après un redémarrage |
| `VIBRATE` | `expo-haptics` (vérifié : la seule de son manifeste) | Rétablie au lot D5. `expo-sharing` n'en demande aucune (vérifié) |
| `WAKE_LOCK`, `ACCESS_NETWORK_STATE`, `com.google.android.c2dm.permission.RECEIVE` | Firebase (vérifié) | Bloquer |
| Pastilles des fabricants (seize) ; lecture de l'origine d'installation | `ShortcutBadger` (vérifié) ; `expo-application`, que demande `expo-notifications` (lu) | Bloquer |
| `READ_` et `WRITE_EXTERNAL_STORAGE`, `SYSTEM_ALERT_WINDOW` | Modèle d'Expo | Restent bloquées |
| Alarmes exactes | — | Ne pas ajouter |

- iOS : une invite pour les notifications, aucun texte à écrire. `enableRemoteNotifications: false`, à poser
  **explicitement** : sans le greffon dans `app.json`, Expo l'applique avec ses valeurs de départ, donc `true` (vérifié
  dans le code).
- **Firebase.** `expo-notifications` met `firebase-messaging` 25.0.1 dans l'app Android, même pour du local. Sans
  `google-services.json`, il ne démarre pas (lu, **pas mesuré**). Son démarrage automatique se coupe aussi
  par une ligne du manifeste, posée par un petit greffon de configuration. Preuve à faire : capture du réseau du build.
- **Licence, à trancher.** `firebase-messaging` est sous Apache 2.0, mais tire `play-services-cloud-messaging`, sous
  « Android Software Development Kit License » (vérifié sur Maven le 25 décembre 2026) : ce n'est pas une licence libre.
  `verifier-droits` lit npm seulement et ne le voit pas. Point 12.

## 9. Lots

### 9.1 Tableau

| Lot | Contenu | Dépend de | Sans réponse du propriétaire ? | Taille |
|---|---|---|---|---|
| D0 | Extractions communes, sans changement visible | rien ; à fusionner avant le lot L18 de la phase 5 | oui | petit |
| D1 | Catalogue des prières et lecture des textes | rien | oui | moyen |
| D2 | Liste des prières et page d'une prière | D0, D1 | oui (point 16 après coup) | moyen |
| D3 | Chapelet, logique : étapes, tour, mots, place | D1 | oui | moyen |
| D4 | Chapelet, écran | D0, D3 | oui | gros |
| D5 | Vibration, reprise au lancement, réglages du chapelet | D4 | oui | moyen |
| D6 | Angélus et *Regina cæli* | D2 | oui pour le *Regina cæli* ; point 1 pour l'Angélus | petit |
| D7 | Neuvaines | D2 ; D8 pour les types `WallTime` et `DatedReminder` | oui, sauf le texte de la fête (7) | moyen |
| D8 | Rappels, logique : forme, plan, heure locale | rien | oui | moyen |
| D9 | Rappels, téléphone et écran | D5, D6, D7, D8 | oui (points 12 et 15 avant diffusion) | gros |
| D10 | Sauvegarde, restauration, « Effacer mes données » | D7, D9 | oui | moyen |
| D11 | Litanies des saints, psaumes de la pénitence, graduels, cantiques | D2 ; phase 5 (lots L4 et L5) sur `main` | oui ; « N. » au datif : point 11 | moyen |
| D12 | Build, permissions, réseau, essai d'une semaine, bilan | tous | **non** : téléphone et personne (18) | moyen |

Textes fournis plus tard (Angélus, mystères, Lorette…) : un lot `content/` par source, avec sa fiche et sa relecture. Le
code n'y change que des adresses, et la forme du chapelet.

### 9.2 Contrat de chaque lot

Chaque lot met à jour les documents qu'il touche, et finit par `typecheck`, `lint`, `format:check`, `test`, `test:contenu`,
`test:ui` et `verifier-droits` à 0. Les preuves ci-dessous s'y ajoutent.

**D0, extractions.** Sortir `useScreenAwake` de `reading-page.tsx` (`reading/use-screen-awake.ts`, étiquette en argument).
Déplacer `screens/mass/use-reading-column.ts` dans `reading/` (quatre imports de `screens/mass/` suivent). Donner un facteur
de taille à `PrayerMetricsProvider`. Sortir la lecture d'un appel `$` dans `prayer-text/token-resolver.ts`, avec le domaine
**et** le fichier en argument ; `mass-passages.ts` garde son `createTokenResolver(texts)`, qui l'appelle, donc ni la
recherche ni `mass-passages.test.ts` ne changent. *Preuves* : aucun test existant modifié ; captures de la messe identiques.

**D1, textes.** `src/devotions/text-address.ts`, `prayer-catalogue.ts`, `read-prayer.ts`. *Contrat* : 4.1 ; adresses de
[devotions.md](../devotions.md), et elles seules ; un lecteur d'appels à lui (`$` et `&Gloria`, dans le domaine de
l'adresse), pour ne pas attendre D0 ; marque « * » d'une doxologie ôtée. *Preuves*, avec la base : chaque adresse a une
variante ; chaque morceau a l'empreinte notée ; aucun morceau ne traverse une condition ; `rawOf` rend le texte reçu ; aucun
appel ne reste sans texte (cas : `gratiarum-actio`, `asperges`, `vidi-aquam`, qui appellent `&Gloria`) ; aucune hymne ne
montre « * » en tête de ligne, et l'astérisque du *Glória Patri* reste ; un test refuse les lettres « á », « í », « ó », « ú »,
« ý » et « ǽ » dans le catalogue, signe d'un texte latin recopié. Sans base : adresse absente, morceau hors de la section.

**D2, prières.** `src/app/priere/[id].tsx`, `src/screens/prayers/prayer-list.ts`, `prayers-screen.tsx`, `prayer-page.tsx`.
*Contrat* : la page montre le texte, « Aa », « Source » et « Retour » ; une clé inconnue ramène à la liste. Les lignes du
haut (chapelet, Angélus, neuvaine) sont des entrées de `prayer-list.ts` : D4, D6 et D7 n'y ajoutent chacun qu'une ligne.
Reprise d'une page longue : non. *Preuves* : `test-ui/prayers.test.tsx` (liste, page, source, clé inconnue, texte absent) ;
captures dans les trois thèmes, à 100 et 200 %.

**D3, chapelet pur.** `src/devotions/rosary-steps.ts`, `rosary-place.ts`, `src/screens/rosary/rosary-ring.ts`,
`rosary-words.ts`. *Contrat* : 4.2 et 4.3. *Preuves* : 60 étapes, dix *Ave* par dizaine ; avancer puis reculer revient
au même endroit ; bornes ; une forme avec début et fin donne la suite attendue ; place périmée, future, d'une autre
forme, abîmée ; tour : grains sans chevauchement à 320, 360, 390 et 700 dp de large, longueur calculée sans
`getPointAtLength`, absent de React Native.

**D4, écran du chapelet.** `src/screens/rosary/*.tsx`, `src/app/chapelet.tsx`. *Contrat* : la maquette acceptée, hors de Git :
`.cache/phase-3/maquettes/` du dépôt principal (`source-c/chapelet.part.js`, `captures-c/chapelet-*.png`,
`couche-chapelet.png`) ; la copier dans la copie de travail du lot. Dizaine en cours en grains, le reste en traits, lampe sur
le grain, « *Ave* 4 sur 10 », « Touchez la page pour avancer. » aux trois premières touches ; toute la page avance ;
« Précédent », glissement et action d'accessibilité reculent ; tant qu'aucune série n'est proposée (point 4), l'écran s'ouvre
sur les trois séries, sans en retenir une d'une fois à l'autre ; un seul élément pour le lecteur d'écran, une seule annonce
par touche ; texte montré ou masqué ; à la fin, rien ne félicite. Deux touches trop proches n'en font qu'une (seuil à
essayer). *Preuves* : `test-ui/rosary.test.tsx` ; captures ; écran couché ; mouvement réduit. *À dire au propriétaire*, trois
différences avec la maquette : ni *Salve Regína* à la fin (point 5), ni légende latine sous le titre (point 3) ; « Retour »
et « Troisième dizaine » (section 3) à la place de « Aujourd'hui » et de « 3ᵉ dizaine » ; « Terminer » au dernier pas (4.3).

**D5, vibration et reprise.** `src/device/haptics.ts`, `src/navigation/launch-resume.ts`, `launch-address.ts`,
`src/preferences/reading-position.ts` (place périmée effacée), `+native-intent.ts`, `(tabs)/index.tsx`, `setting-groups.ts`,
`app.json`, `expo-haptics`. *Contrat*, durées de la maquette sur Android : *Ave* 30 ms ; *Pater* deux coups de 40 ms, à 90 ms
l'un de l'autre, donc `[0, 40, 90, 40]` (la première valeur est une attente, vérifié) ; *Glória Patri* 220 ms. iOS : trois
effets d'`expo-haptics`, à choisir à l'essai. Rien en reculant ; rien si le réglage est coupé. *Preuves* : bon motif par
étape et par système ; la plus récente des deux places se reprend ; « Non » oublie les deux. *Pas testé avant D12* : la
force, dans une poche. *Limite d'iOS* (vérifié) : aucune vibration en mode économie d'énergie, pendant une dictée ou avec
l'appareil photo ouvert ; le réglage le dit.

**D6, Angélus.** `src/devotions/angelus.ts`, `src/app/angelus.tsx`. *Contrat* : `chooseAngelus(date)` ; hors du temps
pascal, tant que le texte manque : « Le texte de l'Angélus n'est pas encore dans l'app. Prenez votre livre. »
**Remplacé le 28 décembre 2026** ([ADR 0016](0016-le-melange-des-deux-versions.md)) : sans le texte de l'Angélus, la page montre le
*Regina cæli* et le choix se masque ; l'app ne dit plus que le texte manque.
*Preuves* : 27 et 28 mars 2027, 22 et 23 mai 2027 ; mêmes jours que `computeLiturgicalSeason` de 2020 à 2050.

**D7, neuvaines.** `src/devotions/novena.ts`, `stored-novenas.ts`, `src/screens/prayers/novena-*.tsx`,
`src/app/neuvaine/[id].tsx`. *Contrat* : 4.4. *Preuves* : 8 décembre 2026, donc du 29 novembre au 7 décembre ; passage
d'année ; fête transférée ; fête à moins de neuf jours ; changer de jour ; neuvaine finie effacée ; aucun mot de reproche
dans les phrases (liste fermée).

**D8, rappels purs.** `src/reminders/reminders.ts`, `stored-reminders.ts`, `plan-reminders.ts`, `wall-time.ts`. *Contrat* :
4.5, 6.1, 6.2 ; aucun import de `devotions/`. *Preuves* : tri, plafond de 60, 24 au plus, heures silencieuses qui passent
minuit, heure passée aujourd'hui, file pleine et son dernier jour (limite abaissée) ; changement d'heure dans quatre fuseaux ;
lecture tolérante d'un enregistrement abîmé.

**D9, rappels sur le téléphone.** `notification-port.ts`, `reminder-session.ts`, `src/screens/reminders/`,
`src/app/rappels.tsx`, `app.json`, icône (dessinée par `build-images.mjs`, déclarée dans `assets.json`), greffon de
configuration, `expo-notifications`. *Contrat* : 6.3 à 6.7. **D'abord** : relire dans le code du SDK les points marqués
« lu », et prouver 6.6. *Preuves* : port simulé (autorisation accordée, refusée, jamais demandée ; fuseau changé ; liste
du système différente ; deux demandes à la fois) ; ouverture à froid par un rappel avant la reprise de la messe ;
émulateur : liste réelle, redémarrage, `cmd alarm set-time` ; `export-budget.json` tenu ; aucune annonce au lancement.

**D10, sauvegarde.** `src/backup/`, `my-data-group.tsx`, `store.ts`, `stored-settings.ts`, `expo-sharing`. *Contrat* :
section 7. *Preuves* : aller et retour identiques ; chaque ligne du tableau de la section 7 ; panne au milieu de
l'écriture, donc rien de changé ; « Effacer » vide les six clés et appelle l'annulation ; la place et le grain ne sont
jamais dans le fichier.

**D11, prières longues.** `splitHourText` dans `read-prayer.ts` : il coupe un texte entier et donne à chaque psaume
l'antienne qui le précède ; `expandPrayer` et `readPsalm` lui servent. Entrées nouvelles du catalogue. Il faut un
`PrayerContext` neutre, construit ici : jour ordinaire hors du Carême et du temps pascal, `hasRequiemInsteadOfGloria` à
`false`, lecteur de textes. Le lot L8 de la phase 5 doit réunir deux lecteurs de textes : relire cette signature avant de
commencer. *Preuves*, avec la base : aucun `&` ni `$` ne reste ; même texte un Vendredi saint et un jour ordinaire (point 20) ;
`followsPreces` aux litanies ; nombre de versets de chaque psaume.

**D12, bilan.** Build « release » local, manifeste final, capture du réseau, semaine d'essai, tableau des retards,
documents. **Une semaine ne montre pas la limite de huit jours d'Android** (6.7) : un des téléphones reste dix jours sans que
l'app soit ouverte ni un rappel touché ; `adb shell am get-standby-bucket` dit dans quel groupe elle est.

### 9.3 Ordre

```
vague 1 (en parallèle) : D0   D1   D8
vague 2                : D2 (D0, D1)   D3 (D1)
vague 3                : D4 (D0, D3)   D6 (D2)   D7 (D2, D8)
vague 4                : D5 (D4), puis D9 (D5, D6, D7, D8)
vague 5                : D10   D11 (phase 5 sur main)
vague 6                : D12
```

- **D0 part seul et tôt**, dans sa propre PR : l'écran d'une heure (phase 5, L18) veut les mêmes extractions.
- Vague 3 : trois lots en parallèle, chacun dans son dossier. Leur ligne de `prayer-list.ts` et leur part de
  `navigation.test.tsx` s'écrivent à la fusion, dans l'ordre D4, D6, D7.
- PR 1 : D0. PR 2 : D1 à D6, « Prières et chapelet ». PR 3 : D7 à D10, « Neuvaines, rappels, sauvegarde ». PR 4 : D11, D12.
- Relecture : un tour par lot de code (règle du 9 décembre 2026 : ce n'est pas le moteur).
- La semaine d'essai peut commencer dès D9, pendant D10 et D11.

### 9.4 Qui écrit où

Un fichier partagé n'a qu'un lot à la fois, dans cet ordre :

| Fichier | Lots |
|---|---|
| `apps/mobile/package.json`, `package-lock.json`, `app.json` | D5, D9, D10 |
| `src/screens/prayers/prayer-list.ts`, `prayers-screen.tsx` | D2, D4, D6, D7 |
| `src/navigation/launch-resume.ts`, `launch-address.ts`, `src/app/+native-intent.ts`, `src/app/(tabs)/index.tsx` | D5, D9 ; aussi le lot L18 de la phase 5, qui reprend une heure : le second arrivé part du premier fusionné |
| `src/screens/settings/setting-groups.ts` | D5, D9 |
| `src/screens/settings/my-data-group.tsx`, `src/preferences/store.ts`, `stored-settings.ts` | D5 (oublier la place), D10 |
| `test-ui/support/setup.ts`, `phone.ts` | D5, D9, D10 |
| `src/devotions/prayer-catalogue.ts`, `read-prayer.ts` | D1, D11 |
| `test-ui/navigation.test.tsx` | D2, D4 |
| `src/reading/`, `src/prayer-text/` | D0 seul ; ensuite la phase 5 |
| `CLAUDE.md`, `CHANGELOG.md` | la fusion |

Hors des lots : `packages/liturgy-engine`, `content-reader`, `text-markup` et `content-schema`. Un défaut trouvé là se
signale à la phase 5.

### 9.5 État des lots

| Lot | État | Ce qui diffère du contrat, et pourquoi |
|---|---|---|
| D0 | Codé et relu le 25 décembre 2026 | Le facteur de taille (`sizeRatio`) multiplie la taille choisie **avant** le plafond de 12 % de la largeur : une page courte grossit sans couper un mot long. À la place des captures : l'arbre de rendu de cinq adresses de l'app, dans trois fenêtres, est le même au caractère près avant et après (script jetable). Pas essayé à l'écran |
| D1 | Codé, relu et corrigé le 25 décembre 2026 | Quarante-deux prières. `readPrayer` ne reçoit pas de réglages (4.1). Une section aux variantes multiples, sous condition ou qui dépend du jour est dite absente, car une dévotion n'a pas de jour. Seule exception : un morceau d'une section qui dépend du jour se lit (`sancte-michael`), et un test prouve qu'il ne porte aucune condition. Un test compare chaque adresse du catalogue aux tableaux de `devotions.md`. Titres français à valider |
| D2 | Codé, relu et corrigé le 25 décembre 2026 | Vu ensuite sur l'émulateur Android (Expo Go), le même jour ; pas sur un vrai téléphone. La page garde l'écran allumé, selon le réglage de la messe. `prayer-blocks.ts` : le titre que la base redit ne se dessine pas deux fois ; une lettrine ouvre la prière ou manque (une prière qui commence par « Orémus » ou par une antienne n'en a donc pas). Noms français des dix groupes à valider |
| D3 | Codé, relu et corrigé le 25 décembre 2026 | Tour : la maquette laissait moins de place à la croix après le dernier grain qu'avant le premier ; ici, les deux blancs sont égaux (tour de 60,2 pas au lieu de 59,9). Sur une zone basse, les grains rapetissent au lieu de se toucher. La durée de reprise est partagée avec la messe (`isStillResumable`, `preferences/reading-position.ts`, une extraction sans changement). Noms des séries et phrases dites à valider. **Refait le 26 décembre 2026** : quatre formes, quatre séries, page du mystère (1.1 et 4.2) |
| D4 | Codé, relu et corrigé le 25 décembre 2026 | Vu ensuite sur l'émulateur Android (Expo Go), le même jour ; pas sur un vrai téléphone. Texte montré ou masqué : un réglage gardé (`showRosaryText`), réglé dans la feuille « Mystères » seulement. Anneau du grain : 40 % de couleur au lieu de 55 %, sinon 2,1:1 un jour blanc. Barre sur deux rangées dès qu'un de ses mots serait coupé (largeurs mesurées dans la police), et non à un seuil fixe. Marges de la page touchées aussi, par une vue à côté du défilement. La touche n'a pas de durée limite. Troisième action du lecteur d'écran : « Lire la prière ». Couper « Reprendre » efface déjà la place du chapelet (prévu au lot D5). Le journal ne dit plus aucune clé (`stored-json.ts`). Seuil de deux touches trop proches : 350 ms, à essayer ; il vaut pour la page et pour la barre, pas pour les actions du lecteur d'écran |
| D5 | Codé, relu et corrigé le 25 décembre 2026 | Rien n'est essayé en main : force et netteté des coups restent à juger (D12). iOS : *Ave*, choc moyen ; *Pater*, « succès » ; *Glória Patri*, « erreur » ; choix **supposé**, d'après la description d'Apple. Le réglage est à deux endroits, comme dans la maquette : « En main » et la feuille « Mystères ». Sa note vaut pour tout téléphone qui économise sa batterie ; la dictée et l'appareil photo d'iOS n'y sont pas. Un chapelet encore au premier grain ne se rouvre pas au lancement, comme une messe ouverte sans être lue : rien n'a été dit. La place de la messe de demain, ouverte avant minuit, ne s'efface pas. Une prière d'avant ou d'après les dizaines, quand une édition les donnera, vibre comme un *Ave*. Module pur : `navigation/latest-place.ts` |
| D6 | Codé, relu et corrigé le 25 décembre 2026 | Vu ensuite sur l'émulateur Android (Expo Go), le même jour ; pas sur un vrai téléphone. Une seule ligne dans la liste, « Angélus et Regina cæli », vraie toute l'année. Un choix à deux cases montre lequel des deux est à l'écran. Le test des bornes compte depuis Pâques, sans `computeLiturgicalSeason` : il la contrôle aussi. Phrases à valider |
| D7 | Codé, relu et corrigé le 25 décembre 2026 | Le champ `reminder` et `listNovenaReminders` sont ajoutés à la fusion de D8 ; un `reminder` absent ou faux se lit `null`, et la neuvaine reste. Son heure se règle sur sa page depuis le lot D9. `listNovenaReminders` rend les neuf jours, passés compris ; le plan ôte ce qui est passé. Vu ensuite sur l'émulateur Android (Expo Go), le même jour ; pas sur un vrai téléphone. Une neuvaine peut commencer sans prière choisie : la base n'a aucun texte de neuvaine. Fêtes proposées : 1ʳᵉ et 2ᵉ classe, filtrées par leur titre (`isProposedFeast`) ; les autres jours, par le calendrier (`day-detail.tsx`, un lien de plus). Verset et oraison de la fête : point 7, rien de codé. Une neuvaine finie s'efface à l'ouverture de l'app (lot D10) ou au retour sur un écran de prières, jamais à minuit sous les yeux de qui prie. Si le téléphone refuse d'écrire, l'écran le dit et rien ne change. |
| D8 | Codé, relu et corrigé le 25 décembre 2026, sans écran | Le temps pascal n'y tient qu'en une règle : la destination `angelus` ne dit pas quelle prière est du jour, et le plan est le même avant, pendant et après (tests avec Pâques le 22 mars 2285, le 25 mars 2035, le 28 mars 2027 et le 25 avril 2038). Les mots d'un rappel restent au lot D9 |
| D9 | Codé, relu et corrigé le 29 décembre 2026 | Essayé sur un iPhone simulé seulement (6.8). Écran `/rappels`, ouvert depuis Moi, Réglages et la page de l'Angélus ; seul l'Angélus s'y ajoute, l'heure d'une neuvaine est sur sa page. Un rappel de la messe, du chapelet ou d'une prière, venu d'une sauvegarde, sonne et se supprime, sans pouvoir s'ajouter. Heures proposées : 12, 18, 6, puis la première libre ; 20 h pour une neuvaine : des points de départ, sans règle. Pas de `reminders-posted.v1` (6.5), pas d'écran des heures silencieuses (6.1), pas de `resetTimezoneCache` (6.3). Deux rappels de la même prière à la même heure n'en font sonner qu'un. Une neuvaine à son neuvième jour, heure passée, le dit et ne demande rien. Une heure que le téléphone ne garde pas se dit dans la feuille. Réglages relit les neuvaines après une restauration ou un effacement. Le greffon qui empêche Firebase de démarrer seul était déjà là (`plugins/with-firebase-off.js`). Reste, avant toute diffusion : l'icône de notification d'Android, et la capture du réseau |
| D10 | Codé, relu et corrigé le 25 décembre 2026 | Essayé sur l'émulateur Android (Expo Go) : garder dans un dossier, effacer, restaurer, un réglage changé revient. Jamais sur un vrai téléphone ni sous iOS. Réglages, « Mes données » : trois gestes, dans `create-backup.tsx`, `restore-backup.tsx` et `erase-data.tsx` ; phrases dans `my-data-words.ts`, à valider. Depuis le lot D9, les rappels se nomment toujours ; une sauvegarde qui en fait sonner le dit avant, et « Effacer mes données » les ôte du téléphone. Une phrase de plus que le contrat : « Votre téléphone n'a pas pu ouvrir ce fichier » (hors ligne, par exemple), car le fichier est peut-être bon. Un stockage qui ne répond pas arrête la création : un fichier incomplet passerait pour entier. « Effacer » : si la copie du cache résiste, l'app le dit et réessaie à l'ouverture suivante. Ménage à l'ouverture (`clean-up-at-launch.ts`) : copie du cache, neuvaines finies. iOS copie le fichier choisi pour l'app : la copie s'efface après lecture. Android donne le fichier lui-même, que l'app n'efface jamais ; il laisse à l'app le droit de relire ce fichier-là, et de le modifier si le téléphone l'accorde ; elle ne se sert d'aucun des deux (vérifié dans le code d'`expo-file-system`, pas essayé sur un téléphone). Une création qui échoue ne laisse pas de copie dans le cache (corrigé le même jour, après relecture) |

## 10. Hors de la phase

- Son choisi, rappels par jour de la semaine, widget, montre.
- « Prières de la journée selon les horaires choisis » sur Aujourd'hui (spécification, section 6) : **écart**, point 21.
- Chemin de croix, prières des agonisants, table et *Itinerarium* avant relecture.
- Écran éteint : le chapelet ne peut ni sentir une touche ni guider. « Sans regarder » veut dire écran allumé.
- Exclusion des préférences de la sauvegarde iCloud : dette connue, à régler avant tout build iOS. Les neuvaines et les
  rappels l'aggravent ([vie-privee.md](../vie-privee.md)).

## 11. Points du propriétaire

Deux options chacun, et une recommandation. « D'ici là » : ce que l'app fait sans réponse. Les points 1 à 11, 19 et 20
portent les mêmes numéros dans [devotions.md](../devotions.md).

| N° | Point | (a) | (b) | Recommandé | D'ici là |
|---|---|---|---|---|---|
| 1 | Texte de l'Angélus | Un texte entier, pris dans une édition que vous désignez | Les morceaux de la base, dans l'ordre que vous attestez | (a) | Texte dit absent ; *Regina cæli* seul |
| 2 | Bornes du *Regina cæli* | Au jour : de Pâques au samedi après la Pentecôte (CR n. 76, à vérifier, qui règle l'office et pas l'Angélus) | À l'heure : dès le soir du Samedi saint, jusqu'à None de ce samedi | (a) : deux soirs par an, et l'autre prière reste à une touche | (a) |
| 3 | Noms des mystères | Liste d'une édition | Strophes ou antiennes du 7 octobre en légende ; rien pour la crucifixion | (a), les strophes en méditation facultative | **Tranché le 26 décembre 2026** : (a), noms de la maquette acceptée ; les cinq lumineux « suivent le même style » (code) : à relire |
| 4 | Mystères du jour (quinze) | Série proposée d'après l'édition fournie, les autres à une touche | Choix à la main, rien n'est proposé | (a) : la spécification demande les mystères du jour | **À valider.** L'app propose une série depuis la maquette D : l'usage des quinze mystères ([devotions.md](../devotions.md), section 2). Aucun livre n'est cité, et les documents du propriétaire ne disent pas le jour |
| 5 | Début et fin du chapelet | Forme complète d'une édition | Cinq dizaines seules | (a) | **Tranché le 26 décembre 2026** : (a), par les documents du propriétaire ; formes simplifiée et complète au choix. Sans leurs textes, le début est dit en latin et rien ne suit les dizaines |
| 6 | Litanies à ajouter | Lorette d'abord | Les cinq ensemble | (a) | Litanies des saints seules (en attente de D11). Des litanies de la Sainte Vierge, **en français seulement**, sont dans la forme complète du chapelet : le latin de Lorette manque toujours |
| 7 | Textes d'une neuvaine | Verset et oraison de la fête, annoncés comme un choix de l'app | Seulement des neuvaines attestées par un livre | (a), puis (b) au cas par cas | Prières choisies par la personne |
| 8 | Dernier jour d'une neuvaine | La veille de la fête | Le jour de la fête | (a) | (a), premier jour modifiable |
| 9 | Lignes d'indulgence (1884), et rubriques des prières avant et après l'office (1933, Léon X) | Masquées | Montrées comme historiques | (a) : l'app n'affirme rien de leur valeur actuelle | (a) ; « à genoux », dit dans la même rubrique, manque aussi |
| 10 | Textes abîmés (*Itinerarium*, table, *Ánima Christi*) | Hors de l'app avant relecture sur un livre | Montrés, avec un avertissement | (a) | (a) |
| 11 | Nom du pape au datif (litanies des saints) | Troisième forme à saisir dans les réglages | « N. » reste | (a) : l'app ne décline rien | (b) |
| 12 | Firebase dans l'app Android, inactif, dont une part sous licence non libre | L'accepter, bloquer ses permissions, prouver par une capture qu'il se tait, le dire dans la page de confidentialité | Écrire un petit module natif et quitter Expo Go | (a) pour coder et essayer ; à confirmer **avant toute diffusion** | (a), sans diffusion |
| 13 | Fenêtre glissante | Rappels de chaque jour répétés, dates seulement pour les neuvaines, sans recharge en arrière-plan | Tout par dates, comme l'écrit la spécification | (a) : ne s'arrête pas en silence | (a) |
| 14 | Où garder rappels et neuvaines | Avec les réglages ; seconde base en phase 8 | Seconde base SQLite dès maintenant, comme l'écrit la spécification | (a) | (a) |
| 15 | Texte d'un rappel, visible sur un écran verrouillé | Discret au départ, précis au choix ; mots à valider | Nom de la prière | (a) | (a) |
| 16 | Écrans sans maquette (prières, neuvaines, rappels, sauvegarde) | Codés avec les pièces acceptées, puis montrés en captures | Maquette d'abord | (a) | (a) |
| 17 | Reprise au lancement | Chapelet comme la messe : trois heures, la plus récente des deux | Seulement en rouvrant le chapelet | (a) | (a) |
| 18 | Essai d'une semaine | Un Android 13 ou plus, d'une marque à économie de batterie stricte, et un iPhone ; l'Android dix jours sans ouvrir l'app | L'Android seul | (a) | Phase non finie |
| 19 | « Dóminus vobíscum » écrit en toutes lettres (action de grâces, *Asperges me*, *Vidi aquam*), pour un laïc qui prie seul | Le texte tel que la base le donne | Ôté avec sa réponse, « Dómine, exáudi » qui le précède restant ; selon le réglage du récitant | (a), tant qu'aucun livre ne dit l'usage privé | (a) |
| 20 | Une dévotion suit-elle le jour ? *Glória Patri* des psaumes aux trois jours saints, *Glória Patri* de l'*Asperges me* au temps de la Passion, *Asperges me* ou *Vidi aquam* | Non : même texte toute l'année, l'app ne dit pas lequel est du jour | Oui, comme à l'office et à la messe, avec les rubriques citées | (a) pour cette phase : ce sont des prières privées | (a) |
| 21 | « Prières de la journée selon les horaires choisis », sur Aujourd'hui (spécification, section 6) | Après l'office, dans un lot à part, avec une maquette | Dans cette phase, pour le chapelet, l'Angélus et la neuvaine | (a) : l'écran accepté changerait deux fois | (a) |

**Note du 28 décembre 2026, points 1 et 15** ([ADR 0016](0016-le-melange-des-deux-versions.md)). Point 1 : sans texte, l'Angélus n'est
plus dit absent ; sa page montre le *Regina cæli*. Point 15 : le rappel de confession, le seul qui sonne, suit déjà (a). Discret au
départ, il dit « Le moment que vous avez choisi » ; précis, « Le moment de se confesser », et l'église proche si un lieu est choisi. Les
deux points restent ouverts.

**Note du 29 décembre 2026, points 1, 12 et 15** (lot D9). Point 1 : dans l'app publique, aucun rappel de l'Angélus ne se propose tant que son
texte manque (4.5) ; ceux des neuvaines, si. Point 12 : `expo-notifications` est accepté par la demande du lot ; la capture du
réseau reste à faire **avant toute diffusion**, et la licence de `play-services-cloud-messaging` à trancher. Point 15 : les rappels de prière
suivent (a), avec le même mot discret ; précis, ils disent « Angélus ou Regina cæli » ou « Neuvaine ». Mots à valider.

**Point nouveau, 22.** Documents du chapelet : qui a écrit les méditations, d'où viennent les traductions ? (a) Trouver l'auteur et
demander les accords ; (b) remplacer ces textes par une édition libre. Recommandation : (a) d'abord, et (b) pour les passages
de l'Écriture, qu'une Bible libre de la bibliothèque pourrait donner. D'ici là : rien n'est publié.

**Le plus utile** : désigner un livre. Un seul répondrait aux points 1, 4 et 6. Proposition, contenu à vérifier
livre en main : *Enchiridion Indulgentiarum*, 1952 ([devotions.md](../devotions.md), section 9). Aucun téléchargement
sans votre accord.

## 12. Ce qui n'est pas prouvé

- Chapelet entier : droits (1.1, point 22), et l'ordre des documents face à une édition imprimée.
- Retard réel d'un rappel sans alarme exacte ; effet de l'économie de batterie de chaque marque.
- Critères de chaque marque pour limiter une app peu ouverte : Android les laisse libres (vérifié).
- Force et netteté des trois vibrations ; vibration en mode silencieux, ou quand le retour tactile est coupé.
- Une seule annonce par touche avec TalkBack et VoiceOver.
- Manifeste final, silence de Firebase, vibration d'un rappel.
- Réponse d'un rappel lue avant le premier écran : dans une app installée, et sur Android (faite sur l'iPhone simulé, dans Expo Go).
- Rappels sur un vrai téléphone, sur Android, après un voyage, en mode silencieux.
- Sauvegarde, effacement et restauration sur un vrai Android et sous iOS (faits sur l'émulateur Android, dans Expo Go).
- iOS : tout, sauf les mesures du simulateur citées en 6.1.

## 13. Conséquences

- La page de confidentialité ne peut plus dire « `INTERNET` seulement » ni « aucun service externe » sans nommer Firebase.
- « Tout reste sur ce téléphone. » reste vrai, l'envoi de la sauvegarde présenté à part. Sur iOS, la dette d'iCloud demeure.
- Une clé de prière publiée ne change plus : elle est dans les sauvegardes et les rappels.
- L'app gagne trois paquets, tous sous MIT et présents dans Expo Go : `expo-haptics` et `expo-sharing`, installés le
  25 décembre 2026 ; `expo-notifications`, le 28 (ADR 0015, rappel de confession) ; il attend encore le point 12 pour toute diffusion.
