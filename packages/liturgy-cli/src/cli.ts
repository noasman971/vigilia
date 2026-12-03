#!/usr/bin/env -S node --experimental-strip-types --disable-warning=ExperimentalWarning
// Point d'entrée de « liturgy-cli » : npx liturgy-cli <commande>, ou npm start -w @vigilia/liturgy-cli -- <commande>.
import { runCommandLine } from './command-line.ts';

const result = runCommandLine(process.argv.slice(2));
if (result.stdout) process.stdout.write(result.stdout);
if (result.stderr) process.stderr.write(result.stderr);
process.exitCode = result.exitCode;
