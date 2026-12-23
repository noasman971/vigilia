// Chargeur de `node --import` pour la mesure (`stripped-sources.ts`) : sert à la place de chaque fichier
// `.ts` sa source sans types, lue dans le fichier JSON que nomme VIGILIA_STRIPPED_SOURCES.
//
// En JavaScript, à la différence du reste du code : sous `--jitless`, Node ne peut pas retirer les types
// du chargeur lui-même. Le même fichier sert deux fois : dans le processus, il s'enregistre ; dans le
// fil des chargeurs (`module.register`), il sert les sources.
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import { env } from 'node:process';
import { isMainThread } from 'node:worker_threads';

/** @type {Record<string, string>} */
let sources = {};

/**
 * Lit les sources, dans le fil des chargeurs.
 * @param {{ path: string }} data Fichier des sources.
 */
export function initialize(data) {
  sources = JSON.parse(readFileSync(data.path, 'utf8'));
}

/**
 * Sert une source sans types ; tout autre module suit le chargement ordinaire.
 * @param {string} url
 * @param {object} context
 * @param {(url: string, context: object) => unknown} nextLoad
 */
export function load(url, context, nextLoad) {
  const source = sources[url];
  if (source === undefined) return nextLoad(url, context);
  return { format: 'module', source, shortCircuit: true };
}

if (isMainThread) register(import.meta.url, { data: { path: env.VIGILIA_STRIPPED_SOURCES } });
