#!/usr/bin/perl
# Vigilia : oracle des heures de l'office de Divinum Officium, heure par heure (tools/reference).
#
# Ce script est le code de Vigilia, sous licence MPL-2.0 (fichier LICENSE à la racine du dépôt).
# Il charge et appelle le code de Divinum Officium (web/cgi-bin/DivinumOfficium/, web/cgi-bin/horas/),
# sous licence MIT, Copyright (c) 2026 Divinum Officium. Ce code est lu dans la copie
# .cache/divinum-officium, au commit épinglé ; il n'est pas recopié ici. Le script reproduit en
# revanche, sous cette licence MIT, la logique de quelques passages, pour observer ou pour enchaîner :
#   - la liste des fichiers que charge officium.pl (l. 75-87) et l'ordre de ses étapes : precedence,
#     setsecondcol, puis load_languages_data ;
#   - horas (horas.pl, l. 28-94) sans l'impression ; la boucle de print_content (webdia.pl, l. 1024-1043)
#     et les deux passes de setcell sur les « Allelúia » ;
#   - le test de specials (specials.pl, l. 37-38) sur la section « Special <Heure> » du gagnant ;
#   - les réglages de web/www/horas/horas.setup (l. 2-24 et 34).
# Avis complet de la licence MIT : THIRD_PARTY_LICENSES.md. Documentation : tools/reference/README.md,
# « Oracle des heures ». Modèle : perl/liturgy-oracle.pl, que ce script ne touche pas (il entre dans la clé
# de cache de l'oracle de la messe).
#
# Usage, avec pour dossier courant la racine de la copie de Divinum Officium :
#   perl hours-oracle.pl --from 2026-10-01 --to 2026-10-31 [--hours Laudes,Vespera]
# Lancé par src/liturgy/hours-run.ts, avec PERL_HASH_SEED=0 et PERL_PERTURB_KEYS=0.
#
# Réglages : « Rubrics 1960 - 1960 », latin des deux côtés, langue de repli « English », diocèse
# « Generale », office du jour ($votive = 'Hodie'), récitant seul ($priest = 0), tout développé
# ($expand = 'tota').
#
# État neuf pour chaque heure, comme un processus CGI neuf :
#   - variables de main:: remises à leur image d'avant le premier calcul ;
#   - cache de setupstring vidé : il garde des sections déjà jugées, dont les conditions dépendent du jour et
#     de l'heure (Complies du 26 décembre 2026 : antienne finale fausse sans cela) ;
#   - load_languages_data relancé après precedence : Prayers.txt et Rubricae.txt ont des conditions ;
#   - preces.pl relu si l'heure d'avant a compté les prières dominicales de Prime (« state $precdomfer »,
#     l. 92-95).
# Deux caches restent, sans effet sur les textes : les lignes brutes des fichiers (do_read) et la liste des
# couches d'un fichier (setupstring_layers, qui interroge le disque). Ils ne dépendent ni du jour ni de l'heure.
#
# GABARITS. getordinarium (horas.pl, l. 587-610) lit web/www/horas/Ordinarium/<Heure>.txt (Minor pour Tierce, Sexte
# et None) : l'ordre des parties et les lignes fixes. Sans gabarit, le script s'arrête. Le gabarit décide aussi
# de fonctions appelées, donc de « content » : sans « #Preces Feriales » à Tierce, pas de prières, et l'oraison
# garde son « &Dominus_vobiscum » (« $precesferiales » : specials.pl, puis orationes.pl, l. 192-206).
#
# PARTIES HORS DU GABARIT. specials en ajoute : prélude, litanies, conclusion propre. « content » les donne. Toute
# ligne d'une heure sans section « Special » doit venir du gabarit, d'une partie de « content », ou de la liste
# fermée @ADDED_LINES ; sinon elle est comptée (« uncovered-lines », 0 attendu).
#
# Sortie standard (UTF-8, JSON::PP, clés triées), champ « schema » = 5 :
#   - définition : {define, text}, le texte d'une empreinte (16 premiers chiffres de son SHA-256), une fois,
#     avant la première ligne qui la cite ;
#   - heure : une ligne par date et par heure :
#       state           état après precedence (gagnant, rang, côté, commun, office concurrent, Écriture…) ;
#       commemorations  mémoires dites (clé de tri de Divinum Officium, origine, texte) ; null si l'oraison
#                       n'est pas dite par « oratio » ;
#       content         ce que rend chaque fonction de Divinum Officium, avant l'affichage ; null : non dit ;
#       sections        l'heure entière, découpée sur ses étiquettes : étiquette, commentaire entre accolades,
#                       texte d'avant l'affichage, texte affiché (unités séparées par une ligne vide), appels
#                       développés.
# Les fonctions de Divinum Officium ne sont enveloppées que pour observer : elles rendent le même résultat.
# Exceptions, sans effet sur les mots : setfont rend « <<texte>> », setcross et setvrbar leur argument.
# Erreur standard : lignes « diagnostic TAB nom TAB valeur ». Le script ne lit que la copie, n'écrit rien.
use strict;
use warnings;
no warnings qw(once);
use utf8;

our (%OPTIONS, $COPY_ROOT, $WARNING_COUNT, %WARNING_SAMPLES, %RAW_LINES, %LAYERS);

# Contexte d'un appel observé, posé par « local » le temps de l'appel.
our ($IS_IN_CANTICLE, $CURRENT_NOCTURN, $CURRENT_LESSON, $RESOLVE_DEPTH) = (0, undef, undef, 0);

my @ALL_HOURS;

