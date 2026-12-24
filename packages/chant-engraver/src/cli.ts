import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { engraveScore } from './engrave-score.ts';
import { readFontMetrics } from './font-metrics.ts';
import type { LayoutOptions } from './score-layout.ts';

const USAGE =
  'Usage : npm start -w @vigilia/chant-engraver -- <partition.gabc>… --font <police.ttf> ' +
  '--font-family <nom> --lyric-size <taille> --width <largeur>… --output <dossier>';

/** Convertit une partition ; une erreur dit de quel fichier elle vient. */
function convertScore(path: string, source: string, options: LayoutOptions): string {
  try {
    return engraveScore(source, options).svg;
  } catch (error) {
    throw new Error(`${path} : ${error instanceof Error ? error.message : error}`, { cause: error });
  }
}

/** Commande mal écrite. */
class UsageError extends Error {}

function readPositiveNumber(name: string, value: string): number {
  const number = Number(value);
  if (!(number > 0) || !Number.isFinite(number)) throw new UsageError(`${name} : nombre positif attendu.`);
  return number;
}

function readArguments(args: string[]) {
  const text = { type: 'string' } as const;
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      font: text,
      'font-family': text,
      'lyric-size': text,
      width: { type: 'string', multiple: true },
      output: text,
    },
  });
  const { font, output, width: widths, 'font-family': fontFamily, 'lyric-size': lyricSize } = values;
  if (positionals.length === 0 || !font || !output || !widths || !fontFamily || !lyricSize) {
    throw new UsageError('Il manque un argument.');
  }
  return {
    scores: positionals,
    font,
    output,
    fontFamily,
    lyricSize: readPositiveNumber('--lyric-size', lyricSize),
    widths: widths.map((width) => readPositiveNumber('--width', width)),
  };
}

/** Écrit un SVG par partition et par largeur. Toutes les partitions sont converties avant la première écriture. */
function convertScores(args: string[]): void {
  const { scores, font, output, fontFamily, lyricSize, widths } = readArguments(args);
  // npm lance la commande dans le dossier du paquet : les chemins partent du dossier de l'appelant.
  const fromCaller = (path: string): string => resolve(process.env.INIT_CWD ?? process.cwd(), path);
  const fontMetrics = readFontMetrics(readFileSync(fromCaller(font)));
  const files = new Map<string, string>();
  for (const score of scores) {
    const source = readFileSync(fromCaller(score), 'utf8');
    for (const width of widths) {
      const file = `${basename(score, '.gabc')}-${width}.svg`;
      if (files.has(file)) throw new UsageError(`Deux partitions donneraient le même fichier : ${file}.`);
      files.set(file, convertScore(score, source, { width, fontMetrics, fontFamily, lyricSize }));
    }
  }
  mkdirSync(fromCaller(output), { recursive: true });
  for (const [file, svg] of files) writeFileSync(join(fromCaller(output), file), svg);
  console.log(`${files.size} SVG écrit(s) dans ${fromCaller(output)}`);
}

try {
  convertScores(process.argv.slice(2));
} catch (error) {
  const isUsageError = error instanceof UsageError || (error instanceof TypeError && 'code' in error);
  console.error(error instanceof Error ? error.message : error);
  if (isUsageError) console.error(USAGE);
  process.exitCode = isUsageError ? 2 : 1;
}
