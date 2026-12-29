#!/usr/bin/perl
# Vigilia : oracle du Petit Office de la Sainte Vierge selon Divinum Officium, heure par heure (tools/reference).
#
# Ce script est le code de Vigilia, sous licence MPL-2.0 (fichier LICENSE à la racine du dépôt). Il ne lit ni
# n'appelle lui-même Divinum Officium : hours-oracle.pl le fait (avis de la licence MIT en tête de ce fichier).
#
# Usage : celui de hours-oracle.pl, mêmes options, même dossier courant (la racine de la copie) :
#   perl little-office-oracle.pl --from 2035-03-01 --to 2035-03-31 [--hours Laudes,Vespera]
# Lancé par src/liturgy/hours-run.ts, avec PERL_HASH_SEED=0 et PERL_PERTURB_KEYS=0.
#
# POURQUOI UN SCRIPT À PART. Il lance hours-oracle.pl tel quel, avec un seul réglage changé : l'office votif
# ($votive), « C12 » au lieu de « Hodie ». L'empreinte de hours-oracle.pl entre dans la clé de cache de l'oracle des
# heures, long à refaire : y ajouter une option le périmerait. Ici, les deux empreintes entrent dans la clé.
#
# COMMENT. $main::votive est liée (tie) à une valeur qui ne change pas : hours-oracle.pl la pose, la garde dans son
# image et la remet avant chaque heure, sans effet. Divinum Officium ne la change jamais pour l'office : precedence ne
# l'écrit que pour la messe (horascommon.pl, l. 1988). Une autre valeur que ces deux-là arrête le script.
#
# « C12 » est la valeur du menu de Divinum Officium (web/www/horas/horas.dialog, [votives]). precedence choisit
# ensuite le formulaire : C12, C12A, C12N ou C12Q (horascommon.pl, l. 1879-1895).
use strict;
use warnings;
use utf8;

{

  package VigiliaFixedVotive;
  use constant {VOTIVE => 'C12', OFFICE_OF_THE_DAY => 'Hodie'};
  sub TIESCALAR { my ($class) = @_; my $value = VOTIVE; return bless \$value, $class }
  sub FETCH { return ${$_[0]} }

  sub STORE {
    my ($self, $value) = @_;
    return if defined $value && ($value eq $$self || $value eq OFFICE_OF_THE_DAY);
    die 'little-office-oracle.pl : office votif « ' . ($value // 'indéfini') . " » imprévu.\n";
  }
}

tie our $votive, 'VigiliaFixedVotive';

my $script = __FILE__ =~ s/little-office-oracle\.pl\z/hours-oracle.pl/r;
binmode STDERR, ':raw:encoding(UTF-8)';
die "little-office-oracle.pl : $script absent.\n" unless -f $script;

# Chemin absolu : « do » chercherait sinon dans @INC.
require File::Spec;
do(File::Spec->rel2abs($script));
die $@ if $@;
