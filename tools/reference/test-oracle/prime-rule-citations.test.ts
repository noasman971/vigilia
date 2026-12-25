// Lignes de Divinum Officium que citent les règles de Prime (lot L14). Exige la copie de Divinum Officium (npm run
// test:oracle) ; Perl n'est pas lancé.
import { describe } from 'vitest';
import { PRIME_RULES } from '../../../packages/liturgy-engine/src/explanation/rule-catalogue-office-prime.ts';
import { testRuleCitations, type Extracts } from './support/rule-citations.ts';

const MYSTERY: readonly Extracts[] = [
  ['if ( $rule =~ /Doxology=(Nat|Epi|Pasch|Asc|Corp|Heart)/i', 'return $t{"Responsory $key"};'],
];
/** Où l'annonce prend la place du séparateur. */
const SEPARATOR: Extracts = ['$output =~ s/\\_/"r. $mobile"/e if $mobile =~ /\\S/;'];

const EXTRACTS: Readonly<Record<keyof typeof PRIME_RULES, readonly Extracts[]>> = {
  'prime.fixed-chapter': [
    ["my %brevis = %{setupstring($lang, 'Psalterium/Special/Prima Special.txt')};", "setbuild1('Capitulum'"],
  ],
  'prime.ordinary-verse': [
    ['my @resp;', '}'],
    ['if ($version =~ /196/', 'return $t{"Responsory $key"};'],
  ],
  'prime.season-verse': [["my $key = gettempora('Prima responsory');", 'return $t{"Responsory $key"};']],
  'prime.proper-verse': [["if (exists($wpr{'Versum Prima'}))", '}']],
  'prime.mystery-verse': MYSTERY,
  'prime.commemorated-verse': MYSTERY,
  'prime.season-lesson': [['sub lectio_brevis_prima {', '}']],
  'prime.martyrology-of-the-next-day': [
    ["split('-', nextday($month, $day, $year));", 'martyrologium_elogia($lang, "$m-$d");'],
  ],
  'prime.martyrology-moon': [
    ["# the moon and the date are the calendar's", '$a[0] .= " $luna";'],
    ['sub _luna_table {', '}'],
    ['sub _epact_letter {', '}'],
    ['sub _luna_day {', '}'],
    ['sub _luna {', 'Anno Dómini $year'],
  ],
  'prime.martyrology-leap-day': [
    ['# an index that this version has emptied', 'return () unless defined $s->{Martyrologium};'],
    ['return @lines unless @entries;'],
  ],
  'prime.martyrology-movable-announcement': [['my $mobile = do {', '};'], SEPARATOR],
  'prime.martyrology-easter': [['my $mobile = do {', '};'], SEPARATOR],
  'prime.martyrology-of-the-dead': [["$a = 'Defuncti' if $winner{Rank} =~ /ex C9/i;", '$a{$a};'], SEPARATOR],
};

describe('lignes de Divinum Officium citées par les règles de Prime', () => {
  testRuleCitations(PRIME_RULES, EXTRACTS);
});
