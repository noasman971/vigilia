/**
 * Choix de la voix, parmi celles que le téléphone annonce. Pur. Rien ne doit sortir du téléphone : une voix en ligne n'est
 * jamais prise. iOS n'annonce que des voix installées. Android les annonce toutes, sans dire à `expo-speech` lesquelles
 * demandent le réseau : on ne le lit que dans leur nom (« fr-fr-x-frd-network », « fr-fr-x-frd-local »).
 */
export type SpokenLanguage = 'fr' | 'la';

export type PhoneVoice = {
  readonly id: string;
  readonly name: string;
  /** « fr-FR ». */
  readonly language: string;
  readonly isEnhanced: boolean;
};

const CODES: Readonly<Record<SpokenLanguage, readonly string[]>> = {
  fr: ['fr', 'fra', 'fre'],
  la: ['la', 'lat'],
};
const ONLINE = /network|online|cloud/iu;
const INSTALLED = /(?:^|[-_.])local(?:$|[-_.])/iu;
/** Voix d'iPhone pour rire ou très mécaniques : les dernières choisies. */
const POOR = /eloquence|speech\.synthesis\.voice/iu;

const readCodes = (language: string): readonly string[] => language.toLowerCase().split(/[-_]/u);

/** Vrai si le nom de la voix dit qu'elle demande le réseau. */
export const isOnlineVoice = ({ id, name }: PhoneVoice): boolean => ONLINE.test(id) || ONLINE.test(name);

function rankVoice({ id, language, isEnhanced }: PhoneVoice): number {
  const [, region] = readCodes(language);
  // Le nom d'abord : lui seul dit qu'une voix d'Android est dans le téléphone.
  return (
    (INSTALLED.test(id) ? 16 : 0) +
    (POOR.test(id) ? 0 : 8) +
    (region === 'fr' || region === 'fra' ? 4 : 0) +
    (/premium/iu.test(id) ? 2 : isEnhanced ? 1 : 0)
  );
}

/** Meilleure voix de cette langue ; `null` : le téléphone n'en a pas. À rang égal, la première annoncée. */
export function chooseVoice(voices: readonly PhoneVoice[], language: SpokenLanguage): PhoneVoice | null {
  const known = voices.filter((voice) => {
    const [code = ''] = readCodes(voice.language);
    return CODES[language].includes(code) && !isOnlineVoice(voice);
  });
  return known.reduce<PhoneVoice | null>(
    (best, voice) => (best === null || rankVoice(voice) > rankVoice(best) ? voice : best),
    null,
  );
}
