// Lignes de Divinum Officium que citent les règles des petites heures et de Complies (lot L9). Exige la copie de Divinum
// Officium (npm run test:oracle) ; Perl n'est pas lancé.
import { describe } from 'vitest';
import { MINOR_HOUR_RULES } from '../../../packages/liturgy-engine/src/explanation/rule-catalogue-office-minor-hours.ts';
import { testRuleCitations, type Extracts } from './support/rule-citations.ts';

type RuleId = keyof typeof MINOR_HOUR_RULES;

const WEEKDAY: readonly Extracts[] = [['my $i = 2 * $dayofweek;', '$psalms = chompd($psalmi[$i + 1]);']];
const SEASON: readonly Extracts[] = [['if ($winner =~ /tempora/i || $dayname[0] =~ /pasc/i) {', '}']];
const HYMN: readonly Extracts[] = [['} else {    # minor hours', '}']];
const CHAPTER: readonly Extracts[] = [['sub capitulum_minor {', '}']];
const RESPONSORY: readonly Extracts[] = [['sub minor_reponsory {', '}']];
const CANTICLE: readonly Extracts[] = [['sub canticum {', '}']];

const EXTRACTS: Readonly<Record<RuleId, readonly Extracts[]>> = {
  'minorhour.weekday-psalms': WEEKDAY,
  'minorhour.sunday-psalms': [['if ( ', '}']],
  'minorhour.psalm-53-at-prime': [
    ['$psalms =~ s/117/53/;'],
    ['$rule =~ /Psalmi\\s*(?:minores)*\\s*Dominica/i', '/Nat|Pasc6/i) { $feastflag = 0; }'],
    ['#prima psalm set for feasts', '}'],
  ],
  'minorhour.athanasian-creed': [['#quicumque', '}']],
  'minorhour.without-antiphon': [['/Minores sine Antiphona/i', "setbuild2('Sine antiphonae');"]],
  'minorhour.proper-antiphon': [
    ["if ($hora ne 'Completorium') {", 'getproprium("Ant $hora", $lang, 0);'],
    ['if ($w) {', '}'],
  ],
  'minorhour.lauds-antiphon': [['sub getanthoras {', '}']],
  'minorhour.season-antiphon': SEASON,
  'minorhour.paschal-antiphon': SEASON,
  'minorhour.psalter-antiphon': [['$ant = chompd($psalmi[$i]);']],
  'minorhour.ordinary-hymn': HYMN,
  'minorhour.pentecost-hymn': HYMN,
  'minorhour.season-chapter': CHAPTER,
  'minorhour.proper-chapter': CHAPTER,
  'minorhour.season-responsory': RESPONSORY,
  'minorhour.proper-responsory': RESPONSORY,
  'minorhour.proper-responsory-and-versicle': RESPONSORY,
  'compline.sunday-psalms': [
    ['if ( ', '}'],
    ['#psalmi dominica rule for completorium', '}'],
  ],
  'compline.weekday-psalms': WEEKDAY,
  'compline.easter-canticle-antiphons': CANTICLE,
  'compline.easter-canticle-without-antiphon': CANTICLE,
  'compline.marian-antiphon': [['if ($item =~ /Antiphona finalis/) {', '}']],
};

describe('lignes de Divinum Officium citées par les règles des petites heures et de Complies', () => {
  testRuleCitations(MINOR_HOUR_RULES, EXTRACTS);
});
