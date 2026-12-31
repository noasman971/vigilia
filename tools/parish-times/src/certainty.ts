/** Ce qui empêche un horaire de sortir seul. Personne ne relit : un seul doute, et l'app renvoie au site de la paroisse. Pur. */
import { CLOCK_WORDS, readTokens, spreadHours } from './clock-words.ts';
import { fold, listWords } from './fold.ts';
import { describeKnownWords } from './known-words.ts';
import type { Mention } from './types.ts';
import { DAY_OR_PERIOD } from './vocabulary.ts';

const APPOINTMENT_DOUBT = 'sur rendez-vous';
const LONGEST_MINUTES = 600;
/** Entre 7 h et 9 h, une heure anglaise sans « am » ni « pm » peut être du matin ou du soir. */
const AMBIGUOUS = { from: 420, to: 540 } as const;

/** « am », « pm », ou des heures sur vingt-quatre : « 08.15 », « 16.15 ». */
const CLEAR_HALF = /\d\s?[ap]\.?m\b|\b(?:0\d|1[3-9]|2[0-3])[:.][0-5]\d\b/u;

/** Un article daté, une actualité : l'horaire a pu passer. */
const DATED_PAGE =
  /\/(19|20)\d\d(\/|-|$)|\/(blog|news|actualites?|actus?|evenements?|events?|noticias|notizie|avvisi|aktuelles|annonces?|agenda|archives?|aktualnosci|hirek|nieuws|noticies)(\/|$)/u;
const PERIOD_HEADING =
  /\b(noel|christmas|navidad|natal|natale|weihnacht\w*|bozego narodzenia|karacsony\w*|kerst\w*|nadal|paques|easter|pascua|pascoa|pasqua|oster\w*|wielkanoc\w*|husvet\w*|pasen|triduum|triduo|semaine sainte|holy week|semana santa|settimana santa|karwoche|wielki tydzien|nagyhet\w*|careme|lent|cuaresma|quaresma|quaresima|fastenzeit|avent|advent|adviento|avvento|toussaint|pelerinage|retraite|vacances|ete|summer|annul\w*|cancel\w*|archives?|(19|20)\d\d)\b/u;
/** « Église Saint-Paul » au-dessus des heures : le site parle peut-être d'une autre église. */
const PLACE_HEADING =
  /\b(eglises?|chapelles?|cathedrale|basilique|church|chapel|cathedral|iglesia|capilla|ermita|igreja|capela|matriz|chiesa|cappella|kirche|kapelle|kosciol|kaplica|templom|kapolna|kerk|kapel|esglesia|saints?|saintes?|st|ste|san|sant|santo|santa|sao|sankt|sw|szent|sint|notre[- ]dame|our lady|nuestra senora|nossa senhora)\b/u;
const ENGLISH_DAY = /\b(?:(?:mon|tues?|wednes|thurs|fri|satur|sun)days?|sat|mon|tue|wed|thu|fri|sun)\b/u;
const MONTHS = /\b(mois|month|monthly|mes|mese|monat|miesiaca|honap\w*|maand)\b/gu;
/** Ce qui ne change rien, d'un seul tenant : une adoration aux mêmes heures, un ticket à prendre. */
const HARMLESS =
  /\b(?:adoration|adoracao(?: ao santissimo(?: sacramento)?)?|adoracion|adorazione)\s(?:et|and|e|y|&)\s(?:de |des )?(?=confess|confis|confes)|\b(?:com senha )?por ordem de chegada\b|\bpo poludniu\b/gu;
/** « no sábado », en portugais : « le samedi ». Partout ailleurs, « no » dit non. */
const PORTUGUESE_NO = /\bno (?=(?:sabado|domingo|primeir|segund|terceir|quart|ultim))/gu;

const APPOINTMENT =
  /\b(rendez-vous|demande|appointments?|appts?|request|cita|agendamento|appuntamento|richiesta|vereinbarung|absprache|anfrage|anmeldung|afspraak|umowieniu)\b/u;
