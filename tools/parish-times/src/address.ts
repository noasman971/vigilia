/** Une adresse de l'annuaire → le site à visiter, et la page de cette église s'il y en a une. Pur. */

/** Réseaux, vidéos, cartes, raccourcis, annuaires de tous : pas le site d'une paroisse. */
const ELSEWHERE =
  /(^|\.)(facebook\.com|fb\.com|fb\.me|instagram\.com|twitter\.com|x\.com|youtube\.com|youtu\.be|tiktok\.com|whatsapp\.com|wa\.me|t\.me|linkedin\.com|google\.[a-z.]+|goo\.gl|share\.google|linktr\.ee|lnk\.bio|taplink\.ws|bit\.ly|wikipedia\.org|wikidata\.org|wikimedia\.org|openstreetmap\.org|tripadvisor\.\w+|miserend\.hu|carpedeum\.fr|messes\.info|egliseinfo\.catholique\.fr|masstimes\.org|horariosmisas\.com|horariodemissa\.com\.br|weekdaymasses\.org\.uk|vatican\.va)$/u;
const GOOGLE_SITES = 'sites.google.com';
/** Règle du projet : aucun lieu de la FSSPX (docs/eglises.md). L'app trie encore après. */
const EXCLUDED =
  /fsspx|\bsspx\b|laportelatine|la-porte-latine|fraternit[eé][- ]?(sacerdotale[- ]?)?saint[- ]?pie[- ]?x\b|society of (saint|st\.?) pius x|piusbruderschaft/iu;
/** Un site de diocèse parle de bien des églises. */
const DIOCESE =
  /dioc|diez|dekan|decan|bistum|bisb|obisp|arzob|arquid|arqui?s?p?\.|archid|archi?sevilla|archi(burgos|valladolid|toledo|madrid)|eveche|bishop|curia|vicaria|kuria|puspok|ersek|egyhazmegye|biskup|kerknet|chiesadi|chiesacattolica|iglesiade|catholique\.(fr|be|ch|org)$|catholic\.(org\.|net\.)?(au|nz|za)$|catholic\.(org|net)$|parrocchie\.it$|bisdom/u;
/** Une page de liste, sur un site qui en a sans doute d'autres : elle seule est à l'église. */
const LISTING =
  /paroiss|parish|parroqu|paroqu|parrocc|pfarr|parafi|plebani|parochi|church|eglise|iglesia|igreja|chies|kirche|chapel|capela|capilla|director|annua|listing|decan|doyenne|comuni|zona/iu;
const HOME =
  /^\/(index|home|accueil|inicio|inici|start|startseite|main|default|welcome|bienvenue)?(\.(html?|php|aspx?))?$|^\/(fr|en|es|pt|pt-br|it|de|hu|pl|nl|ca|fr-ca|en-us)\/?$/iu;

export const dropWww = (host: string): string => host.toLowerCase().replace(/^www\./u, '');
export const isSameSite = (one: string, other: string): boolean => dropWww(one) === dropWww(other);
export const isExcluded = (...words: readonly (string | null | undefined)[]): boolean =>
  words.some((text) => EXCLUDED.test(text ?? ''));

export type SiteAddress = {
  readonly host: string;
  readonly start: string;
  /** Vide : tout le site est à elle. */
  readonly page: string;
  readonly isDiocese: boolean;
};

function parse(address: string): URL | null {
  const text = address.trim();
  try {
    return new URL(/^[a-z][a-z0-9+.-]*:\/\//iu.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
}

/** @returns `null` : ce n'est pas l'adresse d'un site de paroisse. */
export function readAddress(address: string): SiteAddress | null {
  const url = parse(address);
  if (url === null || !/^https?:$/u.test(url.protocol) || url.username !== '') return null;
  url.hash = '';
  const name = dropWww(url.hostname);
  const isGoogleSite = name === GOOGLE_SITES;
  const isName = /\.\w{2,}$|^\d+(\.\d+){3}$/u.test(name);
  if (!isName || (ELSEWHERE.test(name) && !isGoogleSite) || isExcluded(url.href)) return null;
  const isHome = url.search === '' && HOME.test(url.pathname);
  const isDiocese = isGoogleSite || DIOCESE.test(name);
  const isWhole = isHome || (!isDiocese && !LISTING.test(url.pathname + url.search));
  return {
    host: url.host.toLowerCase(),
    start: isHome ? url.href : `${url.origin}/`,
    page: isWhole ? '' : url.href,
    isDiocese,
  };
}
