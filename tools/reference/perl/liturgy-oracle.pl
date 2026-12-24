#!/usr/bin/perl
# Vigilia : oracle du calendrier et de la messe de Divinum Officium, jour par jour (tools/reference).
#
# Ce script est le code de Vigilia, sous licence MPL-2.0 (fichier LICENSE à la racine du dépôt).
# Il charge et appelle le code de Divinum Officium (web/cgi-bin/DivinumOfficium/, web/cgi-bin/horas/,
# web/cgi-bin/missa/), sous licence MIT, Copyright (c) 2026 Divinum Officium. Ce code est lu dans la
# copie .cache/divinum-officium, au commit épinglé ; il n'est pas recopié ici. Le script reproduit en
# revanche, sous cette licence MIT, la logique de quelques passages, pour observer ou pour suivre l'Ordo :
#   - la liste des fichiers que chargent officium.pl (l. 75-87) et missa.pl (l. 72-78) ;
#   - le choix des messes du jour de setmissanumber (missa.pl, l. 477-486) ;
#   - les tests de getitem (propers.pl, l. 857-879), de oratio (l. 175-211) et le versement de
#     officestring (SetupString.pl, l. 860-917), pour nommer la source d'une section ;
#   - l'ordre et les sauts de l'Ordo : ordo (ordo.pl, l. 16-39 : $solemn du triduum, « Full text »),
#     specials (propers.pl, l. 43-48 : règle « Communicantes » ; l. 64-83 : blocs « !*& ») ; les parties
#     ajoutées avant et après l'Ordo (ordo.pl, l. 35-66) ne sont pas recopiées : ordo lui-même les rend ;
#   - les quatre renvois de itemissaest (propers.pl, l. 1257-1260) ;
#   - la lecture d'un appel « & » ou « $ » par resolve_refs (ordo.pl, l. 92-108) et la boucle sur les unités
#     de print_content (horas/webdia.pl, l. 1024-1043), pour l'ordinaire.
# Avis complet de la licence MIT : THIRD_PARTY_LICENSES.md.
# Conception : docs/decisions/0008-moteur-du-calendrier-et-de-la-messe.md, sections 8.1, 8.2 et 8.6.
#
# Usage, avec pour dossier courant la racine de la copie de Divinum Officium :
#   perl liturgy-oracle.pl --domain horas --from 2026-01-01 --to 2026-12-31
#   perl liturgy-oracle.pl --domain missa --from 2026-01-01 --to 2026-12-31 [--propers | --ordinary]
#   perl liturgy-oracle.pl --domain missa --from 2026-04-02 --to 2026-04-02 --ordinary --final-text
# Lancé par src/liturgy/run-oracle.ts, avec PERL_HASH_SEED=0 et PERL_PERTURB_KEYS=0.
#
# Réglages : « Rubrics 1960 - 1960 », latin, langue de repli « English », diocèse « Generale », messe lue
# ($solemn = 0). Office : Laudes seulement ($hora = 'Laudes'). Messe : chaque messe du jour (règle
# « multiple N » ou « celebranda aut … », comme setmissanumber).
#
# Pour chaque date et chaque messe, l'état de Divinum Officium est remis comme dans un processus neuf :
# image des variables de main:: restaurée (dont $votive), cache de setupstring vidé. Sans cela, des
# messes deviennent des messes des défunts ($votive n'est jamais remis, horascommon.pl l. 1988).
# Messe : les fonctions sont appelées une fois chacune, dans l'ordre de l'Ordo (ordo.pl, l. 16-69) :
# d'abord les crochets « !*& » de Ordo/Ordo.txt (GloriaM, Credo, CheckUltimaEv), évalués par specials,
# puis les fonctions « & » (collect, prefatio, communicantes, hancigitur, itemissaest…). Ce que l'Ordo
# n'appelle pas n'est pas appelé (règle « Communicantes », dernier Évangile ôté, « Full text »). Ce qu'il
# évalue puis jette n'est pas rendu : Gloria et Credo d'une messe « Full text » valent null.
# Les fonctions de Divinum Officium ne sont enveloppées que pour observer (d'où vient une commémoraison,
# quelle section de Ordo/Prefationes.txt est lue : marque ajoutée à la lecture, ôtée du texte rendu) ;
# elles rendent le même résultat. Exceptions, en mode --propers : resolve_refs rend son texte tel quel et
# setfont rend « <<texte>> », pour donner le texte d'avant l'affichage ; et, le temps de lire les parties
# ajoutées, ordo est appelé avec un Ordo d'une ligne et un affichage qui garde le script reçu.
# En mode --ordinary, ordo est appelé tel quel (vrais getordinarium et specials) : seul print_content est
# remplacé, pour garder le script ; setfont rend « <<texte>> », setcross et setvrbar leur argument. Ce mode a
# son propre processus : prefatio change $rule (propers.pl, l. 1101), et un second appel des propres
# fausserait le texte. Rubriques montrées ($rubrics = 1), comme sur le site de Divinum Officium.
#
# Sortie standard (UTF-8, JSON::PP, clés triées), une ligne par unité, champ « schema » = 2 :
#   - office : une ligne par date ;
#   - messe : une ligne par date et par messe ;
#   - messe avec --propers : une ligne par date, messe et section : les quatorze sections de l'Ordo, et
#     les parties ajoutées avant ([Prelude], première ligne) et après ([Post Missam], dernière ligne) ;
#   - messe avec --ordinary, champ « schema » = 3 : une ligne par date et par messe, qui ne donne que des
#     empreintes (script, appels ; avec --final-text, unités affichées). Avant elles, une ligne « prayers » :
#     les prières « $ ». Le texte d'une empreinte est écrit une fois, avant la première ligne qui la cite.
# Les valeurs sont les chaînes brutes de Divinum Officium (fichiers avec « .txt », rangs en texte) ; la
# normalisation est l'affaire du comparateur. Erreur standard : lignes « diagnostic TAB nom TAB valeur »,
# lues par src/liturgy/run-oracle.ts. Le script ne lit que la copie et n'écrit rien sur le disque.
use strict;
use warnings;
no warnings qw(once);
use utf8;

our (%OPTIONS, $COPY_ROOT, $WARNING_COUNT, %WARNING_SAMPLES);

# Lit la ligne de commande : --domain, --from, --to (une valeur chacune), --propers, --ordinary, --final-text.
sub read_command_line {
  my @arguments = @_;
  my %options = (propers => 0, ordinary => 0, 'final-text' => 0);
  while (@arguments) {
    my $name = shift @arguments;
    if ($name =~ /\A--(propers|ordinary|final-text)\z/) { $options{$1} = 1; next }
    my ($key) = $name =~ /\A--(domain|from|to)\z/
      or die "liturgy-oracle.pl : option inconnue « $name ».\n";
    die "liturgy-oracle.pl : valeur manquante après $name.\n" unless @arguments;
    $options{$key} = shift @arguments;
  }
  die "liturgy-oracle.pl : --domain horas|missa attendu.\n"
    unless defined $options{domain} && $options{domain} =~ /\A(?:horas|missa)\z/;
  for my $bound (qw(from to)) {
    die "liturgy-oracle.pl : --$bound AAAA-MM-JJ attendu.\n"
      unless defined $options{$bound} && $options{$bound} =~ /\A\d{4}-\d{2}-\d{2}\z/;
  }
  die "liturgy-oracle.pl : --from après --to.\n" if $options{from} gt $options{to};
  for my $mode (qw(propers ordinary)) {
    die "liturgy-oracle.pl : --$mode ne vaut que pour --domain missa.\n"
      if $options{$mode} && $options{domain} ne 'missa';
  }
  die "liturgy-oracle.pl : --propers et --ordinary demandent deux processus.\n"
    if $options{propers} && $options{ordinary};
  die "liturgy-oracle.pl : --final-text ne vaut qu'avec --ordinary.\n"
    if $options{'final-text'} && !$options{ordinary};
  return %options;
}

