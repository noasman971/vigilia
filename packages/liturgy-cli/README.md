# @vigilia/liturgy-cli

Teste le moteur liturgique sans interface : jour, messe, puis office.

## État en phase 1

Squelette : la commande affiche son aide. Les commandes `day` et `mass` répondent qu'elles
arrivent en phase 2 (code de sortie 1).

## Commandes prévues

| Commande | Phase | Rôle |
|---|---|---|
| `liturgy-cli day 2026-10-07 [--explain]` | 2 | Temps, fête, classe, couleur, commémoraisons ; `--explain` dit pourquoi une fête l'emporte |
| `liturgy-cli mass 2026-10-07` | 2 | Propre complet de la messe du jour, en latin |
| `liturgy-cli help` | 0 | Aide |

Codes de sortie : 0 succès, 1 commande pas encore disponible, 2 erreur d'usage.

## Lancer

```
npm start -w @vigilia/liturgy-cli -- --help
npm start -w @vigilia/liturgy-cli -- day 2026-10-07
npx liturgy-cli --help
```

`npx liturgy-cli` marche après `npm install`, qui crée le lien vers `src/cli.ts`. Ce fichier commence
par `#!/usr/bin/env -S node --experimental-strip-types …` : Node 22.14 exécute le TypeScript en
retirant les types. Sous Windows, npm lit cette ligne pour créer `liturgy-cli.cmd`.

## API

| Export | Rôle |
|---|---|
| `runCommandLine(args)` | Interprète les arguments, sans rien écrire. Rend `{ exitCode, stdout, stderr }`. |
| `renderHelp()` | Texte de l'aide. |
| `CLI_NAME`, `EXIT_CODES` | Nom de la commande, codes de sortie. |

```ts
import { runCommandLine } from '@vigilia/liturgy-cli';

runCommandLine(['mass', '2026-10-07']).exitCode; // 1 jusqu'à la phase 2
```

## Commandes de développement

```
npm run typecheck -w @vigilia/liturgy-cli
npm run test -w @vigilia/liturgy-cli
```
