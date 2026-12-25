// Fournisseurs qui rendent les lignes de l'oracle (lot L8), pour juger l'assemblage avant que chaque partie soit écrite.
// Cela ne prouve rien de ces lignes, mais tout le reste : ordre, étiquettes, lignes fixes, omissions, développement des
// appels, « Allelúja ».
import {
  createOmittedPart,
  createPart,
  HOUR_PROVIDERS,
  HOUR_SECTION_TITLES,
  listSectionPartKeys,
  type HourProviders,
  type HourSectionProvider,
  type ProvidedSectionTitle,
} from '@vigilia/liturgy-engine';
import { describeHourId } from '../../src/liturgy/hours-keys.ts';
import type { OracleHour } from '../../src/liturgy/hours-line.ts';

/** Lignes que l'assembleur ajoute lui-même après la partie d'un fournisseur. */
const FIXED_ENDING = /\s*^\$(?:rubrica Matutinum|Pretiosa)\s*$/mu;

/**
 * Fournisseurs qui rendent les lignes de l'oracle, titre par titre.
 * @param oracle Heure de l'oracle.
 */
export function createOracleProviders(oracle: OracleHour): HourProviders {
  const provide: HourSectionProvider = (_context, { title }) => {
    const [key] = listSectionPartKeys(title);
    const section = oracle.sections.find(({ label }) => label === title || label.startsWith(`${title} B`));
    // Heure « Special » : seul le martyrologe de Prime, le 2 novembre, vient d'un fournisseur.
    const script = section?.script ?? (title === 'Martyrologium' ? oracle.content.martyrology : null);
    if (script === null) return { parts: [createOmittedPart(key, 'class')] };
    const text = script.replace(FIXED_ENDING, '');
    const progress = title === 'Preces Feriales' ? { hasPreces: true } : {};
    return { parts: [createPart(key, [{ kind: 'script', text, sources: [] }])], progress };
  };
  const titles: readonly ProvidedSectionTitle[] = [...HOUR_SECTION_TITLES, 'Litaniæ'];
  return { [describeHourId(oracle.hour)]: Object.fromEntries(titles.map((title) => [title, provide])) };
}

/**
 * Fournisseurs du moteur, avec les preces de l'oracle tant que leur lot (L10) n'est pas là : l'oraison qui les suit ne redit
 * pas « Dómine, exáudi ». Sans objet une fois `Preces Feriales` dans la table du moteur, qui passe alors la première.
 * @param oracle Heure de l'oracle.
 */
export function createEngineProvidersWithPreces(oracle: OracleHour): HourProviders {
  const hour = describeHourId(oracle.hour);
  const preces = createOracleProviders(oracle)[hour]?.['Preces Feriales'];
  return { ...HOUR_PROVIDERS, [hour]: { 'Preces Feriales': preces, ...HOUR_PROVIDERS[hour] } };
}
