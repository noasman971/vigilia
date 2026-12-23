#!/usr/bin/env -S node --experimental-strip-types --disable-warning=ExperimentalWarning
// Point d'entrée de « liturgy-cli » : npx liturgy-cli <commande>, ou npm start -w @vigilia/liturgy-cli -- <commande>.
// Un chemin relatif de --db se lit depuis le dossier de l'appelant : npm pose INIT_CWD (« npm start -w »
// lance la commande dans le dossier du paquet), sinon le dossier courant.
import { runCommandLine } from './command-line.ts';
import { createNodeEnvironment } from './open-engine.ts';

const workingDirectory = process.env.INIT_CWD ?? process.cwd();
const result = runCommandLine(process.argv.slice(2), createNodeEnvironment(workingDirectory));
if (result.stdout) process.stdout.write(result.stdout);
if (result.stderr) process.stderr.write(result.stderr);
process.exitCode = result.exitCode;
