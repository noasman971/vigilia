#!/usr/bin/perl
# Vigilia : les tables de transfert de Divinum Officium pour 1960, une par couple (date de Pâques, année
# bissextile ou non), pour la comparaison (tools/reference).
#
# Ce script est le code de Vigilia, sous licence MPL-2.0 (fichier LICENSE à la racine du dépôt).
# Il charge et appelle le code de Divinum Officium (web/cgi-bin/DivinumOfficium/Directorium.pm et
# Date.pm), sous licence MIT, Copyright (c) 2026 Divinum Officium. Ce code est lu dans la copie
# .cache/divinum-officium, au commit épinglé ; il n'est pas recopié ici. Avis complet de la licence MIT :
# THIRD_PARTY_LICENSES.md. Conception : docs/decisions/0008-moteur-du-calendrier-et-de-la-messe.md,
# sections 5.2 et 8.1.
#
# Usage, avec pour dossier courant la racine de la copie de Divinum Officium :
#   perl transfer-tables.pl
#
# La table d'une année ne dépend que de sa date de Pâques et de son caractère bissextile (load_transfers,
# Directorium.pm, l. 129-180) : 35 dates × 2 = 70 tables. Pour chaque couple, le script prend la première
# année de 1583 à 9999 qui le donne et demande sa table à load_transfers (version « Rubrics 1960 - 1960 »,
# type « Transfer », calendrier général). Le filtre de version (lignes sans « ;; » comprises) et le double
# filtre des années bissextiles sont donc ceux de Divinum Officium. Seule retouche : les lignes d'en-tête
# « #= … » donnent une clé « # » parasite, jamais lue ; elle est écartée et comptée.
#
# Sortie standard : un objet JSON (UTF-8, JSON::PP, clés triées), champ « schema » = 1.
# Erreur standard : lignes « diagnostic TAB nom TAB valeur ». Le script n'écrit rien sur le disque.
use strict;
use warnings;
use utf8;

our ($COPY_ROOT, $WARNING_COUNT);

BEGIN {
  binmode STDERR, ':raw:encoding(UTF-8)';
  die "transfer-tables.pl : aucun argument attendu.\n" if @ARGV;
  require Cwd;
  $COPY_ROOT = Cwd::getcwd();
  die "transfer-tables.pl : lancer depuis la racine de la copie de Divinum Officium.\n"
    unless -f "$COPY_ROOT/web/cgi-bin/DivinumOfficium/Directorium.pm";
  # Directorium.pm lit ses tables dans DIRECTORIUM_DATA_PATH dès son chargement (l. 24).
  $ENV{DIRECTORIUM_DATA_PATH} = 'web/www/Tabulae';
  unshift @INC, "$COPY_ROOT/web/cgi-bin";
  $WARNING_COUNT = 0;
  $SIG{__WARN__} = sub { $WARNING_COUNT++ };
}

use JSON::PP ();
require DivinumOfficium::Directorium;
require DivinumOfficium::Date;

binmode STDOUT, ':raw:encoding(UTF-8)';

my $VERSION = 'Rubrics 1960 - 1960';
my ($FIRST_YEAR, $LAST_YEAR) = (1583, 9999);

# Première année de chaque couple (date de Pâques « MJJ », bissextile).
sub list_sample_years {
  my %sample_years;
  for my $year ($FIRST_YEAR .. $LAST_YEAR) {
    my @easter = DivinumOfficium::Date::geteaster($year);
    my $easter = $easter[1] * 100 + $easter[0];
    my $is_leap_year = DivinumOfficium::Date::leapyear($year) ? 1 : 0;
    $sample_years{"$easter:$is_leap_year"} //= [$year, $easter[1], $easter[0], $is_leap_year];
  }
  return map { $sample_years{$_} } sort keys %sample_years;
}

DivinumOfficium::Directorium::is_cached('init');    # charge Tabulae/data.txt
my ($header_key_count, $entry_count) = (0, 0);
my @tables;
for my $sample (list_sample_years()) {
  my ($year, $month, $day, $is_leap_year) = @$sample;
  my %table = DivinumOfficium::Directorium::load_transfers($VERSION, $year, 'Transfer', '');
  my %entries;
  for my $key (keys %table) {
    if ($key =~ /\A#/) { $header_key_count++; next }
    $entries{$key} = $table{$key};
  }
  $entry_count += keys %entries;
  push @tables, {
    easter => sprintf('%02d-%02d', $month, $day),
    isLeapYear => $is_leap_year ? JSON::PP::true : JSON::PP::false,
    sampleYear => 0 + $year,
    entries => \%entries,
  };
}

my $json = JSON::PP->new->canonical(1);
print $json->encode({schema => 1, version => $VERSION, type => 'Transfer', tables => \@tables}), "\n";

print STDERR "diagnostic\tperl-version\t$^V\n";
print STDERR "diagnostic\ttable-count\t" . scalar(@tables) . "\n";
print STDERR "diagnostic\tentry-count\t$entry_count\n";
print STDERR "diagnostic\theader-key-count\t$header_key_count\n";
print STDERR "diagnostic\twarning-count\t$WARNING_COUNT\n";
