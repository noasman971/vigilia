#!/bin/bash
#
# Vérifie l'environnement de développement de Vigilia sous macOS.
#
# Lecture seule : le script n'installe rien et ne modifie aucun réglage.
# Pour chaque outil, il affiche ✓ (prêt) ou ✗ (absent ou trop ancien),
# avec la commande à lancer soi-même pour corriger.
#
# Requis : Node.js 22.13 ou plus, npm, Git, Perl, Xcode et un simulateur iPhone.
# Facultatif : GitHub CLI et sa connexion ; dépôt hors d'un dossier synchronisé.
#
# Seul effet de bord : lister les simulateurs peut démarrer un service de Xcode
# (CoreSimulator). Aucun simulateur n'est démarré.
#
# Aucun jeton ni nom de compte n'est affiché. Le dossier personnel est abrégé en « ~ ».
#
# Code de sortie : 0 si tous les outils requis sont prêts, 1 sinon.
#
# Usage : bash scripts/setup-mac.sh
#
# Compatible avec bash 3.2, celui de macOS : ni tableau associatif, ni « ${x,,} ».

set -u

# Version minimale de Node.js : celle du champ « engines » de package.json.
readonly MINIMUM_NODE_VERSION='22.13.0'
# Version minimale de Xcode : celle de React Native 0.88
# (« min_xcode_version_supported », node_modules/react-native/scripts/cocoapods/helpers.rb).
readonly MINIMUM_XCODE_VERSION='16.1'
# Délai maximal d'une commande externe : « gh auth status » interroge le réseau.
readonly COMMAND_TIMEOUT_IN_SECONDS=30
# Emplacement habituel de Xcode, proposé si un autre dossier est sélectionné.
readonly DEFAULT_XCODE_DEVELOPER_DIRECTORY='/Applications/Xcode.app/Contents/Developer'

REPOSITORY_PATH="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"
readonly REPOSITORY_PATH

missing_required_count=0
optional_issue_count=0
# Groupe en cours (« GitHub », « dépôt »), et groupes qui ont un point facultatif à voir.
current_group_name=''
optional_issue_group_names=''

# ---------------------------------------------------------------------------
# Affichage
# ---------------------------------------------------------------------------

# Couleurs seulement dans un terminal, et si NO_COLOR n'est pas défini.
if [ -t 1 ] && [ -z "${NO_COLOR:-}" ]; then
  readonly RED=$'\033[31m' GREEN=$'\033[32m' YELLOW=$'\033[33m' CYAN=$'\033[36m' GRAY=$'\033[90m' RESET=$'\033[0m'
else
  readonly RED='' GREEN='' YELLOW='' CYAN='' GRAY='' RESET=''
fi

# Affiche le titre d'une section. $2 : nom court repris dans le bilan (sections facultatives).
print_section_title() {
  printf '\n%s\n' "$1"
  current_group_name="${2:-}"
}

print_success() {
  printf '  %s✓%s %s\n' "$GREEN" "$RESET" "$1"
}

print_suggestion() {
  if [ -n "$1" ]; then
    printf '      %s→ %s%s\n' "$CYAN" "$1" "$RESET"
  fi
}

# Affiche une précision sous le dernier résultat.
print_note() {
  printf '      %s· %s%s\n' "$GRAY" "$1" "$RESET"
}

# Échec d'un outil requis : compte dans le code de sortie. $2 : commande suggérée.
report_missing_required() {
  missing_required_count=$((missing_required_count + 1))
  printf '  %s✗%s %s\n' "$RED" "$RESET" "$1"
  print_suggestion "${2:-}"
}

# Échec facultatif : cité dans le bilan, sans effet sur le code de sortie.
report_optional_issue() {
  optional_issue_count=$((optional_issue_count + 1))
  case ", $optional_issue_group_names, " in
    *", $current_group_name, "*) ;;
    *) optional_issue_group_names="${optional_issue_group_names:+$optional_issue_group_names, }$current_group_name" ;;
  esac
  printf '  %s✗%s %s\n' "$YELLOW" "$RESET" "$1"
  print_suggestion "${2:-}"
}

