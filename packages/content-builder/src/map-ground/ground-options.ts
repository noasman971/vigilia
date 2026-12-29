/** Options de « contenu:fond-de-carte ». */
import { PRIVATE_SCOPE_OPTION } from '../command-line.ts';
import type { DivinumOfficiumScope } from '../divinum-officium.ts';

const USAGE = `Usage : npm run contenu:fond-de-carte -- [options]
  (aucune)          compte les tuiles à prendre autour des églises de la bibliothèque publique, sans rien télécharger
  --telecharger     les télécharge, les dessine et les écrit
  --prive           d'après les églises de la bibliothèque d'essai
  --pays=fr,it      le monde de loin, et ces pays seulement
  --essai=4         quatre tuiles de chaque niveau au plus
  --dossier=…       écrit ailleurs que dans content/private/bibliotheque/fond-de-carte`;

export type GroundOptions = {
  readonly scope: DivinumOfficiumScope;
  readonly isDownloading: boolean;
  /** Pays voulus, en minuscules ; sans eux, tous. */
  readonly countries?: readonly string[];
  readonly sample?: number;
  readonly directory?: string;
};

const readValue = (arg: string, name: string): string | undefined =>
  arg.startsWith(`--${name}=`) ? arg.slice(name.length + 3) : undefined;

export function readGroundOptions(args: readonly string[]): GroundOptions {
  const refuse = (arg: string): never => {
    throw new Error(`Argument refusé : ${arg}\n${USAGE}`);
  };
  const scope = args.includes(PRIVATE_SCOPE_OPTION) ? 'private' : 'public';
  let options: GroundOptions = { scope, isDownloading: false };
  for (const arg of args) {
    const [countries, sample, directory] = ['pays', 'essai', 'dossier'].map((name) => readValue(arg, name));
    if (arg === PRIVATE_SCOPE_OPTION) continue;
    if (arg === '--telecharger') options = { ...options, isDownloading: true };
    else if (countries !== undefined) {
      const list = countries.toLowerCase().split(',');
      if (!list.every((country) => /^[a-z]{2}$/u.test(country))) refuse(arg);
      options = { ...options, countries: list };
    } else if (sample !== undefined) {
      if (!/^[1-9]\d*$/u.test(sample)) refuse(arg);
      options = { ...options, sample: Number(sample) };
    } else if (directory !== undefined && directory !== '') options = { ...options, directory };
    else refuse(arg);
  }
  return options;
}