BEGIN {
  binmode STDERR, ':raw:encoding(UTF-8)';
  %OPTIONS = read_command_line(@ARGV);
  @ARGV = ();
  require Cwd;
  $COPY_ROOT = Cwd::getcwd();
  die "liturgy-oracle.pl : lancer depuis la racine de la copie de Divinum Officium.\n"
    unless -f "$COPY_ROOT/web/cgi-bin/DivinumOfficium/SetupString.pl";

  # Divinum Officium trouve ses fichiers par $Bin (require "$Bin/...") et ses tables par
  # DIRECTORIUM_DATA_PATH (Directorium.pm, l. 24) : à fixer avant tout chargement.
  require FindBin;
  $FindBin::Bin = $FindBin::RealBin = "$COPY_ROOT/web/cgi-bin/$OPTIONS{domain}";
  $ENV{DIRECTORIUM_DATA_PATH} = 'web/www/Tabulae';
  unshift @INC, "$COPY_ROOT/web/cgi-bin";

  # Avertissements muets (Divinum Officium n'est pas écrit pour « use warnings »), mais comptés.
  $WARNING_COUNT = 0;
  $SIG{__WARN__} = sub {
    $WARNING_COUNT++;
    my $message = $_[0];
    $message =~ s/ at \S+ line \d+.*//s;
    $WARNING_SAMPLES{$message}++;
  };
}

use Digest::SHA ();
use Encode ();
use JSON::PP ();
use Time::HiRes ();
use Time::Local ();

binmode STDOUT, ':raw:encoding(UTF-8)';

my $DOMAIN = $OPTIONS{domain};
my $IS_PROPERS_MODE = $OPTIONS{propers};
my $IS_ORDINARY_MODE = $OPTIONS{ordinary};
my $SCHEMA_VERSION = 2;
my $ORDINARY_SCHEMA_VERSION = 3;

# Valeur des clés « communicantes » et « hancIgitur » quand l'Ordo prend la section [Communicantes] du
# gagnant (propers.pl, l. 43-48).
my $WINNER_COMMUNICANTES_KEY = 'winner:Communicantes';
# Profondeur des appels de setupstring pendant call_prefationes_function (voir mark_prefationes_sections).
my $PREFATIONES_SETUPSTRING_DEPTH = 0;
my %COUNTS = map { $_ => 0 } qw(units error-units unknown-commemoration-sources unknown-preface-keys
  unknown-communicantes-keys unknown-dismissals transfered-calls transfered-tempora-return);
@COUNTS{qw(definitions unknown-calls)} = (0, 0) if $IS_ORDINARY_MODE;

# CGI est absent du Perl de Git pour Windows : un objet muet suffit à strictparam.
{

  package VigiliaOracleCgiStub;
  sub new { return bless {}, shift }
  sub param { return undef }
}
$main::q = VigiliaOracleCgiStub->new;

# --- Chargement du code de Divinum Officium : même liste que officium.pl (l. 75-87) et missa.pl
# (l. 72-78), sans les entrées CGI. ---
my @HORAS_FILES = qw(../DivinumOfficium/SetupString.pl horascommon.pl ../DivinumOfficium/dialogcommon.pl
  webdia.pl ../DivinumOfficium/setup.pl horas.pl horasscripts.pl specials.pl specmatins.pl monastic.pl
  altovadum.pl horasjs.pl officium_html.pl);
my @MISSA_FILES = qw(../DivinumOfficium/SetupString.pl ../horas/horascommon.pl
  ../DivinumOfficium/dialogcommon.pl ../horas/webdia.pl ../DivinumOfficium/setup.pl ordo.pl propers.pl);
require "$FindBin::Bin/$_" for ($DOMAIN eq 'horas' ? @HORAS_FILES : @MISSA_FILES);
require DivinumOfficium::Main;
require DivinumOfficium::LanguageTextTools;

# officium.pl et missa.pl importent ces fonctions dans main (propers.pl appelle prayer sans paquet).
DivinumOfficium::LanguageTextTools->import(
  qw(prayer rubric prex translate load_languages_data omit_regexp suppress_alleluia
    process_inline_alleluias alleluia_ant ensure_single_alleluia ensure_double_alleluia)
);
DivinumOfficium::Main->import(qw(liturgical_color));

# --- Réglages globaux, comme officium.pl et missa.pl après la lecture des options ---
sub set_global_options {
  $main::version = 'Rubrics 1960 - 1960';
  ($main::lang1, $main::lang2, $main::langfb) = ('Latin', 'Latin', 'English');
  $main::dioecesis = 'Generale';
  $main::votive = 'Hodie';
  ($main::Ck, $main::only, $main::caller, $main::column) = (0, 1, 0, 1);
  ($main::error, $main::debug) = ('', '');
  # Ordinaire : rubriques montrées. $solemn reste à 0 : ordo le met lui-même à 1 au triduum (l. 18-19).
  ($main::rubrics, $main::solemn, $main::priest) = ($IS_ORDINARY_MODE ? 1 : 0, 0, 0);
  $main::datafolder = "web/www/$DOMAIN";
  ($main::comrank, $main::litaniaflag, $main::octavam) = (0, 0, '');
  if ($DOMAIN eq 'horas') {
    ($main::missa, $main::officium, $main::testmode, $main::missanumber) = (0, 'officium.pl', '', '');
  } else {
    ($main::missa, $main::officium, $main::testmode, $main::missanumber) = (1, 'missa.pl', 'regular', 1);
    $main::NewMass = 0;
  }
  DivinumOfficium::LanguageTextTools::load_languages_data('Latin', 'Latin', 'English', $main::version,
    $main::missa);
}
set_global_options();

# --- Image des variables de main::, restaurée avant chaque calcul (émule un nouveau processus CGI) ---
# Gardées : variables de Perl, caches et dialogues de Divinum Officium, objet CGI, et les variables de
# ce script (le compte des avertissements doit couvrir toutes les dates, pas la dernière seulement).
my %KEPT_NAMES = map { $_ => 1 }
  qw(ENV INC ARGV ARGVOUT STDIN STDOUT STDERR SIG _ a b 0 setupstring_caches_by_version _dialog _setup
  Bin RealBin Script RealScript Dir q OPTIONS COPY_ROOT WARNING_COUNT WARNING_SAMPLES);
my %SNAPSHOT;

sub list_main_globs {
  my @globs;
  for my $name (keys %main::) {
    next unless $name =~ /\A[A-Za-z_][A-Za-z0-9_]*\z/;
    next if $KEPT_NAMES{$name};
    my $entry = $main::{$name};
    next unless ref(\$entry) eq 'GLOB';
    push @globs, [$name, $entry];
  }
  return @globs;
}

sub take_snapshot {
  for my $pair (list_main_globs()) {
    my ($name, $glob) = @$pair;
    my %saved = (scalar => ${*{$glob}{SCALAR}});
    $saved{array} = [@{*{$glob}{ARRAY}}] if defined *{$glob}{ARRAY};
    $saved{hash} = {%{*{$glob}{HASH}}} if defined *{$glob}{HASH};
    $SNAPSHOT{$name} = \%saved;
  }
}

