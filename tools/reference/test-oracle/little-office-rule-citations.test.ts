// Lignes de Divinum Officium que citent les règles du Petit Office (lot L16). Exige la copie de Divinum Officium (npm run
// test:oracle) ; Perl n'est pas lancé. Le contrôle lit la première source d'une règle : la seconde de
// `littleoffice.without-paschal-alleluia` (`sm`) reste à relire à la main.
import { describe } from 'vitest';
import { SPECIAL_DAY_RULES } from '../../../packages/liturgy-engine/src/explanation/rule-catalogue-office-special-days.ts';
import { testRuleCitations, type Extracts } from './support/rule-citations.ts';

type LittleOfficeRuleId = Extract<keyof typeof SPECIAL_DAY_RULES, `littleoffice.${string}`>;

const ADVENT: Extracts = ['} elsif ($dayname[0] =~ /adv/i || ($winner =~ /03-25/i', "$vtv = 'C12A';"];

const EXTRACTS: Readonly<Record<LittleOfficeRuleId, readonly Extracts[]>> = {
  'littleoffice.christmas-formulary': [['if ( ($month == 12 && ($day == 24', "$vtv = 'C12N';"]],
  'littleoffice.advent-formulary': [ADVENT],
  'littleoffice.annunciation-formulary': [ADVENT],
  'littleoffice.lent-formulary': [['} elsif ($dayname[0] =~ /(Quadp|Quad)/i', "$vtv = 'C12Q';"]],
  'littleoffice.ordinary-formulary': [['if ($vtv =~ /C12/i)', '}']],
  'littleoffice.apart-from-the-day': [
    ['$commemoratio = $commemoratio1 = $cwinner = $scriptura;', '@commemoentries = @ccommemoentries = ();'],
    ['$winner = subdirname(', '%commune = %{setupstring($lang1, $commune)};'],
  ],
  'littleoffice.without-paschal-alleluia': [['sub alleluia_required {', '}']],
  'littleoffice.te-deum-of-the-day': [['$rule =~ s/no Te Deum/Feria Te Deum/ if $commune =~ /C11/;']],
  'littleoffice.votive-nocturn': [['if ($rule =~ /votive nocturn/i) {', '}']],
  'littleoffice.versicle-of-paschal-octaves': [['if ($dayname[0] =~ /Pasc[07]/i) {', '}']],
  'littleoffice.blessings': [['} elsif ($winner =~ /(C1[02])/) {', "setbuild2('Special benedictio');"]],
  'littleoffice.vespers-chapter': [["$name = 'Capitulum Vespera' if $winner =~ /C12/"]],
  'littleoffice.without-preces': [['return 0', 'if ( $winner =~ /C12/i']],
  'littleoffice.christmas-vespers-prayer': [
    ["my $ind = $hora eq 'Vespera' ? $vespera : 2;"],
    ['} elsif (!$w || exists($winner{"Oratio $ind"}))', '}'],
  ],
};

describe('lignes de Divinum Officium citées par les règles du Petit Office', () => {
  testRuleCitations(SPECIAL_DAY_RULES, EXTRACTS);
});