/** « Appelez un des prêtres. » : une phrase à elle seule. */
const CONTACT =
  /^\W*(?:please |merci de |veuillez |por favor |bitte )?(?:contact|call|phone|email|contactez|contacter|appelez|appeler|llame|llamar|ligar|ligue|contattare|telefonare)\b/u;
const LIMITING =
  /\d|\b(only|seulement|uniquement|solo|solamente|soltanto|somente|apenas|nur|tylko|csak|alleen|not|pas|no|nicht|non|nie|nem|niet)\b/u;
const SENTENCES =
  /\n|(?<=[.;!])(?<![ap]\.\s?m\.)\s+|[,\s]\s*(?=(?:et|ou|or|and|y|o|e|oppure|oder|und|lub|of|en)\s+(?:(?:any ?time|at any time|other times|aussi|also|auch|anche)\s+)?(?:sur|by|on|upon|con|previa|com|su|nach|auf|po|op)\s)/iu;
const LONGEST_NOTE = 140;

/** « Et sur rendez-vous », à part, en plus des heures : cela n'en change aucune. Une phrase sans jour, sans heure et sans « seulement ». */
function isExtraOffer(sentence: string): boolean {
  const text = fold(sentence);
  return (
    (APPOINTMENT.test(text) || CONTACT.test(text)) &&
    !LIMITING.test(text) &&
    !DAY_OR_PERIOD.test(text) &&
    text.length < LONGEST_NOTE
  );
}

const readPath = (url: string): string => {
  const { pathname } = new URL(url);
  try {
    return fold(decodeURIComponent(pathname));
  } catch {
    return fold(pathname);
  }
};

function* listContextDoubts(
  { heading, rules }: Mention,
  text: string,
  url: string,
  isKnown: (word: string) => boolean,
) {
  const title = fold(heading);
  if (DATED_PAGE.test(readPath(url))) yield 'page d’actualité ou datée';
  if (PERIOD_HEADING.test(title)) yield 'titre qui parle d’une période';
  if (PLACE_HEADING.test(title) && !listWords(heading).every(isKnown)) yield 'titre qui nomme une église';
  // « Premier vendredi du mois » a son rang ; « le samedi du mois » n'en a pas.
  const ranks = readTokens(text).filter(({ kind }) => kind === 'rank').length;
  if ([...text.matchAll(MONTHS)].length > ranks) yield 'fréquence peu claire';
  const isAmbiguous = rules.some(([, start]) => start >= AMBIGUOUS.from && start < AMBIGUOUS.to);
  if (isAmbiguous && ENGLISH_DAY.test(text) && !CLEAR_HALF.test(text)) yield 'matin ou soir ?';
  if (rules.some(([, start, end]) => end - start > LONGEST_MINUTES)) yield 'durée inhabituelle';
}

/**
 * Pourquoi un passage ne peut pas sortir seul ; vide : il sort.
 * @param names Mots du nom de l'église et de sa ville : on a le droit de les lire à côté des heures. Vide : on ne sait pas laquelle c'est.
 */
export function listDoubts(mention: Mention, url: string, names: readonly string[] = []): string[] {
  const isKnown = describeKnownWords(names);
  const sentences = mention.text.split(SENTENCES);
  const kept = sentences.filter((sentence) => !isExtraOffer(sentence));
  const text = spreadHours(fold(kept.join('\n')))
    .replace(PORTUGUESE_NO, ' ')
    .replace(HARMLESS, ' ');
  const unknown = listWords(text.replace(CLOCK_WORDS, ' ')).filter((word) => !isKnown(word));
  return [
    ...new Set([
      ...mention.doubts.filter((words) => words !== APPOINTMENT_DOUBT || kept.length === sentences.length),
      ...(mention.rules.length === 0 ? ['aucun horaire lisible'] : []),
      ...(unknown.length === 0 ? [] : [`mots non compris : ${[...new Set(unknown)].slice(0, 6).join(', ')}`]),
      ...listContextDoubts(mention, text, url, isKnown),
    ]),
  ];
}