# Abrège le dossier personnel en « ~ », pour ne pas afficher le nom du compte.
format_display_path() {
  case "$1" in
    "$HOME" | "$HOME"/*) printf '~%s' "${1#"$HOME"}" ;;
    *) printf '%s' "$1" ;;
  esac
}

# ---------------------------------------------------------------------------
# Outils communs
# ---------------------------------------------------------------------------

# Lance une commande avec un délai maximal. macOS n'a pas « timeout » : l'alarme de Perl le remplace.
run_with_timeout() {
  if command -v perl >/dev/null 2>&1; then
    perl -e 'alarm shift; exec { $ARGV[0] } @ARGV or exit 127' "$COMMAND_TIMEOUT_IN_SECONDS" "$@"
  else
    "$@"
  fi
}

# Extrait la première version « 1.2 » ou « 1.2.3 » d'un texte ; rien si le texte n'en a pas.
extract_version() {
  if [[ "$1" =~ ([0-9]+\.[0-9]+(\.[0-9]+)?) ]]; then
    printf '%s' "${BASH_REMATCH[1]}"
  fi
}

# Réussit si la version $1 est supérieure ou égale à la version $2.
is_version_at_least() {
  local -a actual minimum
  local index
  IFS=. read -r -a actual <<<"$1"
  IFS=. read -r -a minimum <<<"$2"
  for index in 0 1 2; do
    if ((10#${actual[index]:-0} > 10#${minimum[index]:-0})); then return 0; fi
    if ((10#${actual[index]:-0} < 10#${minimum[index]:-0})); then return 1; fi
  done
  return 0
}

# Réussit si des outils de développement d'Apple (Xcode ou Command Line Tools) sont sélectionnés.
has_developer_directory() {
  xcode-select -p >/dev/null 2>&1
}

# ---------------------------------------------------------------------------
# Outils requis
# ---------------------------------------------------------------------------

# Version de Node.js fixée par .nvmrc : celle de la CI.
read_pinned_node_version() {
  local pinned_version=''
  if [ -r "$REPOSITORY_PATH/.nvmrc" ]; then
    read -r pinned_version <"$REPOSITORY_PATH/.nvmrc" || true
  fi
  extract_version "$pinned_version"
}

check_node() {
  local pinned_version version suggestion
  pinned_version="$(read_pinned_node_version)"
  suggestion="Installe Node.js ${pinned_version:-22} : https://nodejs.org/download/release/${pinned_version:+v$pinned_version/}"
  if ! command -v node >/dev/null 2>&1; then
    report_missing_required 'Node.js introuvable' "$suggestion"
    return
  fi
  version="$(extract_version "$(run_with_timeout node --version 2>/dev/null)")"
  if [ -z "$version" ]; then
    report_missing_required 'Node.js : version illisible' "$suggestion"
  elif ! is_version_at_least "$version" "$MINIMUM_NODE_VERSION"; then
    report_missing_required "Node.js $version : il faut $MINIMUM_NODE_VERSION ou plus" "$suggestion"
  else
    print_success "Node.js $version ($MINIMUM_NODE_VERSION ou plus)"
    if [ -n "$pinned_version" ] && [ "$version" != "$pinned_version" ]; then
      print_note "La CI utilise Node.js $pinned_version (.nvmrc) : un résultat peut différer."
    fi
  fi
}

check_npm() {
  local version
  local suggestion='npm est livré avec Node.js : réinstalle Node.js'
  if ! command -v npm >/dev/null 2>&1; then
    report_missing_required 'npm introuvable' "$suggestion"
    return
  fi
  version="$(extract_version "$(run_with_timeout npm --version 2>/dev/null)")"
  if [ -z "$version" ]; then
    report_missing_required 'npm : version illisible' "$suggestion"
  else
    print_success "npm $version"
  fi
}

check_git() {
  local git_path version
  local suggestion='xcode-select --install'
  git_path="$(command -v git 2>/dev/null)"
  # Sans outils d'Apple, /usr/bin/git ouvre une fenêtre d'installation : ne pas le lancer.
  if [ -z "$git_path" ] || { [ "$git_path" = '/usr/bin/git' ] && ! has_developer_directory; }; then
    report_missing_required 'Git introuvable' "$suggestion"
    return
  fi
  version="$(extract_version "$(run_with_timeout git --version 2>/dev/null)")"
  if [ -z "$version" ]; then
    report_missing_required 'Git : version illisible' "$suggestion"
  else
    print_success "Git $version"
  fi
}

check_perl() {
  local perl_path version
  perl_path="$(command -v perl 2>/dev/null)"
  if [ -z "$perl_path" ]; then
    report_missing_required 'Perl introuvable' 'Perl est livré avec macOS (/usr/bin/perl) : vérifie le PATH'
    return
  fi
  # $^V vaut par exemple « v5.34.1 ».
  version="$(extract_version "$(run_with_timeout perl -e 'print $^V' 2>/dev/null)")"
  if [ -z "$version" ]; then
    report_missing_required 'Perl : version illisible' 'Perl est livré avec macOS (/usr/bin/perl) : vérifie le PATH'
  else
    print_success "Perl $version : $(format_display_path "$perl_path")"
  fi
}

# Vérifie que Xcode entier est sélectionné, et que son premier lancement est fait.
check_xcode() {
  local developer_directory version
  developer_directory="$(xcode-select -p 2>/dev/null)"
  if [ -z "$developer_directory" ] || [[ "$developer_directory" == */CommandLineTools* ]]; then
    if [ -d "$DEFAULT_XCODE_DEVELOPER_DIRECTORY" ]; then
      report_missing_required 'Xcode est installé, mais pas sélectionné' \
        "sudo xcode-select -s $DEFAULT_XCODE_DEVELOPER_DIRECTORY"
    else
      report_missing_required 'Xcode introuvable (les Command Line Tools ne suffisent pas pour iOS)' \
        "Installe Xcode depuis l'App Store"
    fi
    return 1
  fi
  version="$(extract_version "$(run_with_timeout xcodebuild -version 2>/dev/null)")"
  if [ -z "$version" ]; then
    report_missing_required 'Xcode : version illisible (licence non acceptée ?)' 'sudo xcodebuild -license'
    return 1
  fi
  if ! is_version_at_least "$version" "$MINIMUM_XCODE_VERSION"; then
    report_missing_required "Xcode $version : il faut $MINIMUM_XCODE_VERSION ou plus" "Mets Xcode à jour depuis l'App Store"
    return 1
  fi
  if ! run_with_timeout xcodebuild -checkFirstLaunchStatus >/dev/null 2>&1; then
    report_missing_required "Xcode $version : premier lancement à terminer" 'sudo xcodebuild -runFirstLaunch'
    return 1
  fi
  print_success "Xcode $version ($MINIMUM_XCODE_VERSION ou plus) : $(format_display_path "$developer_directory")"
}