sub restore_snapshot {
  for my $pair (list_main_globs()) {
    my ($name, $glob) = @$pair;
    my $saved = $SNAPSHOT{$name};
    my $scalar = *{$glob}{SCALAR};
    eval { $$scalar = $saved ? $saved->{scalar} : undef; 1 };
    if (my $array = *{$glob}{ARRAY}) { eval { @$array = ($saved && $saved->{array}) ? @{$saved->{array}} : (); 1 } }
    if (my $hash = *{$glob}{HASH}) { eval { %$hash = ($saved && $saved->{hash}) ? %{$saved->{hash}} : (); 1 } }
  }
}
take_snapshot();

# --- Enveloppes d'observation ---
my (@OFFICE_RECORDS, $LAST_COMMEMORATED_FILE, %MASS_CC_SOURCES, @GETITEM_TRACES, @SETCC_TRACES);

# transfered (Directorium.pm, l. 233-290) parcourt des hachages avec « each ». Sa seconde boucle
# (l. 283-287) ne peut rendre une clé que si %DivinumOfficium::Directorium::transfer (variable du paquet,
# jamais remplie : le « my %transfer » de la première boucle n'est plus visible) n'est pas vide. On
# compte les appels où ce hachage n'est pas vide : borne haute du nombre de retours de cette boucle,
# exacte quand elle vaut 0 (ADR 0008, section 8.9).
sub watch_transfered {
  no strict 'refs';
  no warnings 'redefine';
  my $original = \&DivinumOfficium::Directorium::transfered;
  my $watcher = sub {
    $COUNTS{'transfered-calls'}++;
    $COUNTS{'transfered-tempora-return'}++ if %DivinumOfficium::Directorium::transfer;
    return $original->(@_);
  };
  *DivinumOfficium::Directorium::transfered = $watcher;
  *main::transfered = $watcher;
}

# Office : getcommemoratio, vigilia_commemoratio et getrefs (specials/orationes.pl) notent le fichier lu.
sub watch_office_commemorations {
  no strict 'refs';
  no warnings 'redefine';
  my %original = map { $_ => \&{"main::$_"} } qw(getcommemoratio vigilia_commemoratio getrefs);
  *main::getcommemoratio = sub {
    my $text = $original{getcommemoratio}->(@_);
    $LAST_COMMEMORATED_FILE = $_[0];
    push @OFFICE_RECORDS, {kind => 'getcommemoratio', file => $_[0], text => $text} if $text;
    return $text;
  };
  *main::vigilia_commemoratio = sub {
    my $text = $original{vigilia_commemoratio}->(@_);
    push @OFFICE_RECORDS, {kind => 'vigilia', file => $_[0], text => $text} if $text;
    return $text;
  };
  *main::getrefs = sub {
    my $text = $original{getrefs}->(@_);
    my $file = defined $LAST_COMMEMORATED_FILE ? $LAST_COMMEMORATED_FILE : '(winner)';
    push @OFFICE_RECORDS, {kind => 'getrefs', file => $file, text => $text} if $text;
    return $text;
  };
}

# Source d'une commémoraison insérée par setcc (missa/propers.pl, l. 379-431), d'après son code.
# Code 3 : vigile transférée, fichier $transfervigil (propers.pl l. 275-279 ; horascommon.pl l. 124-128).
# En 1960, la vigile du gagnant entre dans le texte de l'oraison, sans setcc (propers.pl l. 266-271).
# Code 13 (« commemorated », propers.pl l. 481-484) n'est appelé que hors de 1960 (l. 331) : inconnu.
sub describe_setcc_source {
  my ($code) = @_;
  my $vigil = $main::transfervigil;
  return 'vigilia:' . (defined $vigil && $vigil ne '' ? $vigil : '?') if $code == 3;
  return '?' if $code == 13;
  return 'embedded:' . (defined $main::ite ? $main::ite : '?') if $code >= 10;
  return defined $LAST_COMMEMORATED_FILE ? $LAST_COMMEMORATED_FILE : '?';
}

# Messe : getcommemoratio note le fichier lu ; setcc note la source de chaque clé nouvelle de %cc.
sub watch_mass_commemorations {
  no strict 'refs';
  no warnings 'redefine';
  my %original = map { $_ => \&{"main::$_"} } qw(getcommemoratio setcc);
  *main::getcommemoratio = sub {
    $LAST_COMMEMORATED_FILE = $_[0];
    return $original{getcommemoratio}->(@_);
  };
  *main::setcc = sub {
    my (undef, $code) = @_;
    my %before = map { $_ => 1 } keys %main::cc;
    my @result = $original{setcc}->(@_);
    my @new_keys = grep { !$before{$_} } keys %main::cc;
    my $source = describe_setcc_source($code);
    $MASS_CC_SOURCES{$_} = {code => 0 + $code, source => $source} for @new_keys;
    push @SETCC_TRACES, {code => 0 + $code, source => $source, isKept => (@new_keys ? JSON::PP::true : JSON::PP::false)};
    return @result;
  };
}

# Mode --propers : texte d'avant l'affichage, et source de chaque section (getitem enveloppé).
sub watch_propers {
  no strict 'refs';
  no warnings 'redefine';
  my $getitem = \&main::getitem;
  *main::resolve_refs = sub { return $_[0] };
  *main::setfont = sub { my (undef, $text) = @_; return defined $text ? "<<$text>>" : '' };
  *main::getitem = sub {
    my ($type) = @_;
    my $trace = describe_getitem_source($type);
    push @GETITEM_TRACES, $trace;
    return $getitem->(@_);
  };
}

# Mode --ordinary : marques d'affichage neutres. resolve_refs reste la vraie fonction (--final-text).
sub watch_ordinary {
  no strict 'refs';
  no warnings 'redefine';
  *main::setfont = sub { my (undef, $text) = @_; return defined $text ? "<<$text>>" : '' };
  *main::setcross = sub { return $_[0] };
  *main::setvrbar = sub { return $_[0] };
}

watch_transfered();
watch_office_commemorations() if $DOMAIN eq 'horas';
watch_mass_commemorations() if $DOMAIN eq 'missa' && !$IS_ORDINARY_MODE;
watch_propers() if $IS_PROPERS_MODE;
watch_ordinary() if $IS_ORDINARY_MODE;

# --- Utilitaires ---
sub clean {
  my ($text) = @_;
  return undef unless defined $text;
  $text =~ s/\r//g;
  $text =~ s/\s+\z//;
  return $text;
}

sub remove_carriage_returns {
  my ($text) = @_;
  return undef unless defined $text;
  $text =~ s/\r//g;
  return $text;
}