BEGIN { @ALL_HOURS = qw(Matutinum Laudes Prima Tertia Sexta Nona Vespera Completorium) }

# Remises à neuf que --skip-reset peut ôter. Pour la preuve des tests seulement : la sortie est alors fausse.
my %RESETS;
BEGIN { %RESETS = map { $_ => 1 } qw(setupstring-cache languages) }

# Lit la ligne de commande : --from, --to, --hours, --skip-reset (une valeur chacune).
sub read_command_line {
  my @arguments = @_;
  my %options = (hours => join(',', @ALL_HOURS), 'skip-reset' => '');
  while (@arguments) {
    my $name = shift @arguments;
    my ($key) = $name =~ /\A--(from|to|hours|skip-reset)\z/ or die "hours-oracle.pl : option inconnue « $name ».\n";
    die "hours-oracle.pl : valeur manquante après $name.\n" unless @arguments;
    $options{$key} = shift @arguments;
  }
  for my $bound (qw(from to)) {
    die "hours-oracle.pl : --$bound AAAA-MM-JJ attendu.\n"
      unless defined $options{$bound} && $options{$bound} =~ /\A\d{4}-\d{2}-\d{2}\z/;
  }
  die "hours-oracle.pl : --from après --to.\n" if $options{from} gt $options{to};
  my %known = map { $_ => 1 } @ALL_HOURS;
  for my $hour (split /,/, $options{hours}, -1) {
    die "hours-oracle.pl : heure inconnue « $hour » (" . join(', ', @ALL_HOURS) . ").\n" unless $known{$hour};
  }
  die "hours-oracle.pl : --skip-reset " . join('|', sort keys %RESETS) . " attendu.\n"
    if $options{'skip-reset'} ne '' && !$RESETS{$options{'skip-reset'}};
  return %options;
}