# Compte les iPhone que « simctl » dit disponibles, avec leurs versions d'iOS.
check_iphone_simulator() {
  local devices line runtime=''
  local iphone_count=0 runtimes=''
  if ! devices="$(run_with_timeout xcrun simctl list devices available 2>/dev/null)"; then
    report_missing_required 'Simulateur iPhone : liste illisible' 'Ouvre Xcode une fois, puis relance ce script'
    return
  fi
  # Une ligne « -- iOS 27.3 -- » ouvre la liste des appareils de cette version.
  while IFS= read -r line; do
    if [[ "$line" =~ ^--\ (.+)\ --$ ]]; then
      runtime="${BASH_REMATCH[1]}"
    elif [[ "$line" =~ ^[[:space:]]+iPhone ]]; then
      iphone_count=$((iphone_count + 1))
      case ", $runtimes, " in
        *", $runtime, "*) ;;
        *) runtimes="${runtimes:+$runtimes, }$runtime" ;;
      esac
    fi
  done <<<"$devices"
  if [ "$iphone_count" -eq 0 ]; then
    report_missing_required 'Aucun simulateur iPhone' \
      'xcodebuild -downloadPlatform iOS (plusieurs Go), ou Xcode > Settings > Components'
  else
    print_success "Simulateurs iPhone : $iphone_count ($runtimes)"
  fi
}