sub lines_of {
  my ($text) = @_;
  return [] unless defined $text;
  return [grep {/\S/} map { s/\s+\z//r } split /\n/, $text];
}

sub first_title_line {
  my ($text) = @_;
  return undef unless defined $text;
  for my $line (split /\n/, $text) {
    return $1 if $line =~ /\A\s*!+\s*(.*?)\s*\z/;
  }
  return undef;
}

sub strip_txt {
  my ($file) = @_;
  return undef unless defined $file;
  return $file =~ s/\.txt\z//r;
}

sub to_boolean { return $_[0] ? JSON::PP::true : JSON::PP::false }

sub iso_to_month_day_year {
  my ($iso) = @_;
  my ($year, $month, $day) = $iso =~ /\A(\d{4})-(\d{2})-(\d{2})\z/ or die "liturgy-oracle.pl : date invalide « $iso ».\n";
  return ($month + 0, $day + 0, $year + 0);
}

sub list_dates {
  my ($from, $to) = @_;
  my ($month, $day, $year) = iso_to_month_day_year($from);
  my $time = Time::Local::timegm(0, 0, 12, $day, $month - 1, $year);
  my ($end_month, $end_day, $end_year) = iso_to_month_day_year($to);
  my $end = Time::Local::timegm(0, 0, 12, $end_day, $end_month - 1, $end_year);
  my @dates;
  for (; $time <= $end; $time += 86400) {
    my @parts = gmtime($time);
    push @dates, sprintf('%04d-%02d-%02d', $parts[5] + 1900, $parts[4] + 1, $parts[3]);
  }
  return @dates;
}

# --- Calcul d'une unité : état remis, puis precedence comme officium.pl et missa.pl ---
sub run_precedence {
  my ($iso, $hora, $mass_number) = @_;
  my ($month, $day, $year) = iso_to_month_day_year($iso);
  restore_snapshot();
  $main::missanumber = $mass_number if defined $mass_number;    # après la remise à zéro
  %main::setupstring_caches_by_version = ();
  $main::hora = $hora;
  ($main::error, $main::buildscript) = ('', '');
  main::precedence("$month-$day-$year");
  main::setsecondcol();
  return ($month, $day, $year);
}

# Clé du temporal, formée comme $tday d'occurrence (horascommon.pl, l. 136), sans « Tempora/ ».
sub describe_temporal_key {
  my $week = defined $main::dayname[0] ? $main::dayname[0] : '';
  return $week =~ /Nat/i ? $week : "$week-$main::dayofweek";
}

# Champs communs à l'office et à la messe, lus après precedence.
sub read_day_fields {
  my ($title, $class_label) = split /\s*~\s*/, main::setheadline(), 2;
  return (
    winner => $main::winner,
    rank => clean(defined $main::rank ? "$main::rank" : undef),
    rankLine => clean($main::winner{Rank}),
    classLabel => clean($class_label),
    title => clean($title),
    color => DivinumOfficium::Main::liturgical_color(defined $title ? $title : ''),
    commune => $main::commune,
    communeType => $main::communetype,
    week => $main::dayname[0],
    temporal => describe_temporal_key(),
    dayOfWeek => 0 + $main::dayofweek,
    rule => lines_of($main::rule),
  );
}

sub read_engine_error {
  my $error = clean($main::error);
  return (defined $error && $error ne '') ? $error : undef;
}

my $JSON = JSON::PP->new->canonical(1);

sub print_unit {
  my ($unit) = @_;
  $COUNTS{units}++;
  $COUNTS{'error-units'}++ if defined $unit->{error};
  print $JSON->encode({schema => $SCHEMA_VERSION, %$unit}), "\n";
}

# --- Office (Laudes) ---

# Origine d'une commémoraison de %cc : texte rendu tel quel par une fonction notée, sinon titre trouvé
# dans un texte rendu par getrefs (texte inclus dans un office).
sub find_office_commemoration_source {
  my ($text) = @_;
  my ($origin) = map {"$_->{kind}:$_->{file}"}
    grep { $_->{kind} ne 'getrefs' && defined $_->{text} && $_->{text} eq $text } @OFFICE_RECORDS;
  return $origin if $origin;
  my $title = first_title_line($text);
  return undef unless defined $title;
  ($origin) = map {"embedded:$_->{file}"}
    grep { $_->{kind} eq 'getrefs' && index($_->{text}, $title) >= 0 } @OFFICE_RECORDS;
  return $origin;
}

# Commémoraisons dites à Laudes, dans l'ordre de oratio (specials/orationes.pl) : clés de %cc à
# partir de 900, triées en chaînes comme Divinum Officium.
sub read_office_commemorations {
  my ($month, $day) = @_;
  @OFFICE_RECORDS = ();
  undef $LAST_COMMEMORATED_FILE;
  @main::s = ();
  ($main::label, $main::column) = ('#Oratio', 1);
  main::oratio('Latin', $month, $day);
  my @commemorations;
  for my $key (sort keys %main::cc) {
    next unless $key >= 900;
    my $source = find_office_commemoration_source($main::cc{$key});
    $COUNTS{'unknown-commemoration-sources'}++ unless defined $source;
    push @commemorations, {key => "$key", source => defined $source ? $source : '?'};
  }
  return \@commemorations;
}

sub print_office_day {
  my ($iso) = @_;
  my ($month, $day) = run_precedence($iso, 'Laudes');
  my %unit = (date => $iso, domain => 'horas', massNumber => undef, read_day_fields());
  $unit{commemorations} = read_office_commemorations($month, $day);
  $unit{error} = read_engine_error();
  print_unit(\%unit);
}

# --- Messe ---

# Messes du jour : même test que setmissanumber de missa.pl (l. 477-486), sur la messe 1.
sub read_mass_choices {
  my $rule = defined $main::winner{Rule} ? $main::winner{Rule} : '';
  return () unless $rule =~ /(multiple|celebranda aut\s+)(.*)/;
  my $object = $2;
  return map {"$_"} 1 .. $object if $object =~ /[0-9]/;
  my @names = split /\baut\s+/i, $object;
  s/\s+\z// for @names;
  return @names;
}

# Passe de specials (propers.pl, l. 21-113) sur Ordo/Ordo.txt : les crochets « !*& » sont évalués avant
# toute fonction « & », avec $solemn = 1 du jeudi au samedi saints (ordo.pl, l. 18-19 et 32). Plus
# deux branches de l'Ordo, lues sur $rule à ce moment-là : la règle « Communicantes » (propers.pl,
# l. 43-48) et « Full text » (ordo.pl, l. 35-39 : seule la section [Prelude] du gagnant est affichée).
sub read_ordo_hooks {
  local $main::solemn = ((defined $main::winner ? $main::winner : '') =~ /Quad6-[456]/i) ? 1 : $main::solemn;
  my $rule = defined $main::rule ? $main::rule : '';
  return {
    gloria => to_boolean(!main::gloriflag()),                  # « !*&GloriaM », Ordo.txt l. 87
    credo => to_boolean(!main::Credo()),                       # « !*&Credo », l. 140
    isUltimaEvOmitted => (main::CheckUltimaEv() ? 1 : 0),      # « !*&CheckUltimaEv », l. 385-390
    isWinnerCommunicantes => ($rule =~ /Communicantes/ ? 1 : 0),
    isFullText => ($rule =~ /Full text/i ? 1 : 0),
  };
}

# Appelle une fonction de propers.pl qui lit Ordo/Prefationes.txt (prefatio, communicantes, hancigitur)
# une seule fois, comme l'Ordo, et rend (clé, texte). Le temps de l'appel, setupstring préfixe chaque
# section de ce fichier d'une marque « @@KEY:<nom>@@ », ôtée ensuite du texte rendu. Un second appel
# fausserait le texte : prefatio ajoute « Prefatio=… » à $rule (propers.pl, l. 1101), et ne lit plus
# alors les commémoraisons (l. 1094).
sub call_prefationes_function {
  my ($function) = @_;
  my $original = \&main::setupstring;
  my $text;
  {
    no strict 'refs';
    no warnings 'redefine';
    local *main::setupstring = sub { return mark_prefationes_sections($original, @_) };
    $text = &{"main::$function"}('Latin');
  }
  return take_prefationes_key($function, $text);
}

# setupstring, avec la marque « @@KEY:<nom>@@ » en tête de chaque section de Ordo/Prefationes.txt. Le
# hachage du cache de setupstring n'est pas touché : la marque est mise dans une copie. Seul l'appel le
# plus externe est marqué : setupstring résout les renvois du fichier (« [Adv] » renvoie à « @:Adv_ »)
# en s'appelant lui-même (get_loadtime_inclusion), et une marque dans le texte inclus, qui commence par
# « @ », y serait lue comme un nouveau renvoi.
sub mark_prefationes_sections {
  my ($original, @arguments) = @_;
  $PREFATIONES_SETUPSTRING_DEPTH++;
  my $sections = eval { $original->(@arguments) };
  my $failure = $@;
  $PREFATIONES_SETUPSTRING_DEPTH--;
  die $failure if $failure;
  my $file = $arguments[1];
  return $sections if $PREFATIONES_SETUPSTRING_DEPTH > 0;
  return $sections unless defined $file && $file eq 'Ordo/Prefationes.txt' && ref $sections eq 'HASH';
  return {map { $_ => (defined $sections->{$_} ? "\@\@KEY:$_\@\@$sections->{$_}" : undef) } keys %$sections};
}

# Sépare la clé (marque « @@KEY:<nom>@@ ») du texte rendu. Un reste de marque (« KEY: » suivi de « @@ »
# sur la même ligne) arrête l'oracle : le texte serait faux.
sub take_prefationes_key {
  my ($function, $text) = @_;
  return (undef, $text) unless defined $text;
  my @keys = $text =~ /\@\@KEY:([^@]*)\@\@/g;
  die "liturgy-oracle.pl : $function a lu plusieurs sections de Ordo/Prefationes.txt.\n" if @keys > 1;
  $text =~ s/\@\@KEY:[^@]*\@\@//g;
  die "liturgy-oracle.pl : marque restée dans le texte de $function.\n" if $text =~ /KEY:[^\n]*\@\@/;
  return ($keys[0], $text);
}

# Commémoraisons dites à la messe : oratio('Latin', 'Oratio') de propers.pl (« &collect »), clés de %cc
# au-delà de 999, dans l'ordre de getcc (tri en chaînes).
sub read_mass_commemorations {
  %MASS_CC_SOURCES = ();
  undef $LAST_COMMEMORATED_FILE;
  @main::s = ();
  $main::label = 'Oratio';
  main::oratio('Latin', 'Oratio');
  my @commemorations;
  for my $key (sort keys %main::cc) {
    next unless $key =~ /\A\d+\z/ && $key > 999;
    my $meta = $MASS_CC_SOURCES{$key} || {};
    $COUNTS{'unknown-commemoration-sources'}++ unless defined $meta->{source} && $meta->{source} !~ /\?/;
    push @commemorations, {key => "$key", source => $meta->{source}, code => $meta->{code}};
  }
  return \@commemorations;
}

# Communicantes et Hanc igitur. Si la règle du gagnant contient « Communicantes », specials met sa
# section [Communicantes] à la place de « &communicantes » et saute jusqu'à la ligne « !!! » :
# « &hancigitur » n'est pas appelé (propers.pl, l. 43-48 ; Ordo.txt, l. 221-235). Cette section porte
# alors aussi le Hanc igitur propre (Jeudi saint, messe in Cena Domini). Les deux clés la désignent.
sub read_canon_keys {
  my ($hooks) = @_;
  if ($hooks->{isWinnerCommunicantes}) {
    my $key = defined $main::winner{Communicantes} ? $WINNER_COMMUNICANTES_KEY : undef;
    $COUNTS{'unknown-communicantes-keys'}++ unless defined $key;
    return ($key, $key);
  }
  my ($communicantes) = call_prefationes_function('communicantes');
  $COUNTS{'unknown-communicantes-keys'}++ unless defined $communicantes;
  my ($hanc_igitur) = call_prefationes_function('hancigitur');
  return ($communicantes, $hanc_igitur);
}

# Renvoi : itemissaest (propers.pl, l. 1244-1261) rend deux lignes de la prière « IteMissa ».
sub classify_dismissal {
  my ($said) = @_;
  my @lines = map { defined $_ ? $_ : '' } (split /\n/, main::prayer('IteMissa', 'Latin'))[0 .. 7];
  my %kinds = (
    "$lines[0]\n$lines[1]" => 'ite',
    "$lines[2]\n$lines[3]" => 'ite-alleluia',
    "$lines[4]\n$lines[5]" => 'benedicamus',
    "$lines[6]\n$lines[7]" => 'requiescant',
  );
  my $kind = defined $said ? $kinds{$said} : undef;
  $COUNTS{'unknown-dismissals'}++ unless defined $kind;
  return $kind;
}

# Clés de la messe (ADR 0008, section 6.3), dans l'ordre de l'Ordo : crochets de specials (Gloria, Credo,
# dernier Évangile), puis fonctions « & » (commémoraisons de la collecte, préface, Communicantes, Hanc
# igitur, renvoi). Le couronnement ne dépend que de la date. Avec « Full text », specials a évalué les
# crochets, mais ordo jette ce qu'il a rendu et n'affiche que [Prelude] (ordo.pl, l. 35-39) : Gloria et
# Credo valent null, comme les autres clés de l'Ordo, et aucune fonction « & » n'est appelée. Leur valeur
# serait d'ailleurs fausse : le Samedi saint, gloriflag dit « omis », et [Prelude] contient le Gloria.
sub read_mass_keys {
  @main::s = ();
  my $hooks = read_ordo_hooks();
  my %keys = (isFullText => to_boolean($hooks->{isFullText}),
    coronatio => to_boolean(main::check_coronatio($main::day, $main::month)));
  if ($hooks->{isFullText}) {
    my @ordo_keys = qw(gloria credo preface communicantes hancIgitur dismissal lastGospel);
    return (%keys, commemorations => [], map { $_ => undef } @ordo_keys);
  }
  @keys{qw(gloria credo)} = @$hooks{qw(gloria credo)};
  # En 1960, Ultimaev rend toujours l'Initium (propers.pl, l. 1296-1311) ; CheckUltimaEv saute le bloc.
  $keys{lastGospel} = $hooks->{isUltimaEvOmitted} ? undef : 'Initium';
  $keys{commemorations} = read_mass_commemorations();
  ($keys{preface}) = call_prefationes_function('prefatio');
  $COUNTS{'unknown-preface-keys'}++ unless defined $keys{preface};
  @keys{qw(communicantes hancIgitur)} = read_canon_keys($hooks);
  $keys{dismissal} = classify_dismissal(main::itemissaest('Latin'));
  return %keys;
}

sub print_mass_day {
  my ($iso, $mass) = @_;
  my %unit = (date => $iso, domain => 'missa', %$mass, read_day_fields());
  %unit = (%unit, read_mass_keys());
  $unit{error} = read_engine_error();
  print_unit(\%unit);
}

# --- Propres (mode --propers) ---

# Fichier d'où vient une section du gagnant : officestring (SetupString.pl, l. 860-917) verse les
# sections du fichier « mois-semaine-jour » (monthday) sur les dimanches et féries Pent et Epi.
sub find_winner_section_file {
  my ($section) = @_;
  my $winner = defined $main::winner ? $main::winner : '';
  if ($winner =~ m{^Tempora[^/]*/(?:Pent|Epi)} && $winner !~ m{^Tempora[^/]*/Pent0[1-5]}) {
    my $month_day = main::monthday($main::day, $main::month, $main::year, 1, 0);
    if ($month_day) {
      my %sections = %{main::setupstring('Latin', "Tempora/$month_day.txt") || {}};
      return "Tempora/$month_day" if exists $sections{$section};
    }
  }
  return strip_txt($winner);
}

# Section choisie dans un fichier, avec les mêmes tests que getitem (propers.pl, l. 857-903).
sub select_item_section {
  my ($type, $sections) = @_;
  my $week = defined $main::dayname[0] ? $main::dayname[0] : '';
  my $section = $type;
  $section = 'GradualeP' if $type =~ /Graduale/i && $week =~ /Pasc/i && exists $sections->{GradualeP};
  $section = 'Tractus' if $type =~ /Graduale/i && $week =~ /Quad/i && exists $sections->{Tractus};
  return $section;
}

# Branche suivie par getitem (propers.pl, l. 857-903) : mêmes tests, lus sur les mêmes globales, avant
# l'appel. Sert seulement à nommer la source ; le texte est celui que rend getitem.
sub describe_getitem_source {
  my ($type) = @_;
  my $section = select_item_section($type, \%main::winner);
  return {type => $type, branch => 'winner', file => find_winner_section_file($section), section => $section}
    if $main::winner{$section};
  $section = select_item_section($type, \%main::commune);
  return {type => $type, branch => 'commune', file => strip_txt($main::commune), section => $section}
    if $main::commune{$section};
  return {type => $type, branch => 'missing', file => undef, section => $type}
    unless (defined $main::winner ? $main::winner : '') =~ /Tempora/i;
  my $name = (defined $main::dayname[0] ? $main::dayname[0] : '') . '-0';
  $name = 'Epi1-0a' if $name =~ /(Epi1|Nat)/i;
  $name = 'Pent01-0a' if $name =~ /Pent01/i;
  my %sections = %{main::setupstring('Latin', "Tempora/$name.txt") || {}};
  $section = ($type =~ /Graduale/i && $main::dayofweek > 0 && exists $sections{GradualeF}) ? 'GradualeF' : $type;
  return {type => $type, branch => 'dominica', file => "Tempora/$name", section => $section};
}

# Branche suivie par oratio pour l'oraison du jour (propers.pl, l. 175-211), mêmes tests, avant l'appel.
sub describe_oratio_source {
  my ($type) = @_;
  my %sections = %main::winner;
  my ($branch, $file) = ('winner', find_winner_section_file($type));
  my $week = defined $main::dayname[0] ? $main::dayname[0] : '';
  if ((defined $main::rule ? $main::rule : '') =~ /Oratio Dominica/i && !exists $sections{$type}) {
    my $name = "$week-0";
    $name = 'Epi1-0a' if $name =~ /(Epi1|Nat)/i;
    %sections = %{main::officestring('Latin', "Tempora/$name.txt")};
    ($branch, $file) = ('oratio-dominica', "Tempora/$name");
  }
  my $section = ($main::dayofweek > 0 && exists $sections{$type . 'W'}) ? $type . 'W' : $type;
  my $text = $sections{$section};
  if (!$text && $main::commune) {
    $text = $main::commune{$type};
    ($branch, $file, $section) = ('commune', strip_txt($main::commune), $type) if $text;
  }
  return {branch => 'papal', file => $file, section => $type}
    if $main::version !~ /Trident/i && main::papal_rule($sections{Rule});
  return {branch => 'dominica', file => "Tempora/$week-0", section => $type}
    if (defined $main::winner ? $main::winner : '') =~ /tempora/i && !$text;
  return {branch => 'missing', file => undef, section => $type} unless $text;
  return {branch => $branch, file => $file, section => $section};
}

# Fonctions de propers.pl qui lisent Ordo/Prefationes.txt : leur clé est lue au même appel.
my %PREFATIONES_FUNCTIONS = map { $_ => 1 } qw(prefatio communicantes hancigitur);

# Une section des propres : sa fonction de Divinum Officium, appelée une fois, comme à l'affichage.
sub read_proper_section {
  my ($step) = @_;
  my ($section, $function, $label) = @$step;
  @GETITEM_TRACES = ();
  @SETCC_TRACES = ();
  undef $LAST_COMMEMORATED_FILE;
  my %source = (function => $function);
  if (defined $label) {
    $main::label = $label;
    $source{oratio} = describe_oratio_source($label);
  }
  my $text;
  if ($PREFATIONES_FUNCTIONS{$function}) {
    ($source{key}, $text) = call_prefationes_function($function);
  } else {
    no strict 'refs';
    $text = &{"main::$function"}('Latin');
  }
  $source{items} = [@GETITEM_TRACES];
  $source{commemorations} = [@SETCC_TRACES] if defined $label;
  count_proper_unknowns($section, $text, \%source);
  return ($text, \%source);
}

# Diagnostics du mode --propers, comme ceux des clés de la messe : préface ou Communicantes sans section
# de Ordo/Prefationes.txt, renvoi inconnu, commémoraison gardée (setcc) sans source connue. Ces dernières
# sont comptées par appel de setcc, dans chacune des trois oraisons.
sub count_proper_unknowns {
  my ($section, $text, $source) = @_;
  $COUNTS{'unknown-preface-keys'}++ if $section eq 'Prefatio' && !defined $source->{key};
  $COUNTS{'unknown-communicantes-keys'}++ if $section eq 'Communicantes' && !defined $source->{key};
  classify_dismissal($text) if $section eq 'IteMissa';
  for my $trace (@{$source->{commemorations} || []}) {
    $COUNTS{'unknown-commemoration-sources'}++ if $trace->{isKept} && $trace->{source} =~ /\?/;
  }
}

# Branche de l'Ordo qui tient lieu de l'appel de la fonction d'une section (undef : elle est appelée).
sub find_ordo_branch {
  my ($section, $hooks) = @_;
  return 'full-text' if $hooks->{isFullText};
  return 'winner-communicantes' if $section eq 'Communicantes' && $hooks->{isWinnerCommunicantes};
  return 'inside-winner-communicantes' if $section eq 'HancIgitur' && $hooks->{isWinnerCommunicantes};
  return 'skipped-by-check-ultima-ev' if $section eq 'UltimaEvangelium' && $hooks->{isUltimaEvOmitted};
  return undef;
}

# Section que l'Ordo n'obtient pas par sa fonction (aucune fonction appelée) :
#   - winner-communicantes : section [Communicantes] du gagnant, telle que specials la lit, avant ses
#     retouches d'affichage (« N. », parenthèses) ; elle contient le Hanc igitur ;
#   - inside-winner-communicantes (Hanc igitur), skipped-by-check-ultima-ev, full-text : texte null.
# Préface, Communicantes, Hanc igitur : clé « winner:Communicantes » dans les deux premiers cas, null sinon.
sub read_ordo_branch_section {
  my ($step, $branch) = @_;
  my (undef, $function) = @$step;
  my %source = (function => $function, items => [], ordoBranch => $branch);
  my $is_winner_communicantes = $branch =~ /winner-communicantes\z/ && defined $main::winner{Communicantes};
  $source{key} = $is_winner_communicantes ? $WINNER_COMMUNICANTES_KEY : undef if $PREFATIONES_FUNCTIONS{$function};
  $COUNTS{'unknown-communicantes-keys'}++ if $branch eq 'winner-communicantes' && !$is_winner_communicantes;
  my $text = $branch eq 'winner-communicantes' ? $main::winner{Communicantes} : undef;
  return ($text, \%source);
}

# Parties que la règle ajoute avant et après l'Ordo : [section du gagnant, nom dans la sortie].
my @ADDED_PARTS = (['Prelude', 'Prelude'], ['Post Missam', 'PostMissam']);
# Marques posées le temps de l'appel d'ordo, sans « _ » (ordo y coupe les textes).
my $ORDO_LINE = '@@ORDO@@';
my ($PART_START, $PART_END) = ('@@PART:', '@@END@@');

# Parties ajoutées, rendues par ordo lui-même (ordo.pl, l. 16-69) : la règle n'est pas recopiée. Le temps
# de l'appel, getordinarium rend une ligne qui tient lieu de l'Ordo, specials la laisse telle quelle (ses
# crochets, évalués juste avant par read_ordo_hooks, ne changent pas $rule) et print_content garde le
# script au lieu de l'afficher. Les deux sections du gagnant portent une marque de début et une de fin :
# ordo les coupe sur « _ », et les morceaux remis bout à bout redonnent le texte exact. À appeler avant
# les fonctions « & » : prefatio ajoute une ligne à $rule (propers.pl, l. 1101), qu'ordo ne voit pas (les
# suffrages d'oratio, l. 340 et 347, sont hors de 1960 : elle rend l. 336-339). Rend un hachage : nom de la
# section → texte brut (chaîne vide si le gagnant ne l'a pas), sans les parties que la règle ne demande pas.
sub read_added_parts {
  my ($hooks) = @_;
  my $script;
  {
    no strict 'refs';
    no warnings 'redefine';
    local *main::getordinarium = sub { return ($ORDO_LINE) };
    local *main::specials = sub { return @{$_[0]} };
    local *main::print_content = sub { $script = [@{$_[1]}]; return };
    local $main::rule = $main::rule;    # « Full text » : ordo y met « Prelude »
    local @main::winner{map { $_->[0] } @ADDED_PARTS} = map { mark_added_part($_->[0]) } @ADDED_PARTS;
    main::ordo();
  }
  die "liturgy-oracle.pl : ordo n'a rien affiché.\n" unless defined $script;
  my ($ordo_index) = grep { $script->[$_] eq $ORDO_LINE } 0 .. $#$script;
  die "liturgy-oracle.pl : Ordo vidé sans la règle « Full text », ou gardé avec elle.\n"
    if defined $ordo_index ? $hooks->{isFullText} : !$hooks->{isFullText};
  $ordo_index = @$script unless defined $ordo_index;
  return {
    take_added_part([@$script[0 .. $ordo_index - 1]]),
    take_added_part([@$script[$ordo_index + 1 .. $#$script]]),
  };
}

# Section du gagnant entre ses deux marques.
sub mark_added_part {
  my ($section) = @_;
  my $text = $main::winner{$section};
  return "$PART_START$section\@\@" . (defined $text ? $text : '') . $PART_END;
}

# Section et texte d'une partie, d'après les morceaux du script avant ou après l'Ordo ; rien s'il n'y en a
# pas. Un script d'une autre forme arrête l'oracle : le texte serait faux.
sub take_added_part {
  my ($pieces) = @_;
  my $text = join '_', @$pieces;
  return () if $text eq '';
  $text =~ s/_\z//;    # ligne vide mise par ordo entre [Prelude] et l'Ordo (l. 45)
  $text =~ s/\A\Q$PART_START\E([^@]*)\@\@//
    or die "liturgy-oracle.pl : partie ajoutée sans marque de début.\n";
  my $section = $1;
  $text =~ s/\Q$PART_END\E\z// or die "liturgy-oracle.pl : [$section] sans marque de fin.\n";
  die "liturgy-oracle.pl : marque restée dans [$section].\n" if $text =~ /\@\@(?:PART|END|ORDO)/;
  return ($section, $text);
}

# Ligne d'une partie ajoutée : son texte et le fichier du gagnant d'où il vient. Partie que la règle ne
# demande pas : texte null, branche « part-not-requested ». Demandée mais absente du gagnant : ordo
# n'affiche rien, texte vide, branche « missing ».
sub describe_added_part {
  my ($section, $parts) = @_;
  return (undef, {function => 'ordo', items => [], ordoBranch => 'part-not-requested'})
    unless exists $parts->{$section};
  my $is_present = defined $main::winner{$section};
  my %item = (type => $section, section => $section, branch => $is_present ? 'winner' : 'missing',
    file => $is_present ? find_winner_section_file($section) : undef);
  return ($parts->{$section}, {function => 'ordo', items => [\%item]});
}

# Sections, dans l'ordre de l'affichage (Ordo/Ordo.txt) suivi par le prototype de la conception :
# [section, fonction de propers.pl, étiquette des oraisons].
my @PROPER_STEPS = (
  ['Introitus', 'introitus'],
  ['Oratio', 'collect', 'Oratio'],
  ['Lectio', 'lectio'],
  ['Graduale', 'graduale'],
  ['Evangelium', 'evangelium'],
  ['Offertorium', 'offertorium'],
  ['Secreta', 'secreta', 'Secreta'],
  ['Prefatio', 'prefatio'],
  ['Communicantes', 'communicantes'],
  ['HancIgitur', 'hancigitur'],
  ['Communio', 'communio'],
  ['Postcommunio', 'postcommunio', 'Postcommunio'],
  ['IteMissa', 'itemissaest'],
  ['UltimaEvangelium', 'Ultimaev'],
);

# Propres d'une messe : crochets de specials d'abord (read_ordo_hooks), puis les parties ajoutées, avant
# que les fonctions « & » ne touchent à $rule, puis chaque section dans l'ordre de l'Ordo, par sa fonction
# ou par la branche de l'Ordo qui en tient lieu. [Prelude] sort en tête, [Post Missam] à la fin.
sub print_mass_propers {
  my ($iso, $mass) = @_;
  my $winner = $main::winner;
  my $print_section = sub {
    my ($section, $text, $source) = @_;
    print_unit({date => $iso, domain => 'missa', massNumber => $mass->{massNumber}, section => $section,
      winner => $winner, text => remove_carriage_returns($text), source => $source, error => read_engine_error()});
  };
  @main::s = ();
  my $hooks = read_ordo_hooks();
  my $parts = read_added_parts($hooks);
  my ($before, $after) = map { [$_->[1], describe_added_part($_->[0], $parts)] } @ADDED_PARTS;
  $print_section->(@$before);
  for my $step (@PROPER_STEPS) {
    my $branch = find_ordo_branch($step->[0], $hooks);
    my ($text, $source) = defined $branch ? read_ordo_branch_section($step, $branch) : read_proper_section($step);
    $print_section->($step->[0], $text, $source);
  }
  $print_section->(@$after);
}

# --- Ordinaire (mode --ordinary) ---

# Fonctions des dix propres : leurs textes sont dans la sortie --propers, elles ne sont pas appelées ici.
my %PROPER_CALLS = map { ("&$_" => 1) }
  qw(introitus collect lectio graduale evangelium offertorium secreta prefatio communio postcommunio);
# Fonctions que les propres citent (« &Gloria » de l'introït) : toujours évaluées, même si le script ne les
# appelle pas (messe des défunts). Elles ne changent aucune variable (propers.pl, l. 836-855 et 1229-1235).
my @CALLS_CITED_BY_PROPERS = ('&Gloria', '&DominusVobiscum');

# Empreinte d'un texte (16 premiers chiffres du SHA-256 de son UTF-8). Une ligne de définition donne le texte
# la première fois.
my %DEFINED_TEXTS;

sub define_text {
  my ($text) = @_;
  my $fingerprint = substr(Digest::SHA::sha256_hex(Encode::encode('UTF-8', $text)), 0, 16);
  if (!$DEFINED_TEXTS{$fingerprint}++) {
    $COUNTS{definitions}++;
    print $JSON->encode({schema => $ORDINARY_SCHEMA_VERSION, define => $fingerprint, text => $text}), "\n";
  }
  return $fingerprint;
}

# Prières « $Nom » : chaque section de Ordo/Prayers.txt, rendue par expand comme à l'affichage. Les propres en
# citent (« $Per Dominum ») que le script d'une messe ne porte pas. Une fois par sortie : elles ne dépendent
# que de la version (LanguageTextTools.pm, l. 152-167).
sub print_prayers {
  my %sections = %{main::setupstring('Latin', 'Ordo/Prayers.txt')};
  my %prayers;
  for my $name (sort grep { $_ ne '__preamble' } keys %sections) {
    $prayers{"\$$name"} = define_text(remove_carriage_returns(main::expand("\$$name", 'Latin')));
  }
  die "liturgy-oracle.pl : aucune prière dans Ordo/Prayers.txt.\n" unless %prayers;
  print $JSON->encode({schema => $ORDINARY_SCHEMA_VERSION, prayers => \%prayers}), "\n";
}

# Script de la messe : ce qu'ordo donne à l'affichage, après specials et les parties ajoutées. Un élément par
# ligne de l'Ordo, ou par morceau de [Prelude] et de [Post Missam] (coupés sur « _ »).
sub read_ordinary_script {
  my $script;
  {
    no strict 'refs';
    no warnings 'redefine';
    local *main::print_content = sub { $script = [@{$_[1]}]; return };
    main::ordo();
  }
  die "liturgy-oracle.pl : ordo n'a rien affiché.\n" unless defined $script;
  return $script;
}

# Appel d'une ligne du script, comme resolve_refs le lit (ordo.pl, l. 92-108) : « ~ » de fin, points et
# espaces de bord ôtés ; undef pour une autre ligne.
sub read_call_token {
  my ($line) = @_;
  $line =~ s/\A\s+|\s+\z//g;
  $line =~ s/~\z//;
  return undef if $line !~ /\A[\$\&]/ || $line =~ /(?:callpopup|rubrics)/i;
  $line =~ s/\.//g;
  return $line =~ s/\s+\z//r;
}

# Valeur de chaque appel du script hors des dix propres. Exception : « &evangelium » d'une règle « Maundi »,
# seul propre dont le texte change avec $rubrics (rubriques du Mandatum : norubr1, l. 1070-1073 et 1149-1159).
sub read_ordinary_calls {
  my ($script) = @_;
  my $has_mandatum = (defined $main::rule ? $main::rule : '') =~ /Maundi/i;
  my %calls;
  for my $token (@CALLS_CITED_BY_PROPERS, map { read_call_token($_) } map { split /\n/ } @$script) {
    next if !defined $token || exists $calls{$token};
    next if $PROPER_CALLS{$token} && !($token eq '&evangelium' && $has_mandatum);
    my $text = remove_carriage_returns(main::expand($token, 'Latin'));
    # Prière absente de Ordo/Prayers.txt : prayer rend son nom (LanguageTextTools.pm, l. 157-161).
    $COUNTS{'unknown-calls'}++ if !defined $text || $token eq "\$$text";
    $calls{$token} = define_text(defined $text ? $text : '');
  }
  return \%calls;
}

# Unités affichées (--final-text) : découpe de print_content, « resolve_refs » de chaque unité ; une unité
# faite de « _ » et de blancs n'affiche aucun texte.
sub read_final_units {
  my ($script) = @_;
  my @units;
  my $index = 0;
  while ($index < @$script) {
    (my $text, $index) = main::getunit($script, $index);
    next unless $text && $text !~ /\A[_\s]+\z/;
    $text = remove_carriage_returns(main::resolve_refs($text, 'Latin'));
    push @units, define_text($text) if $text =~ /\S/;
  }
  return \@units;
}

sub print_mass_ordinary {
  my ($iso, $mass) = @_;
  my $script = read_ordinary_script();
  my @lines = map { remove_carriage_returns(defined $_ ? $_ : '') =~ s/\n\z//r } @$script;
  my %unit = (schema => $ORDINARY_SCHEMA_VERSION, date => $iso, domain => 'missa',
    massNumber => $mass->{massNumber}, winner => $main::winner);
  $unit{script} = define_text(join("\n", @lines));
  $unit{calls} = read_ordinary_calls($script);
  $unit{finalText} = read_final_units($script) if $OPTIONS{'final-text'};
  $unit{error} = read_engine_error();
  print_unit(\%unit);
}

# Chaque messe d'un jour : precedence avec $missanumber, puis les clés, les propres ou l'ordinaire.
sub print_mass_date {
  my ($iso) = @_;
  my @choices;
  my $count = 1;
  for (my $number = 1; $number <= $count; $number++) {
    run_precedence($iso, '', $number);
    if ($number == 1) {
      @choices = read_mass_choices();
      $count = @choices || 1;
    }
    my %mass = (massNumber => $number, massCount => $count, massChoice => (@choices ? $choices[$number - 1] : undef));
    if ($IS_ORDINARY_MODE) { print_mass_ordinary($iso, \%mass) }
    elsif ($IS_PROPERS_MODE) { print_mass_propers($iso, \%mass) }
    else { print_mass_day($iso, \%mass) }
  }
}

# --- Boucle principale ---
my @DATES = list_dates($OPTIONS{from}, $OPTIONS{to});
my $STARTED_AT = Time::HiRes::time();
print_prayers() if $IS_ORDINARY_MODE;
for my $iso (@DATES) {
  $DOMAIN eq 'horas' ? print_office_day($iso) : print_mass_date($iso);
}
my $ELAPSED = Time::HiRes::time() - $STARTED_AT;

printf STDERR "diagnostic\tdomain\t%s\n", $DOMAIN;
printf STDERR "diagnostic\tmode\t%s\n", $IS_ORDINARY_MODE ? 'ordinary' : $IS_PROPERS_MODE ? 'propers' : 'days';
printf STDERR "diagnostic\tperl-version\t%s\n", $^V;
printf STDERR "diagnostic\tdates\t%d\n", scalar @DATES;
printf STDERR "diagnostic\t%s\t%d\n", $_, $COUNTS{$_} for sort keys %COUNTS;
printf STDERR "diagnostic\twarning-count\t%d\n", $WARNING_COUNT;
printf STDERR "diagnostic\tseconds\t%.1f\n", $ELAPSED;
my @frequent_warnings = (sort { $WARNING_SAMPLES{$b} <=> $WARNING_SAMPLES{$a} || $a cmp $b } keys %WARNING_SAMPLES)[0 .. 9];
for my $warning (grep {defined} @frequent_warnings) {
  printf STDERR "diagnostic\twarning\t%d\t%s\n", $WARNING_SAMPLES{$warning}, $warning =~ s/\s+/ /gr;
}