BEGIN {
  binmode STDERR, ':raw:encoding(UTF-8)';
  %OPTIONS = read_command_line(@ARGV);
  @ARGV = ();
  require Cwd;
  $COPY_ROOT = Cwd::getcwd();
  die "hours-oracle.pl : lancer depuis la racine de la copie de Divinum Officium.\n"
    unless -f "$COPY_ROOT/web/cgi-bin/DivinumOfficium/SetupString.pl";

  # Divinum Officium trouve ses fichiers par $Bin et ses tables par DIRECTORIUM_DATA_PATH : à fixer avant tout
  # chargement (comme liturgy-oracle.pl).
  require FindBin;
  $FindBin::Bin = $FindBin::RealBin = "$COPY_ROOT/web/cgi-bin/horas";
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

# officium.pl a « use POSIX » (l. 14) : getC10readingname (specmatins.pl, l. 724) appelle floor sans paquet.
use POSIX ();
POSIX->import(qw(floor));

binmode STDOUT, ':raw:encoding(UTF-8)';

my $SCHEMA_VERSION = 5;
my %COUNTS = map { $_ => 0 } qw(units error-units definitions unknown-commemoration-sources missing-prayers
  repeated-parts merged-headings html-tags uncovered-lines special-units transfered-calls
  transfered-tempora-return);

# CGI est absent du Perl de Git pour Windows : un objet muet suffit à strictparam.
{

  package VigiliaHoursOracleCgiStub;
  sub new { return bless {}, shift }
  sub param { return undef }
}
$main::q = VigiliaHoursOracleCgiStub->new;

# --- Chargement du code de Divinum Officium : même liste que officium.pl (l. 75-87) ---
require "$FindBin::Bin/$_"
  for qw(../DivinumOfficium/SetupString.pl horascommon.pl ../DivinumOfficium/dialogcommon.pl webdia.pl
  ../DivinumOfficium/setup.pl horas.pl horasscripts.pl specials.pl specmatins.pl monastic.pl altovadum.pl
  horasjs.pl officium_html.pl);
require DivinumOfficium::Main;
require DivinumOfficium::LanguageTextTools;
DivinumOfficium::LanguageTextTools->import(
  qw(prayer rubric prex translate load_languages_data omit_regexp suppress_alleluia
    process_inline_alleluias alleluia_ant ensure_single_alleluia ensure_double_alleluia)
);
DivinumOfficium::Main->import(qw(liturgical_color));

sub load_languages {
  DivinumOfficium::LanguageTextTools::load_languages_data('Latin', 'Latin', 'English', $main::version, 0);
}

# --- Réglages globaux, comme officium.pl après la lecture des options et de horas.setup ---
sub set_global_options {
  $main::version = 'Rubrics 1960 - 1960';
  ($main::lang1, $main::lang2, $main::langfb) = ('Latin', 'Latin', 'English');
  $main::dioecesis = 'Generale';
  $main::votive = 'Hodie';
  ($main::Ck, $main::only, $main::caller, $main::column) = (0, 1, 0, 1);
  ($main::error, $main::debug) = ('', '');
  ($main::priest, $main::building) = (0, 0);
  ($main::expand, $main::expandnum, $main::expandind) = ('tota', '', 0);
  ($main::psalmvar, $main::oldhymns, $main::nonumbers, $main::nofancychars) = (0, 0, 0, 0);
  ($main::noinnumbers, $main::noflexa) = (1, 1);
  ($main::smallblack, $main::redfont, $main::initiale, $main::largefont, $main::smallfont) =
    ('-1', ' italic red', '+2 bold italic red', '+1 bold italic red', '1 red');
  $main::datafolder = 'web/www/horas';
  ($main::comrank, $main::litaniaflag, $main::octavam) = (0, 0, '');
  ($main::missa, $main::officium, $main::testmode, $main::missanumber) = (0, 'officium.pl', 'Proper', '');
  load_languages();
}
set_global_options();

# --- Image des variables de main::, restaurée avant chaque heure (comme liturgy-oracle.pl) ---
my %KEPT_NAMES = map { $_ => 1 }
  qw(ENV INC ARGV ARGVOUT STDIN STDOUT STDERR SIG _ a b 0 setupstring_caches_by_version _dialog _setup
  Bin RealBin Script RealScript Dir q OPTIONS COPY_ROOT WARNING_COUNT WARNING_SAMPLES RAW_LINES LAYERS
  IS_IN_CANTICLE CURRENT_NOCTURN CURRENT_LESSON RESOLVE_DEPTH);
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

# --- Observation des fonctions de Divinum Officium ---
# Ce que l'heure courante a rendu : une entrée par partie (voir read_content).
my (%PARTS, %RAW_PARTS, @OFFICE_RECORDS, $LAST_COMMEMORATED_FILE, $COLLECT_END, @COMMEMORATION_TEXTS);
my ($CURRENT_CALLS, $ARE_SUNDAY_PRECES_COUNTED, @UNCOVERED_HOURS);

sub reset_observations {
  %PARTS = (nocturns => [], absolutions => [], benedictions => [], lessons => [], preces => []);
  %RAW_PARTS = ();
  @OFFICE_RECORDS = ();
  @COMMEMORATION_TEXTS = ();
  ($LAST_COMMEMORATED_FILE, $COLLECT_END, $CURRENT_CALLS) = (undef) x 3;
}
reset_observations();

# Remplace une fonction de main:: par un observateur, qui reçoit l'originale puis ses arguments.
sub observe {
  my ($name, $observer) = @_;
  no strict 'refs';
  no warnings 'redefine';
  my $original = \&{"main::$name"};
  *{"main::$name"} = sub { return $observer->($original, @_) };
}

# Texte d'une partie, sans retour chariot ni blanc de fin ; undef si rien n'est rendu.
sub clean_part {
  my ($text) = @_;
  return undef unless defined $text;
  $text =~ s/\r//g;
  $text =~ s/\s+\z//;
  return $text eq '' ? undef : $text;
}

# Note une partie dite une fois par heure ; une seconde fois est comptée (« repeated-parts »), jamais fondue. Son
# texte brut sert à la retrouver dans ce que rend la fonction qui l'appelle.
sub record_part {
  my ($name, $text) = @_;
  $RAW_PARTS{$name} = $text;
  my $clean = clean_part($text);
  return unless defined $clean;
  $COUNTS{'repeated-parts'}++ if exists $PARTS{$name};
  $PARTS{$name} = $clean;
}

# Appelle une fonction qui pousse ses lignes dans @s, et rend les éléments ajoutés.
sub call_and_take_pushed {
  my ($original, @arguments) = @_;
  my $start = @main::s;
  $original->(@arguments);
  return @main::s[$start .. $#main::s];
}

# Lignes non vides d'éléments de script, jointes.
sub join_lines {
  return join "\n", grep {/\S/} map { split /\n/ } grep {defined} @_;
}

# Matines : invitatoire (dernier élément poussé), nocturnes, absolutions et bénédictions, leçons et répons.
sub observe_matins {
  observe('invitatorium', sub {
    my ($original, @arguments) = @_;
    my @pushed = call_and_take_pushed($original, @arguments);
    record_part('invitatory', $pushed[-1]);
  });
  # nocturn pousse : titre, psalmodie (antetpsalm), saut, verset, réponse, saut (specmatins.pl, l. 205-232).
  observe('nocturn', sub {
    my ($original, @arguments) = @_;
    local $CURRENT_NOCTURN = {};
    my @pushed = call_and_take_pushed($original, @arguments);
    push @{$PARTS{nocturns}},
      {psalmody => $CURRENT_NOCTURN->{psalmody}, versicle => clean_part(join_lines(@pushed[-3, -2]))};
  });
  # lectiones pousse « Absolutio. … » et « Benedictio. … » (l. 666-704).
  observe('lectiones', sub {
    my ($original, @arguments) = @_;
    for my $element (grep {defined} call_and_take_pushed($original, @arguments)) {
      push @{$PARTS{absolutions}}, clean_part($1) if $element =~ /\AAbsolutio\.\s*(.*)\z/s;
      push @{$PARTS{benedictions}}, clean_part($1) if $element =~ /\ABenedictio\.\s*(.*)\z/s;
    }
  });
  # format_lectio reçoit la leçon et le répons choisis (l. 1405). get_absolutio_et_benedictiones l'appelle aussi,
  # par lectio, pour regarder la neuvième leçon : seul un appel « &lectio(n) » du script est noté.
  observe('format_lectio', sub {
    my ($original, @arguments) = @_;
    my $text = $original->(@arguments);
    if (defined $CURRENT_LESSON) {
      my (undef, undef, $lesson, $responsory) = @arguments;
      push @{$PARTS{lessons}}, {
        number => $CURRENT_LESSON,
        lesson => clean_part($lesson),
        responsory => clean_part($responsory),
        hasTeDeum => ($text =~ /^\&teDeum\s*$/m ? JSON::PP::true : JSON::PP::false),
      };
    }
    return $text;
  });
}

# Psalmodie : ce qu'antetpsalm pousse (« Ant. … », « &psalm(n) »). Celle d'un nocturne ou d'un cantique va avec eux.
sub observe_psalmody {
  observe('antetpsalm', sub {
    my ($original, @arguments) = @_;
    my $text = join_lines(call_and_take_pushed($original, @arguments));
    if (defined $CURRENT_NOCTURN) { $CURRENT_NOCTURN->{psalmody} = clean_part($text) }
    elsif (!$IS_IN_CANTICLE) { record_part('psalmody', $text) }
  });
  # canticum pousse le titre, puis la psalmodie du cantique.
  observe('canticum', sub {
    my ($original, @arguments) = @_;
    local $IS_IN_CANTICLE = 1;
    my (undef, @pushed) = call_and_take_pushed($original, @arguments);
    record_part('canticle', join_lines(@pushed));
  });
}

# Capitule, répons bref, hymne, verset, prières, leçon brève, martyrologe : textes rendus par leurs fonctions.
sub observe_chapter_and_hymn {
  observe('capitulum_major', sub {
    my ($original, @arguments) = @_;
    my $text = $original->(@arguments);
    record_part('chapter', $text);
    return $text;
  });
  observe('minor_reponsory', sub {
    my ($original, @arguments) = @_;
    my $text = $original->(@arguments);
    record_part('shortResponsory', $text);
    return $text;
  });
  # capitulum_minor rend « capitule \n_\n répons » (capitulis.pl, fin de la fonction).
  observe('capitulum_minor', sub {
    my ($original, @arguments) = @_;
    my $text = $original->(@arguments);
    record_part('chapter', remove_suffix($text, "\n_\n" . ($RAW_PARTS{shortResponsory} // '')));
    return $text;
  });
  # capitulum_prima rend « capitule \n$Deo gratias\n_\n répons ».
  observe('capitulum_prima', sub {
    my ($original, @arguments) = @_;
    my $text = $original->(@arguments);
    my ($chapter, $responsory) = $text =~ /\A(.*?\$Deo gratias)\n_\n(.*)\z/s
      or die "hours-oracle.pl : capitule de Prime sans « \$Deo gratias ».\n";
    record_part('chapter', $chapter);
    record_part('shortResponsory', $responsory);
    return $text;
  });
  observe('getantvers', sub {
    my ($original, @arguments) = @_;
    my @result = $original->(@arguments);
    record_part('versicle', $result[0]) if $arguments[0] eq 'Versum';
    return @result;
  });
  # gethymn rend « titre \n hymne », puis « _\n verset » aux grandes heures (hymni.pl).
  observe('gethymn', sub {
    my ($original, @arguments) = @_;
    my $text = $original->(@arguments);
    my $hymn = $text =~ s/\A(?:_\n)?[!#]?[^\n]*\n//r;
    $hymn = remove_suffix($hymn, "_\n$RAW_PARTS{versicle}") if defined $RAW_PARTS{versicle};
    record_part('hymn', $hymn);
    return $text;
  });
}

sub observe_preces {
  observe('getpreces', sub {
    my ($original, @arguments) = @_;
    $ARE_SUNDAY_PRECES_COUNTED = 1 if $arguments[0] eq 'Prima' && $arguments[2];
    my $text = $original->(@arguments);
    my $clean = clean_part($text);
    push @{$PARTS{preces}}, $clean if defined $clean;
    return $text;
  });
}

sub observe_other_parts {
  observe_preces();
  observe('lectio_brevis_prima', sub {
    my ($original, @arguments) = @_;
    my @result = $original->(@arguments);
    record_part('shortLesson', $result[0]);
    return @result;
  });
  observe('martyrologium', sub {
    my ($original, @arguments) = @_;
    my $text = $original->(@arguments);
    record_part('martyrology', $text);
    return $text;
  });
}

sub remove_suffix {
  my ($text, $suffix) = @_;
  my $end = length($text) - length($suffix);
  return $end >= 0 && substr($text, $end) eq $suffix ? substr($text, 0, $end) : $text;
}

# Oraison : oratio pousse le titre, l'oraison du jour, puis, pour chaque mémoire, « _ » et son texte (rendu par
# delconclusio, orationes.pl, fin d'oratio), enfin la conclusion commune ôtée aux mémoires.
sub observe_collect {
  observe('oratio', sub {
    my ($original, @arguments) = @_;
    my @pushed = call_and_take_pushed($original, @arguments);
    my $end = defined $COLLECT_END ? $COLLECT_END - @main::s + @pushed : scalar @pushed;
    my @collect = @pushed[1 .. $end - 1];
    pop @collect while @collect && (!defined $collect[-1] || $collect[-1] =~ /\A[_\s]*\z/) && defined $COLLECT_END;
    record_part('collect', join_lines(@collect));
    my ($last) = grep { defined $COLLECT_END && ($pushed[$_] // '') eq ($COMMEMORATION_TEXTS[-1] // '') }
      reverse $end .. $#pushed;
    record_part('commonConclusion', join_lines(@pushed[$last + 1 .. $#pushed])) if defined $last;
    $PARTS{commemorations} = read_office_commemorations();
  });
  observe('delconclusio', sub {
    my ($original, @arguments) = @_;
    $COLLECT_END = @main::s unless defined $COLLECT_END;
    my @result = $original->(@arguments);
    push @COMMEMORATION_TEXTS, $result[0];
    return @result;
  });
}

# Fichier lu pour une mémoire : getcommemoratio, vigilia_commemoratio et getrefs (comme liturgy-oracle.pl).
sub observe_commemoration_sources {
  observe('getcommemoratio', sub {
    my ($original, @arguments) = @_;
    my $text = $original->(@arguments);
    $LAST_COMMEMORATED_FILE = $arguments[0];
    push @OFFICE_RECORDS, {kind => 'getcommemoratio', file => $arguments[0], text => $text} if $text;
    return $text;
  });
  observe('vigilia_commemoratio', sub {
    my ($original, @arguments) = @_;
    my $text = $original->(@arguments);
    push @OFFICE_RECORDS, {kind => 'vigilia', file => $arguments[0], text => $text} if $text;
    return $text;
  });
  observe('getrefs', sub {
    my ($original, @arguments) = @_;
    my $text = $original->(@arguments);
    my $file = defined $LAST_COMMEMORATED_FILE ? $LAST_COMMEMORATED_FILE : '(winner)';
    push @OFFICE_RECORDS, {kind => 'getrefs', file => $file, text => $text} if $text;
    return $text;
  });
}

# transfered (Directorium.pm, l. 233-290) : même contrôle que liturgy-oracle.pl (ADR 0008, section 8.9).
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

# Développement des appels « & » et « $ » par l'affichage. Seuls ceux du script (premier niveau de resolve_refs) sont
# notés ; ceux que cite un texte développé sont dans le texte affiché.
sub observe_display {
  observe('resolve_refs', sub {
    my ($original, @arguments) = @_;
    local $RESOLVE_DEPTH = $RESOLVE_DEPTH + 1;
    return $original->(@arguments);
  });
  observe('expand', sub {
    my ($original, @arguments) = @_;
    my $call = $arguments[0] =~ s/\A\s+|\s+\z//gr;
    return $original->(@arguments) if $call !~ /\A[\$\&]/;
    local $CURRENT_LESSON = $call =~ /\A\&lectio\((\d+)\)\z/ ? 0 + $1 : undef;
    my $text = $original->(@arguments);
    # Prière absente de Prayers.txt : prayer rend son nom (LanguageTextTools.pm, l. 152-167).
    $COUNTS{'missing-prayers'}++ if !defined $text || $call eq "\$$text";
    push @$CURRENT_CALLS, {call => $call, text => $text} if $RESOLVE_DEPTH == 1 && defined $CURRENT_CALLS;
    return $text;
  });
}

# Marques d'affichage neutres, comme liturgy-oracle.pl --ordinary.
sub neutralize_display_marks {
  no strict 'refs';
  no warnings 'redefine';
  *main::setfont = sub { my (undef, $text) = @_; return defined $text && $text ne '' ? "<<$text>>" : '' };
  *main::setcross = sub { return $_[0] };
  *main::setvrbar = sub { return $_[0] };
}

# Caches sans effet sur les textes : ni les lignes brutes d'un fichier, ni la liste de ses couches ne dépendent du
# jour ou de l'heure. Les prototypes de Divinum Officium sont gardés.
sub cache_file_access {
  no strict 'refs';
  no warnings 'redefine';
  my ($read, $layers) = (\&main::do_read, \&main::setupstring_layers);
  *main::do_read = sub ($) {
    my ($file) = @_;
    $RAW_LINES{$file} ||= [$read->($file)];
    return @{$RAW_LINES{$file}};
  };
  *main::setupstring_layers = sub ($$) {
    my ($language, $name) = @_;
    return @{$LAYERS{"$language\0$name\0$main::datafolder"} ||= [$layers->($language, $name)]};
  };
}

# Prières dominicales de Prime : « state $precdomfer » compte d'une heure à l'autre. Relire le fichier donne une
# fonction neuve, comme un processus neuf ; ses deux autres fonctions n'ont pas d'état.
sub reload_preces {
  no warnings 'redefine';
  my $path = "$FindBin::Bin/specials/preces.pl";
  defined(do $path) or die "hours-oracle.pl : $path illisible (" . ($@ || $!) . ").\n";
  observe_preces();
  $ARE_SUNDAY_PRECES_COUNTED = 0;
}

watch_transfered();
observe_matins();
observe_psalmody();
observe_chapter_and_hymn();
observe_other_parts();
observe_collect();
observe_commemoration_sources();
observe_display();
neutralize_display_marks();
cache_file_access();

# --- Utilitaires ---
sub clean {
  my ($text) = @_;
  return undef unless defined $text;
  $text =~ s/\r//g;
  $text =~ s/\s+\z//;
  return $text;
}

# Chaîne vide ou absente : null.
sub present {
  my ($text) = @_;
  my $clean = clean(defined $text ? "$text" : undef);
  return defined $clean && $clean ne '' ? $clean : undef;
}

sub present_number {
  my ($value) = @_;
  return defined $value && $value =~ /\A\d+\z/ ? 0 + $value : undef;
}

sub lines_of {
  my ($text) = @_;
  return [] unless defined $text;
  return [grep {/\S/} map { s/\s+\z//r } split /\n/, $text];
}

sub iso_to_month_day_year {
  my ($iso) = @_;
  my ($year, $month, $day) = $iso =~ /\A(\d{4})-(\d{2})-(\d{2})\z/ or die "hours-oracle.pl : date invalide « $iso ».\n";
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

my $JSON = JSON::PP->new->canonical(1);
my %DEFINED_TEXTS;

# Empreinte d'un texte ; une ligne de définition donne le texte la première fois. undef reste undef (null).
sub define_text {
  my ($text) = @_;
  return undef unless defined $text;
  my $fingerprint = substr(Digest::SHA::sha256_hex(Encode::encode('UTF-8', $text)), 0, 16);
  if (!$DEFINED_TEXTS{$fingerprint}++) {
    $COUNTS{definitions}++;
    print $JSON->encode({schema => $SCHEMA_VERSION, define => $fingerprint, text => $text}), "\n";
  }
  return $fingerprint;
}

# --- Mémoires ---

sub first_title_line {
  my ($text) = @_;
  return undef unless defined $text;
  for my $line (split /\n/, $text) {
    return $1 if $line =~ /\A\s*!+\s*(.*?)\s*\z/;
  }
  return undef;
}

# Origine d'une mémoire de %cc : texte rendu tel quel par une fonction notée, sinon titre trouvé dans un texte
# rendu par getrefs (texte inclus dans un office). Même méthode que liturgy-oracle.pl.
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

# Mémoires dites, dans l'ordre d'oratio : clés de %cc à partir de 900, triées en chaînes.
sub read_office_commemorations {
  my @keys = grep { $_ >= 900 } sort keys %main::cc;
  die 'hours-oracle.pl : ' . @keys . ' mémoire(s) triées, ' . @COMMEMORATION_TEXTS . " dites.\n"
    if @keys != @COMMEMORATION_TEXTS;
  my @commemorations;
  for my $index (0 .. $#keys) {
    my $source = find_office_commemoration_source($main::cc{$keys[$index]});
    $COUNTS{'unknown-commemoration-sources'}++ unless defined $source;
    push @commemorations, {
      key => "$keys[$index]",
      source => defined $source ? $source : '?',
      text => clean_part($COMMEMORATION_TEXTS[$index]),
    };
  }
  return \@commemorations;
}

# --- Calcul d'une heure ---

# État neuf, puis les étapes d'officium.pl. L'heure s'appelle « Vesperae » jusqu'à horas (horas.pl, l. 30).
sub prepare_hour {
  my ($iso, $hour) = @_;
  my ($month, $day, $year) = iso_to_month_day_year($iso);
  restore_snapshot();
  reload_preces() if $ARE_SUNDAY_PRECES_COUNTED;
  %main::setupstring_caches_by_version = () unless $OPTIONS{'skip-reset'} eq 'setupstring-cache';
  $main::hora = $hour eq 'Vespera' ? 'Vesperae' : $hour;
  ($main::error, $main::buildscript) = ('', '');
  main::precedence("$month-$day-$year");
  main::setsecondcol();
  ($main::psalmnum1, $main::psalmnum2) = (0, 0);
  load_languages() unless $OPTIONS{'skip-reset'} eq 'languages';
  $main::hora = $hour;
  $main::column = 1;
  reset_observations();
}

# Clé du temporal, formée comme $tday d'occurrence (horascommon.pl, l. 136), sans « Tempora/ ».
sub describe_temporal_key {
  my $week = defined $main::dayname[0] ? $main::dayname[0] : '';
  return $week =~ /Nat/i ? $week : "$week-$main::dayofweek";
}

# État après precedence, avant specials (qui change $rule). « side » : 1, Ires Vêpres ; 3, IIes ; 2 hors de Vêpres et
# de Complies. « concurrent » : l'autre office de la concurrence, dont « concurrentSide » dit le côté.
# « commemorated » : office en occurrence (leçons, prières) ; « laudesScheme » : 1 ou 2. « color » : couleur
# d'affichage tirée du titre (Main.pm, l. 26-58). « monthWeek » : $monthday, la semaine du mois d'août à décembre que
# le dernier appel d'officestring a posée (SetupString.pl, l. 885) ; il change les conditions des textes (l. 171).
sub read_state {
  my ($title, $class_label) = split /\s*~\s*/, main::setheadline(), 2;
  return {
    winner => present($main::winner),
    rank => present($main::rank),
    rankLine => present($main::winner{Rank}),
    title => present($title),
    classLabel => present($class_label),
    color => DivinumOfficium::Main::liturgical_color(defined $title ? $title : ''),
    commune => present($main::commune),
    communeType => present($main::communetype),
    week => present($main::dayname[0]),
    temporal => describe_temporal_key(),
    dayOfWeek => 0 + $main::dayofweek,
    monthWeek => present($main::monthday),
    side => present_number($main::vespera),
    concurrent => present($main::cwinner),
    concurrentSide => present_number($main::cvespera),
    commemorated => present($main::commemoratio),
    scripture => present($main::scriptura),
    laudesScheme => present_number($main::laudes),
    duplex => present_number($main::duplex),
    rule => lines_of($main::rule),
  };
}

# Le gagnant a-t-il une section « Special <Heure> », qui remplace tout le gabarit ? Test de specials (l. 37-38).
sub is_special_hour {
  my $side = $main::hora eq 'Laudes' ? ' 2' : $main::hora eq 'Vespera' ? " $main::vespera" : '';
  return exists $main::winner{"Special $main::hora$side"} ? 1 : 0;
}

# Élément de script qui suit une étiquette : partie que specials pousse sans passer par une fonction.
sub find_element_after_heading {
  my ($script, $pattern) = @_;
  my ($index) = grep { defined $script->[$_] && $script->[$_] =~ $pattern } 0 .. $#$script;
  return defined $index && $index < $#$script ? $script->[$index + 1] : undef;
}

# Gabarit d'une heure, conditions de 1960 appliquées. getordinarium met « #Prelude » en tête, même sans fichier.
sub read_template {
  my ($hour) = @_;
  my @template = main::getordinarium('Latin', $hour);
  die "gabarit absent ou vide : $main::error\n" unless grep {/\S/} @template[2 .. $#template];
  return @template;
}

# Lignes utiles d'éléments de script : ni ligne vide, ni étiquette.
sub list_script_lines {
  return grep { $_ ne '' && !/\A#/ } map { s/\A\s+|\s+\z//gr } map { split /\n/ } grep {defined} @_;
}

# Textes d'une valeur de %PARTS : chaîne, liste ou table.
sub list_part_texts {
  my ($value) = @_;
  return map { list_part_texts($_) } @$value if ref $value eq 'ARRAY';
  return map { list_part_texts($_) } values %$value if ref $value eq 'HASH';
  return defined $value && !ref $value ? ($value) : ();
}

# Parties que specials pousse lui-même : verset à la place du capitule, leçon brève de Complies ; et, hors du
# gabarit, le prélude (avant la première étiquette), les litanies (« $litaniaflag », specials.pl, l. 356-377), la
# conclusion propre d'un office ou celle qui annonce l'office des défunts (l. 379-409).
sub record_inline_parts {
  my ($template, $script) = @_;
  my $in_loco = '#' . main::translate('Versus in loco', 'Latin');
  record_part('versicleInPlaceOfChapter', find_element_after_heading($script, qr/\A\Q$in_loco\E/));
  record_part('shortLesson', find_element_after_heading($script, qr/\A\s*#Lectio brevis/i))
    if $main::hora eq 'Completorium';
  my ($first) = grep { defined && /\S/ } @$script;
  record_part('prelude', $first) if $first !~ /\A\s*#/;
  if ($main::litaniaflag) {
    my ($start) = grep { ($script->[$_] // '') =~ /\A\s*#Litani/ } 0 .. $#$script;
    record_part('litany', join_lines(@$script[$start .. $#$script]) =~ s/\A[^\n]*\n//r);
    return;
  }
  my $conclusion = find_element_after_heading($script, qr/\A\s*#Conclusio/);
  my %is_fixed = map { $_ => 1 } list_script_lines(@$template);
  record_part('ownConclusion', $conclusion) if grep { !$is_fixed{$_} } list_script_lines($conclusion);
}

# Lignes que Divinum Officium ajoute au gabarit et que « content » ne donne pas. Liste fermée.
my @ADDED_LINES = (
  qr/\A_\z/,                                        # séparation
  qr/\A!Hymnus\z/,                                  # titre de l'hymne (hymni.pl)
  qr/\A!(?:Ad Nocturnum|Nocturnus I{1,3})\z/,       # titre d'un nocturne (specmatins.pl, l. 205-232)
  qr/\A\$(?:rubrica Pater secreto|Pater noster Et|Pater totum secreto|Amen)\z/,    # leçons (l. 666-704)
  qr/\A\&lectio\(\d\)\z/,                           # leçon, notée à son affichage
  qr/\A\$Pretiosa\z/,                               # après le martyrologe (specials.pl)
  qr/\A(?:\$ant [\w ]+|\&Divinum_auxilium)\z/,      # antienne finale (specials.pl)
  qr/\A(?:\$Domine exaudi|\&Benedicamus_Domino)\z/, # avant les litanies (specials.pl, l. 367)
);

# Compte les lignes de l'heure qui ne viennent ni du gabarit, ni d'une partie notée, ni de @ADDED_LINES : une partie
# que rien ne comparerait. « Jube, domne » est dit avant chaque bénédiction ; absolutions et bénédictions sont
# notées sans leur titre.
sub count_uncovered_lines {
  my ($place, $template, $script) = @_;
  my @known_texts = (@$template, list_part_texts(\%PARTS), main::prayer('Jube domne', 'Latin'));
  my %is_known = map { $_ => 1 } list_script_lines(@known_texts);
  for my $line (list_script_lines(@$script)) {
    next if $is_known{$line} || $is_known{$line =~ s/\A(?:Absolutio|Benedictio)\.\s*//r};
    next if grep { $line =~ $_ } @ADDED_LINES;
    $COUNTS{'uncovered-lines'}++;
    push @UNCOVERED_HOURS, $place unless @UNCOVERED_HOURS && $UNCOVERED_HOURS[-1] eq $place;
  }
}

# Sections du script : étiquette, commentaire entre accolades (setcomment, specials.pl, l. 415-440), lignes.
sub split_sections {
  my ($script) = @_;
  my @sections;
  for my $line (map { defined $_ ? split(/\n/, $_ =~ s/\r//gr, -1) : '' } @$script) {
    if ($line =~ /\A\s*#(.*?)\s*\z/) {
      my ($label, $comment) = $1 =~ /\A(.*?)\s*(?:\{(.*)\})?\s*\z/s;
      push @sections, {label => $label, comment => present($comment), lines => [], units => [], calls => []};
      next;
    }
    push @sections, {label => '', comment => undef, lines => [], units => [], calls => []} unless @sections;
    push @{$sections[-1]{lines}}, $line;
  }
  return \@sections;
}

# Texte affiché sans HTML : resolve_refs (horas.pl, l. 189 et 206) n'emploie que « <br/> », avant chaque saut de ligne,
# et « <span> » autour des mots en noir d'une rubrique. Une autre balise est comptée (« html-tags »).
sub remove_html {
  my ($text) = @_;
  $text =~ s{<br/>|</?span[^<>]*>}{}g;
  $COUNTS{'html-tags'}++ while $text =~ m{(?<!<)</?[A-Za-z][^<>]*>}g;
  return $text;
}

# Donne à chaque section ses unités affichées et ses appels, comme print_content et setcell (webdia.pl), sans HTML
# ni orthographe (spell_var). Une unité s'ouvre d'ordinaire sur l'étiquette de sa section ; une étiquette au milieu
# d'une unité est comptée (« merged-headings »).
sub display_units {
  my ($script, $sections) = @_;
  my ($index, $section) = (0, -1);
  while ($index < @$script) {
    (my $text, $index) = main::getunit($script, $index);
    my @headings = map { $_ // '' } grep { ($_ // '') =~ /\A\s*#/ } split /\n/, $text // '';
    my $is_opening = ($text // '') =~ /\A\s*#/;
    $COUNTS{'merged-headings'} += @headings - $is_opening;
    $section++ if $is_opening || $section < 0;
    my $owner = $sections->[$section];
    $section += @headings - $is_opening;
    next unless $text && $text !~ /\A[_\s]+\z/;
    $CURRENT_CALLS = $owner->{calls};
    $text = main::resolve_refs($text, 'Latin');
    $CURRENT_CALLS = undef;
    main::process_inline_alleluias(\$text, 'Latin', $main::dayname[0] =~ /Pasc/);
    main::suppress_alleluia(\$text, 0)
      if $main::dayname[0] =~ /Quadp|Quad[1-5]|Quad6-[0-5]/i && !main::Septuagesima_vesp();
    $text = remove_html($text =~ s/\r//gr);
    push @{$owner->{units}}, $text if $text =~ /\S/;
  }
}

# Contenu de l'heure : ce que rend chaque fonction. null (ou liste vide) : la fonction n'a pas été appelée, ou n'a
# rien rendu. « finalAntiphon » : texte de l'appel « $ant … » de l'antienne finale.
sub read_content {
  my ($sections) = @_;
  my ($final) = map { $_->{text} } grep { $_->{call} =~ /\A\$ant / } map { @{$_->{calls}} }
    grep { $_->{label} =~ /\AAntiphona finalis/i } @$sections;
  my %content = map { $_ => define_text($PARTS{$_}) } qw(prelude invitatory hymn versicle psalmody
    chapter versicleInPlaceOfChapter shortResponsory canticle collect commonConclusion martyrology shortLesson litany
    ownConclusion);
  $content{finalAntiphon} = define_text(clean_part($final));
  $content{$_} = [map { define_text($_) } @{$PARTS{$_}}] for qw(absolutions benedictions preces);
  $content{nocturns} = [
    map { {psalmody => define_text($_->{psalmody}), versicle => define_text($_->{versicle})} } @{$PARTS{nocturns}}
  ];
  $content{lessons} = [
    map { {%$_, lesson => define_text($_->{lesson}), responsory => define_text($_->{responsory})} } @{$PARTS{lessons}}
  ];
  return \%content;
}

sub describe_section {
  my ($section) = @_;
  return {
    label => $section->{label},
    comment => $section->{comment},
    script => define_text(clean_part(join("\n", @{$section->{lines}}))),
    display => define_text(clean_part(join("\n\n", map {clean($_)} @{$section->{units}}))),
    calls => [map { {call => $_->{call}, text => define_text(clean($_->{text} // ''))} } @{$section->{calls}}],
  };
}

sub print_hour {
  my ($iso, $hour) = @_;
  prepare_hour($iso, $hour);
  my %unit = (schema => $SCHEMA_VERSION, date => $iso, hour => $hour, state => read_state());
  $unit{isSpecial} = is_special_hour() ? JSON::PP::true : JSON::PP::false;
  my @template = read_template($hour);
  my @script = main::specials(\@template, 'Latin');
  if (!$unit{isSpecial}) {
    record_inline_parts(\@template, \@script);
    count_uncovered_lines("$iso, $hour", \@template, \@script);
  }
  my $sections = split_sections(\@script);
  display_units(\@script, $sections);
  $unit{commemorations} =
    $PARTS{commemorations} && [map { {%$_, text => define_text($_->{text})} } @{$PARTS{commemorations}}];
  $unit{content} = read_content($sections);
  $unit{sections} = [map { describe_section($_) } @$sections];
  $unit{error} = present($main::error);
  $COUNTS{units}++;
  $COUNTS{'error-units'}++ if defined $unit{error};
  $COUNTS{'special-units'}++ if $unit{isSpecial};
  print $JSON->encode(\%unit), "\n";
}

# --- Boucle principale ---
my @DATES = list_dates($OPTIONS{from}, $OPTIONS{to});
my @HOURS = split /,/, $OPTIONS{hours};
my $STARTED_AT = Time::HiRes::time();
for my $iso (@DATES) {
  for my $hour (@HOURS) {
    eval { print_hour($iso, $hour); 1 } or die "hours-oracle.pl : $iso, $hour : $@";
  }
}
my $ELAPSED = Time::HiRes::time() - $STARTED_AT;

printf STDERR "diagnostic\tmode\thours\n";
printf STDERR "diagnostic\tperl-version\t%s\n", $^V;
printf STDERR "diagnostic\tdates\t%d\n", scalar @DATES;
printf STDERR "diagnostic\t%s\t%d\n", $_, $COUNTS{$_} for sort keys %COUNTS;
printf STDERR "diagnostic\tuncovered-hours\t%s\n", join(' ; ', grep {defined} @UNCOVERED_HOURS[0 .. 9])
  if @UNCOVERED_HOURS;
printf STDERR "diagnostic\twarning-count\t%d\n", $WARNING_COUNT;
printf STDERR "diagnostic\tseconds\t%.1f\n", $ELAPSED;
my @frequent_warnings = (sort { $WARNING_SAMPLES{$b} <=> $WARNING_SAMPLES{$a} || $a cmp $b } keys %WARNING_SAMPLES)[0 .. 9];
for my $warning (grep {defined} @frequent_warnings) {
  printf STDERR "diagnostic\twarning\t%d\t%s\n", $WARNING_SAMPLES{$warning}, $warning =~ s/\s+/ /gr;
}
