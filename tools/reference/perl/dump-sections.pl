#!/usr/bin/perl
# Vigilia : extraction des sections de Divinum Officium, pour la comparaison (tools/reference).
#
# Ce script est le code de Vigilia, sous licence MPL-2.0 (fichier LICENSE à la racine du dépôt).
# Il charge et appelle le code de Divinum Officium (web/cgi-bin/DivinumOfficium/SetupString.pl et
# les modules qu'il utilise), sous licence MIT, Copyright (c) 2026 Divinum Officium. Ce code est lu
# dans la copie .cache/divinum-officium, au commit épinglé ; il n'est pas recopié ici.
# Avis complet de la licence MIT : THIRD_PARTY_LICENSES.md.
#
# Usage, avec pour dossier courant la racine de la copie de Divinum Officium :
#   perl dump-sections.pl missa:Commune missa:Sancti ... horas:Appendix raw:horas:Ordinarium
# Un argument par dossier lu (« includedFolders » de divinum-officium.json) ; « raw: » devant un dossier
# rangé hors du dossier de langue (« languageIndependentFolders » : web/www/horas/Ordinarium).
#
# Réglages : version « Rubrics 1960 - 1960 », langue de repli « English », dossier latin.
# Pour chaque fichier .txt du dossier (récursivement, ordre des octets), appelle
# setupstring('Latin', fichier). Si le résultat n'a aucune section, rappelle setupstring avec
# 'resolve@' => 0 (RESOLVE_NONE) et ne garde que « __preamble » : sans ce rappel, setupstring
# supprime le préambule, et aucun psaume ni ordinaire de la messe ne sortirait.
# Un fichier d'un dossier « raw: » est rendu par do_read seul, sous « __preamble » : getordinarium
# (horas/horas.pl) le lit ainsi, avant de juger ses conditions selon le jour.
#
# Sortie standard (UTF-8) : une ligne par section non vide,
#   domaine TAB fichier sans .txt TAB section TAB texte
# espaces de fin retirés, sauts de ligne du texte remplacés par U+001F.
# Erreur standard : lignes « diagnostic TAB nom TAB valeur… », lues par src/reference-dump.ts.
# Le script ne lit que la copie et n'écrit rien sur le disque.
use strict;
use warnings;
use utf8;
use Cwd ();
use File::Find ();

my $UNIT_SEPARATOR = "\x{1F}";
my %KNOWN_DOMAINS = (missa => 1, horas => 1);
# RESOLVE_NONE de SetupString.pl : la constante n'existe qu'après le require, trop tard pour un mot nu.
my $RESOLVE_NONE = 0;

# Avertissements muets (le code de Divinum Officium n'est pas écrit pour « use warnings »), mais comptés.
my $warning_count;
BEGIN {
  $warning_count = 0;
  $SIG{__WARN__} = sub { $warning_count++ };
}

binmode STDOUT, ':raw:encoding(UTF-8)';
binmode STDERR, ':raw:encoding(UTF-8)';

my $copy_root = Cwd::getcwd();
my $setup_string = "$copy_root/web/cgi-bin/DivinumOfficium/SetupString.pl";
die "dump-sections.pl : $setup_string introuvable. Lancer depuis la racine de la copie de Divinum Officium.\n"
  unless -f $setup_string;
unshift @INC, "$copy_root/web/cgi-bin";

# Variables globales lues ou écrites par SetupString.pl (paquet main).
our ($version, $datafolder, $missa, @dayname, $hora, $langfb, %setupstring_caches_by_version, $error);
$version = 'Rubrics 1960 - 1960';
$langfb = 'English';
@dayname = ('', '', '');
$hora = '';
$missa = 0;
$datafolder = '';

require $setup_string;

my @folders;
die "dump-sections.pl : aucun dossier demandé (attendu : missa:Commune horas:Psalterium …).\n" unless @ARGV;
for my $argument (@ARGV) {
  my ($raw_mark, $domain, $folder) = $argument =~ m{\A(raw:)?([a-z]+):([^/\\:]+)\z}
    or die "dump-sections.pl : argument invalide « $argument » (attendu : domaine:dossier ou raw:domaine:dossier).\n";
  die "dump-sections.pl : domaine inconnu « $domain ».\n" unless $KNOWN_DOMAINS{$domain};
  my $is_raw = defined $raw_mark ? 1 : 0;
  my $prefix = $is_raw ? "web/www/$domain/" : "web/www/$domain/Latin/";
  my $directory = "$prefix$folder";
  die "dump-sections.pl : dossier absent de la copie : $directory.\n" unless -d $directory;
  push @folders, [$domain, $directory, $prefix, $is_raw];
}