# ---------------------------------------------------------------------------
# Facultatif : GitHub, dépôt
# ---------------------------------------------------------------------------

check_github_cli() {
  local version
  if ! command -v gh >/dev/null 2>&1; then
    report_optional_issue 'GitHub CLI introuvable' 'Installe-le : https://cli.github.com'
    return
  fi
  version="$(extract_version "$(run_with_timeout gh --version 2>/dev/null)")"
  print_success "GitHub CLI${version:+ $version}"
  # Seul le code de sortie compte : la sortie contient le nom du compte.
  if run_with_timeout gh auth status --active --hostname github.com >/dev/null 2>&1; then
    print_success 'GitHub CLI connecté à github.com'
  else
    report_optional_issue 'GitHub CLI non connecté à github.com (ou réseau indisponible)' 'gh auth login'
  fi
}

# Signale un dépôt dans un dossier synchronisé : node_modules et .cache y partiraient aussi.
check_repository_location() {
  local icloud_directory="$HOME/Library/Mobile Documents"
  local synchronizer=''
  case "$REPOSITORY_PATH/" in
    "$icloud_directory"/*) synchronizer='iCloud Drive' ;;
    "$HOME/Library/CloudStorage"/*) synchronizer='un dossier synchronisé (Library/CloudStorage)' ;;
    # Option « Dossiers Bureau et Documents » d'iCloud : ces deux dossiers y sont alors reliés.
    "$HOME/Desktop"/*) [ -e "$icloud_directory/com~apple~CloudDocs/Desktop" ] && synchronizer='iCloud Drive (Bureau)' ;;
    "$HOME/Documents"/*) [ -e "$icloud_directory/com~apple~CloudDocs/Documents" ] && synchronizer='iCloud Drive (Documents)' ;;
  esac
  if [ -n "$synchronizer" ]; then
    report_optional_issue "Le dépôt est dans $synchronizer : node_modules et .cache y sont synchronisés" \
      'Déplace le dépôt, par exemple dans ~/dev/vigilia'
  else
    print_success "Dépôt hors d'un dossier synchronisé : $(format_display_path "$REPOSITORY_PATH")"
  fi
}

# ---------------------------------------------------------------------------
# Programme principal
# ---------------------------------------------------------------------------

print_summary() {
  print_section_title 'Bilan'
  if [ "$missing_required_count" -eq 0 ]; then
    print_success 'Requis : tout est prêt.'
  else
    printf '  %s✗%s Requis : %s point(s) à corriger, puis relance ce script.\n' "$RED" "$RESET" "$missing_required_count"
  fi
  if [ "$optional_issue_count" -eq 0 ]; then
    print_success 'Facultatif : tout est prêt.'
  else
    printf '  %s✗%s Facultatif : %s point(s) à voir (%s).\n' \
      "$YELLOW" "$RESET" "$optional_issue_count" "$optional_issue_group_names"
  fi
}

main() {
  if [ "$(uname -s)" != 'Darwin' ]; then
    printf 'Ce script vérifie un Mac. Sous Windows : scripts/setup-windows.ps1\n' >&2
    exit 1
  fi
  printf "Vigilia : vérification de l'environnement macOS\n"
  printf "Lecture seule : rien n'est installé ni modifié.\n"

  print_section_title 'Requis'
  check_node
  check_npm
  check_git
  check_perl

  print_section_title 'App iOS (requis)'
  if check_xcode; then
    check_iphone_simulator
  else
    print_note 'Simulateur iPhone non vérifié : il dépend de Xcode.'
  fi

  print_section_title 'Facultatif : GitHub' 'GitHub'
  check_github_cli

  print_section_title 'Facultatif : dépôt' 'dépôt'
  check_repository_location

  print_summary
  [ "$missing_required_count" -eq 0 ]
}

main