# Liste les fichiers .txt d'un dossier, récursivement, triés par octets.
sub list_text_files {
  my ($directory) = @_;
  my @files;
  File::Find::find(
    { no_chdir => 1, wanted => sub { push @files, $File::Find::name if -f $_ && /\.txt\z/ } },
    $directory,
  );
  return sort { $a cmp $b } @files;
}

# Retire les espaces de fin ; rend undef si le texte est vide.
sub trim_end {
  my ($text) = @_;
  return undef unless defined $text;
  $text =~ s/\s+\z//;
  return $text =~ /\S/ ? $text : undef;
}

my ($file_count, $section_count, $preamble_count, $separator_count) = (0, 0, 0, 0);
my @raw_preamble_differences;
my $current_domain = '';

for my $entry (@folders) {
  my ($domain, $directory, $prefix, $is_raw) = @$entry;
  if ($domain ne $current_domain) {
    $current_domain = $domain;
    $datafolder = "web/www/$domain";
    $missa = $domain eq 'missa' ? 1 : 0;
    %setupstring_caches_by_version = ();
  }
  for my $path (list_text_files($directory)) {
    my $relative = substr($path, length $prefix);
    my $file_key = $relative =~ s/\.txt\z//r;
    utf8::decode($file_key);
    die "dump-sections.pl : nom de fichier inattendu : $file_key.\n" if $file_key =~ /[\t\n]/;
    $file_count++;

    my %sections;
    my $resolved = $is_raw ? undef : main::setupstring('Latin', $relative);
    if ($is_raw) {
      $sections{'__preamble'} = join("\n", DivinumOfficium::FileIO::do_read($path));
      $preamble_count++;
    } elsif (ref $resolved eq 'HASH' && %$resolved) {
      %sections = %$resolved;
    } else {
      my $unresolved = main::setupstring('Latin', $relative, 'resolve@' => $RESOLVE_NONE);
      if (ref $unresolved eq 'HASH' && defined $unresolved->{'__preamble'}) {
        $sections{'__preamble'} = $unresolved->{'__preamble'};
        $preamble_count++;

        # Divinum Officium lit les psaumes et l'ordinaire de la messe par do_read, sans setupstring
        # (horasscripts.pl, sub psalm ; missa/ordo.pl, sub getordinarium). Signale un préambule
        # que setupstring_parse_file a changé par rapport au fichier brut.
        my $full_path = (main::setupstring_layers('Latin', $relative))[3];
        my $raw = trim_end(join("\n", DivinumOfficium::FileIO::do_read($full_path)));
        my $parsed = trim_end($sections{'__preamble'});
        if ((defined $raw ? $raw : '') ne (defined $parsed ? $parsed : '')) {
          push @raw_preamble_differences, "$domain\t$file_key";
        }
      }
    }

    for my $name (sort keys %sections) {
      my $text = trim_end($sections{$name});
      next unless defined $text;
      die "dump-sections.pl : nom de section inattendu dans $file_key.\n" if $name =~ /[\t\n]/;
      $separator_count++ if index($text, $UNIT_SEPARATOR) >= 0;
      $text =~ s/\n/$UNIT_SEPARATOR/g;
      print "$domain\t$file_key\t$name\t$text\n";
      $section_count++;
    }
  }
}

my $engine_error = defined $error ? $error : '';
print STDERR "diagnostic\tperl-version\t$^V\n";
print STDERR "diagnostic\tfile-count\t$file_count\n";
print STDERR "diagnostic\tsection-count\t$section_count\n";
print STDERR "diagnostic\tpreamble-count\t$preamble_count\n";
print STDERR "diagnostic\twarning-count\t$warning_count\n";
print STDERR "diagnostic\tunit-separator-count\t$separator_count\n";
print STDERR "diagnostic\tengine-error-length\t" . length($engine_error) . "\n";
print STDERR "diagnostic\traw-preamble-difference\t$_\n" for @raw_preamble_differences;
