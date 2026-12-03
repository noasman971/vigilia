#Requires -Version 5.1
<#
.SYNOPSIS
    Vérifie l'environnement de développement de Vigilia sous Windows.

.DESCRIPTION
    Lecture seule : le script n'installe rien et ne modifie aucun réglage.
    Pour chaque outil, il affiche ✓ (prêt) ou ✗ (absent ou trop ancien),
    avec la commande à lancer soi-même pour corriger.

    Requis : Node.js 22.13 ou plus, npm, Git, Perl (celui de Git pour Windows),
    et un moyen d'ouvrir l'app Android : Android Studio avec un AVD, ou un téléphone
    autorisé en débogage USB.
    Facultatif : GitHub CLI et sa connexion ; pour l'app Android : JDK 17 ou plus,
    SDK Android, adb, émulateur ; dépôt hors de OneDrive.

    Seul effet de bord : si le serveur adb ne tourne pas, le script le démarre
    pour lister les téléphones, puis l'arrête.

    Aucun jeton ni secret n'est affiché. Les chemins sous le profil utilisateur
    sont abrégés en %USERPROFILE%.

    Code de sortie : 0 si tous les outils requis sont prêts, 1 sinon.

.EXAMPLE
    powershell -NoProfile -ExecutionPolicy Bypass -File scripts/setup-windows.ps1
#>
[CmdletBinding()]
param()

Set-StrictMode -Version 3.0
$ErrorActionPreference = 'Stop'

# Version minimale de Node.js : celle du champ « engines » de package.json.
$MINIMUM_NODE_VERSION = [version]'22.13.0'
# L'Android Gradle Plugin 8 demande au moins Java 17.
$MINIMUM_JDK_MAJOR_VERSION = 17
# Délai maximal d'une commande externe : « gh auth status » interroge le réseau.
$COMMAND_TIMEOUT_IN_SECONDS = 30
# Délai pour lire la fin des sorties une fois la commande terminée.
$OUTPUT_DRAIN_TIMEOUT_IN_MILLISECONDS = 5000

$SUCCESS_MARK = [string][char]0x2713     # ✓
$FAILURE_MARK = [string][char]0x2717     # ✗
$NOTE_MARK = [string][char]0x00B7        # ·
$SUGGESTION_MARK = [string][char]0x2192  # →

# En PowerShell 32 bits, ProgramFiles désigne « Program Files (x86) ».
$PROGRAM_FILES = $env:ProgramFiles
if ($env:ProgramW6432) {
    $PROGRAM_FILES = $env:ProgramW6432
}

$script:missingRequiredCount = 0
$script:optionalIssueCount = 0
# Groupe en cours (« GitHub », « app Android »…), et groupes qui ont un point facultatif à voir.
$script:currentGroupName = ''
$script:optionalIssueGroupNames = New-Object System.Collections.Generic.List[string]

# ---------------------------------------------------------------------------
# Affichage
# ---------------------------------------------------------------------------

function Write-SectionTitle {
    <#
    .SYNOPSIS
        Affiche le titre d'une section.
    .PARAMETER GroupName
        Nom court repris dans le bilan si un point facultatif de la section échoue.
    #>
    param(
        [Parameter(Mandatory = $true)] [string] $Title,
        [string] $GroupName = ''
    )
    Write-Host ''
    Write-Host $Title
    $script:currentGroupName = $GroupName
}

function Write-CheckResult {
    <#
    .SYNOPSIS
        Affiche ✓ ou ✗ devant un libellé, puis la commande suggérée en cas d'échec.
    .PARAMETER IsRequired
        Un échec requis compte dans le code de sortie ; un échec facultatif, non.
    #>
    param(
        [Parameter(Mandatory = $true)] [bool] $IsSuccess,
        [Parameter(Mandatory = $true)] [string] $Label,
        [switch] $IsRequired,
        [string] $Suggestion = ''
    )
    if ($IsSuccess) {
        Write-Host ('  {0} ' -f $SUCCESS_MARK) -ForegroundColor Green -NoNewline
        Write-Host $Label
        return
    }
    $markColor = 'Yellow'
    if ($IsRequired) {
        $markColor = 'Red'
        $script:missingRequiredCount++
    } else {
        $script:optionalIssueCount++
        $groupName = $script:currentGroupName
        if ($groupName -and -not $script:optionalIssueGroupNames.Contains($groupName)) {
            $script:optionalIssueGroupNames.Add($groupName)
        }
    }
    Write-Host ('  {0} ' -f $FAILURE_MARK) -ForegroundColor $markColor -NoNewline
    Write-Host $Label
    if ($Suggestion) {
        Write-Host ('      {0} {1}' -f $SUGGESTION_MARK, $Suggestion) -ForegroundColor Cyan
    }
}

function Write-CheckNote {
    <# .SYNOPSIS Affiche une précision sous le dernier résultat. #>
    param([Parameter(Mandatory = $true)] [string] $Text)
    Write-Host ('      {0} {1}' -f $NOTE_MARK, $Text) -ForegroundColor Gray
}

function Format-DisplayPath {
    <# .SYNOPSIS Abrège le profil utilisateur en %USERPROFILE%, pour ne pas afficher le nom du compte. #>
    param([Parameter(Mandatory = $true)] [string] $Path)
    $userProfile = $env:USERPROFILE
    if ($userProfile -and $Path.StartsWith($userProfile, [System.StringComparison]::OrdinalIgnoreCase)) {
        return '%USERPROFILE%' + $Path.Substring($userProfile.Length)
    }
    return $Path
}

# ---------------------------------------------------------------------------
# Outils communs
# ---------------------------------------------------------------------------

function Invoke-NativeTool {
    <#
    .SYNOPSIS
        Lance un exécutable et renvoie son code de sortie et sa sortie (stdout puis stderr).
    .DESCRIPTION
        Passe par System.Diagnostics.Process plutôt que par l'opérateur « & » :
        PowerShell 5.1 change chaque ligne de stderr en erreur, et « & » n'a pas de délai maximal.
        Les fichiers .cmd (npm) passent par cmd.exe. Les arguments ne doivent pas contenir d'espace.
    .OUTPUTS
        Objet { ExitCode ; Output ; IsTimedOut }. ExitCode vaut $null si le délai est dépassé.
    #>
    param(
        [Parameter(Mandatory = $true)] [string] $FilePath,
        [string[]] $ArgumentList = @()
    )
    $argumentText = $ArgumentList -join ' '
    $startInfo = New-Object System.Diagnostics.ProcessStartInfo
    if ($FilePath -match '\.(cmd|bat)$') {
        $startInfo.FileName = $env:ComSpec
        $startInfo.Arguments = '/d /s /c ""{0}" {1}"' -f $FilePath, $argumentText
    } else {
        $startInfo.FileName = $FilePath
        $startInfo.Arguments = $argumentText
    }
    $startInfo.UseShellExecute = $false
    $startInfo.CreateNoWindow = $true
    $startInfo.RedirectStandardOutput = $true
    $startInfo.RedirectStandardError = $true
    $startInfo.StandardOutputEncoding = [System.Text.Encoding]::UTF8
    $startInfo.StandardErrorEncoding = [System.Text.Encoding]::UTF8

    $process = [System.Diagnostics.Process]::Start($startInfo)
    try {
        $outputTask = $process.StandardOutput.ReadToEndAsync()
        $errorTask = $process.StandardError.ReadToEndAsync()
        if (-not $process.WaitForExit($COMMAND_TIMEOUT_IN_SECONDS * 1000)) {
            try { $process.Kill() } catch { Write-Verbose "Arrêt impossible : $FilePath" }
            return [pscustomobject]@{ ExitCode = $null; Output = ''; IsTimedOut = $true }
        }
        # Un processus lancé par l'outil peut garder les flux ouverts : on n'attend pas indéfiniment.
        $readTasks = [System.Threading.Tasks.Task[]]@($outputTask, $errorTask)
        [void][System.Threading.Tasks.Task]::WaitAll($readTasks, $OUTPUT_DRAIN_TIMEOUT_IN_MILLISECONDS)
        $output = ''
        if ($outputTask.IsCompleted) { $output += $outputTask.Result }
        if ($errorTask.IsCompleted) { $output += $errorTask.Result }
        return [pscustomobject]@{ ExitCode = $process.ExitCode; Output = $output; IsTimedOut = $false }
    } finally {
        $process.Dispose()
    }
}

function Find-ApplicationPath {
    <# .SYNOPSIS Renvoie le chemin d'un exécutable trouvé sur le PATH, ou $null. #>
    param([Parameter(Mandatory = $true)] [string] $Name)
    $command = Get-Command -Name $Name -CommandType Application -ErrorAction SilentlyContinue |
        Select-Object -First 1
    if ($null -eq $command) {
        return $null
    }
    return $command.Path
}

function Get-ParsedVersion {
    <# .SYNOPSIS Extrait la première version « 1.2 » ou « 1.2.3 » d'un texte, ou renvoie $null. #>
    param(
        [AllowEmptyString()] [string] $Text,
        [string] $Pattern = '(\d+\.\d+(?:\.\d+)?)'
    )
    if ($Text -match $Pattern) {
        return [version]$Matches[1]
    }
    return $null
}

function Get-ToolVersion {
    <#
    .SYNOPSIS
        Lance « <outil> <arguments> » et renvoie la version lue dans sa sortie, ou $null.
    #>
    param(
        [Parameter(Mandatory = $true)] [string] $FilePath,
        [Parameter(Mandatory = $true)] [string[]] $ArgumentList,
        [string] $Pattern = '(\d+\.\d+(?:\.\d+)?)'
    )
    $result = Invoke-NativeTool -FilePath $FilePath -ArgumentList $ArgumentList
    if ($result.IsTimedOut) {
        return $null
    }
    return Get-ParsedVersion -Text $result.Output -Pattern $Pattern
}

# ---------------------------------------------------------------------------
# Outils requis
# ---------------------------------------------------------------------------

function Test-NodeInstallation {
    <# .SYNOPSIS Vérifie Node.js et sa version minimale. #>
    $suggestion = 'winget install --id OpenJS.NodeJS.22 -e'
    $nodePath = Find-ApplicationPath -Name 'node'
    if ($null -eq $nodePath) {
        Write-CheckResult -IsSuccess $false -IsRequired -Label 'Node.js introuvable' -Suggestion $suggestion
        return
    }
    $version = Get-ToolVersion -FilePath $nodePath -ArgumentList '--version'
    if ($null -eq $version) {
        Write-CheckResult -IsSuccess $false -IsRequired -Label 'Node.js : version illisible' -Suggestion $suggestion
    } elseif ($version -lt $MINIMUM_NODE_VERSION) {
        $label = 'Node.js {0} : il faut {1} ou plus' -f $version, $MINIMUM_NODE_VERSION
        Write-CheckResult -IsSuccess $false -IsRequired -Label $label -Suggestion $suggestion
    } else {
        Write-CheckResult -IsSuccess $true -Label ('Node.js {0} ({1} ou plus)' -f $version, $MINIMUM_NODE_VERSION)
    }
}

function Test-NpmInstallation {
    <# .SYNOPSIS Vérifie npm, livré avec Node.js. #>
    $suggestion = 'npm est livré avec Node.js : winget install --id OpenJS.NodeJS.22 -e'
    $npmPath = Find-ApplicationPath -Name 'npm'
    if ($null -eq $npmPath) {
        Write-CheckResult -IsSuccess $false -IsRequired -Label 'npm introuvable' -Suggestion $suggestion
        return
    }
    $version = Get-ToolVersion -FilePath $npmPath -ArgumentList '--version'
    if ($null -eq $version) {
        Write-CheckResult -IsSuccess $false -IsRequired -Label 'npm : version illisible' -Suggestion $suggestion
        return
    }
    Write-CheckResult -IsSuccess $true -Label ('npm {0}' -f $version)
}

function Test-GitInstallation {
    <# .SYNOPSIS Vérifie Git. #>
    $suggestion = 'winget install --id Git.Git -e'
    $gitPath = Find-ApplicationPath -Name 'git'
    if ($null -eq $gitPath) {
        Write-CheckResult -IsSuccess $false -IsRequired -Label 'Git introuvable' -Suggestion $suggestion
        return
    }
    $version = Get-ToolVersion -FilePath $gitPath -ArgumentList '--version'
    if ($null -eq $version) {
        Write-CheckResult -IsSuccess $false -IsRequired -Label 'Git : version illisible' -Suggestion $suggestion
        return
    }
    Write-CheckResult -IsSuccess $true -Label ('Git {0}' -f $version)
}

function Find-GitForWindowsPerl {
    <#
    .SYNOPSIS
        Cherche <Git>\usr\bin\perl.exe, le Perl livré avec Git pour Windows. Renvoie son chemin ou $null.
    .DESCRIPTION
        Le dossier de Git vient du registre, sinon des dossiers parents de git.exe.
    #>
    $candidateRoots = New-Object System.Collections.Generic.List[string]
    foreach ($registryPath in 'HKLM:\SOFTWARE\GitForWindows', 'HKCU:\SOFTWARE\GitForWindows') {
        $registryEntry = Get-ItemProperty -Path $registryPath -ErrorAction SilentlyContinue
        if ($null -ne $registryEntry -and $registryEntry.PSObject.Properties['InstallPath']) {
            $candidateRoots.Add($registryEntry.InstallPath)
        }
    }
    $gitPath = Find-ApplicationPath -Name 'git'
    if ($gitPath) {
        # git.exe est dans <Git>\cmd, <Git>\bin ou <Git>\mingw64\bin.
        $directory = Split-Path -Parent $gitPath
        for ($level = 0; $level -lt 3 -and $directory; $level++) {
            $candidateRoots.Add($directory)
            $directory = Split-Path -Parent $directory
        }
    }
    foreach ($root in $candidateRoots) {
        $perlPath = Join-Path $root 'usr\bin\perl.exe'
        if (Test-Path -LiteralPath $perlPath) {
            return $perlPath
        }
    }
    return $null
}

function Test-PerlInstallation {
    <# .SYNOPSIS Vérifie Perl, de préférence celui de Git pour Windows. #>
    $suggestion = 'Perl est livré avec Git pour Windows : winget install --id Git.Git -e'
    $perlPath = Find-GitForWindowsPerl
    $origin = 'Git pour Windows'
    if ($null -eq $perlPath) {
        $perlPath = Find-ApplicationPath -Name 'perl'
        $origin = 'PATH'
    }
    if ($null -eq $perlPath) {
        Write-CheckResult -IsSuccess $false -IsRequired -Label 'Perl introuvable' -Suggestion $suggestion
        return
    }
    # « perl -v » affiche par exemple « This is perl 5, version 38, subversion 2 (v5.38.2) ».
    $version = Get-ToolVersion -FilePath $perlPath -ArgumentList '-v' -Pattern '\(v(\d+\.\d+\.\d+)\)'
    if ($null -eq $version) {
        Write-CheckResult -IsSuccess $false -IsRequired -Label 'Perl : version illisible' -Suggestion $suggestion
        return
    }
    $label = 'Perl {0} ({1}) : {2}' -f $version, $origin, (Format-DisplayPath -Path $perlPath)
    Write-CheckResult -IsSuccess $true -Label $label
    if ($origin -eq 'Git pour Windows' -and $null -eq (Find-ApplicationPath -Name 'perl')) {
        Write-CheckNote -Text '« perl » n''est pas sur le PATH de PowerShell ; il l''est dans Git Bash.'
    }
}

# ---------------------------------------------------------------------------
# Facultatif : GitHub
# ---------------------------------------------------------------------------

function Test-GitHubCliInstallation {
    <# .SYNOPSIS Vérifie GitHub CLI et sa connexion à github.com, sans afficher le compte ni le jeton. #>
    $ghPath = Find-ApplicationPath -Name 'gh'
    if ($null -eq $ghPath) {
        Write-CheckResult -IsSuccess $false -Label 'GitHub CLI introuvable' -Suggestion 'winget install --id GitHub.cli -e'
        return
    }
    $version = Get-ToolVersion -FilePath $ghPath -ArgumentList '--version'
    $label = ('GitHub CLI {0}' -f $version).Trim()
    Write-CheckResult -IsSuccess $true -Label $label

    # Seul le code de sortie compte : la sortie contient le nom du compte.
    $authResult = Invoke-NativeTool -FilePath $ghPath -ArgumentList 'auth', 'status', '--active', '--hostname', 'github.com'
    if ($authResult.IsTimedOut) {
        Write-CheckResult -IsSuccess $false -Label 'GitHub CLI : connexion non vérifiée (pas de réponse du réseau)'
    } elseif ($authResult.ExitCode -ne 0) {
        $label = 'GitHub CLI non connecté à github.com (ou réseau indisponible)'
        Write-CheckResult -IsSuccess $false -Label $label -Suggestion 'gh auth login'
    } else {
        Write-CheckResult -IsSuccess $true -Label 'GitHub CLI connecté à github.com'
    }
}

# ---------------------------------------------------------------------------
# App Android : un appareil requis, le reste facultatif
# ---------------------------------------------------------------------------

function Find-AndroidStudioHome {
    <# .SYNOPSIS Renvoie le dossier d'Android Studio (registre, puis emplacement par défaut), ou $null. #>
    foreach ($registryPath in 'HKLM:\SOFTWARE\Android Studio', 'HKCU:\SOFTWARE\Android Studio') {
        $registryEntry = Get-ItemProperty -Path $registryPath -ErrorAction SilentlyContinue
        if ($null -ne $registryEntry -and $registryEntry.PSObject.Properties['Path']) {
            if (Test-Path -LiteralPath (Join-Path $registryEntry.Path 'bin\studio64.exe')) {
                return $registryEntry.Path
            }
        }
    }
    $defaultHome = Join-Path $PROGRAM_FILES 'Android\Android Studio'
    if (Test-Path -LiteralPath (Join-Path $defaultHome 'bin\studio64.exe')) {
        return $defaultHome
    }
    return $null
}

function Get-JavaMajorVersion {
    <# .SYNOPSIS Donne la version majeure de Java : « 1.8.0_503 » donne 8, « 21.0.5 » donne 21. #>
    param([Parameter(Mandatory = $true)] [string] $VersionText)
    $parts = $VersionText.Split('.')
    if ($parts[0] -eq '1' -and $parts.Count -gt 1) {
        return [int]$parts[1]
    }
    $majorText = $parts[0] -replace '\D.*$', ''
    if (-not $majorText) {
        return 0
    }
    return [int]$majorText
}

function Get-JdkDescription {
    <#
    .SYNOPSIS
        Décrit le JDK d'un dossier : { Path ; Version ; MajorVersion }. Renvoie $null si ce n'est pas un JDK.
    .DESCRIPTION
        La version vient du fichier « release » du JDK : java n'est pas lancé.
        Un JRE seul (sans javac.exe) ne suffit pas pour compiler l'app.
    #>
    param([AllowEmptyString()] [string] $JdkHome)
    if (-not $JdkHome -or -not (Test-Path -LiteralPath (Join-Path $JdkHome 'bin\javac.exe'))) {
        return $null
    }
    $releasePath = Join-Path $JdkHome 'release'
    if (-not (Test-Path -LiteralPath $releasePath)) {
        return $null
    }
    $versionLine = Get-Content -LiteralPath $releasePath |
        Where-Object { $_ -match '^JAVA_VERSION="([^"]+)"' } |
        Select-Object -First 1
    if ($null -eq $versionLine) {
        return $null
    }
    [void]($versionLine -match '^JAVA_VERSION="([^"]+)"')
    $versionText = $Matches[1]
    return [pscustomobject]@{
        Path = $JdkHome.TrimEnd('\')
        Version = $versionText
        MajorVersion = Get-JavaMajorVersion -VersionText $versionText
    }
}

function Find-InstalledJdks {
    <# .SYNOPSIS Cherche les JDK aux emplacements d'installation habituels sous Windows. #>
    param([AllowEmptyString()] [string] $AndroidStudioHome)
    $searchPatterns = @(
        (Join-Path $PROGRAM_FILES 'Eclipse Adoptium\jdk-*'),
        (Join-Path $PROGRAM_FILES 'Microsoft\jdk-*'),
        (Join-Path $PROGRAM_FILES 'Java\jdk*'),
        (Join-Path $PROGRAM_FILES 'Zulu\zulu*')
    )
    if ($AndroidStudioHome) {
        # Android Studio embarque son propre JDK (JetBrains Runtime).
        $searchPatterns += (Join-Path $AndroidStudioHome 'jbr')
    }
    $jdks = @()
    foreach ($pattern in $searchPatterns) {
        foreach ($directory in @(Get-Item -Path $pattern -ErrorAction SilentlyContinue)) {
            $jdk = Get-JdkDescription -JdkHome $directory.FullName
            if ($null -ne $jdk) {
                $jdks += $jdk
            }
        }
    }
    return $jdks
}

function Write-JavaOnPathNote {
    <# .SYNOPSIS Signale un « java » trop ancien sur le PATH, que Gradle ignore si JAVA_HOME est bon. #>
    $javaPath = Find-ApplicationPath -Name 'java'
    if ($null -eq $javaPath) {
        return
    }
    $result = Invoke-NativeTool -FilePath $javaPath -ArgumentList '-version'
    if ($result.Output -match 'version "([^"]+)"') {
        $versionText = $Matches[1]
        if ((Get-JavaMajorVersion -VersionText $versionText) -lt $MINIMUM_JDK_MAJOR_VERSION) {
            $note = '« java » sur le PATH est en version {0} ; Gradle utilise JAVA_HOME en priorité.' -f $versionText
            Write-CheckNote -Text $note
        }
    }
}

function Test-JdkInstallation {
    <#
    .SYNOPSIS
        Vérifie que JAVA_HOME désigne un JDK 17 ou plus, et propose un JDK déjà installé sinon.
    .DESCRIPTION
        Gradle prend JAVA_HOME s'il est défini, sinon le « java » du PATH, qui peut être un vieux Java 8.
    #>
    param([AllowEmptyString()] [string] $AndroidStudioHome)
    $javaHomeJdk = $null
    if ($env:JAVA_HOME) {
        $javaHomeJdk = Get-JdkDescription -JdkHome $env:JAVA_HOME
    }
    if ($null -ne $javaHomeJdk -and $javaHomeJdk.MajorVersion -ge $MINIMUM_JDK_MAJOR_VERSION) {
        $label = 'JDK {0} (JAVA_HOME) : {1}' -f $javaHomeJdk.Version, (Format-DisplayPath -Path $javaHomeJdk.Path)
        Write-CheckResult -IsSuccess $true -Label $label
        Write-JavaOnPathNote
        return
    }

    if (-not $env:JAVA_HOME) {
        $problem = 'JAVA_HOME n''est pas défini'
    } elseif ($null -eq $javaHomeJdk) {
        $problem = 'JAVA_HOME ne désigne pas un JDK : {0}' -f (Format-DisplayPath -Path $env:JAVA_HOME)
    } else {
        $problem = 'JAVA_HOME désigne un JDK {0}, il faut {1} ou plus' -f $javaHomeJdk.Version, $MINIMUM_JDK_MAJOR_VERSION
    }

    # Le JDK proposé est le plus proche du minimum demandé. À version égale, le premier trouvé l'emporte.
    $suitableJdk = $null
    foreach ($jdk in @(Find-InstalledJdks -AndroidStudioHome $AndroidStudioHome)) {
        $isRecentEnough = $jdk.MajorVersion -ge $MINIMUM_JDK_MAJOR_VERSION
        if ($isRecentEnough -and ($null -eq $suitableJdk -or $jdk.MajorVersion -lt $suitableJdk.MajorVersion)) {
            $suitableJdk = $jdk
        }
    }
    if ($null -ne $suitableJdk) {
        $label = '{0} ; JDK {1} trouvé : {2}' -f $problem, $suitableJdk.Version, (Format-DisplayPath -Path $suitableJdk.Path)
        $suggestion = "[Environment]::SetEnvironmentVariable('JAVA_HOME', '{0}', 'User')" -f $suitableJdk.Path
        Write-CheckResult -IsSuccess $false -Label $label -Suggestion $suggestion
    } else {
        $label = '{0} ; aucun JDK {1} ou plus trouvé' -f $problem, $MINIMUM_JDK_MAJOR_VERSION
        Write-CheckResult -IsSuccess $false -Label $label -Suggestion 'winget install --id EclipseAdoptium.Temurin.17.JDK -e'
    }
    Write-JavaOnPathNote
}

function Test-AndroidStudioInstallation {
    <# .SYNOPSIS Vérifie la présence d'Android Studio. #>
    param([AllowEmptyString()] [string] $AndroidStudioHome)
    if ($AndroidStudioHome) {
        Write-CheckResult -IsSuccess $true -Label ('Android Studio : {0}' -f (Format-DisplayPath -Path $AndroidStudioHome))
        return
    }
    Write-CheckResult -IsSuccess $false -Label 'Android Studio introuvable' -Suggestion 'winget install --id Google.AndroidStudio -e'
}

function Test-AndroidSdk {
    <#
    .SYNOPSIS
        Vérifie le SDK Android et renvoie son dossier (ou $null).
    .DESCRIPTION
        Même ordre qu'Expo CLI 58 : ANDROID_HOME, puis ANDROID_SDK_ROOT (obsolète),
        puis %LOCALAPPDATA%\Android\Sdk.
    #>
    $defaultSdkPath = Join-Path $env:LOCALAPPDATA 'Android\Sdk'
    $setAndroidHomeSuggestion = '[Environment]::SetEnvironmentVariable(''ANDROID_HOME'', "$env:LOCALAPPDATA\Android\Sdk", ''User'')'

    if ($env:ANDROID_HOME) {
        $displayPath = Format-DisplayPath -Path $env:ANDROID_HOME
        if (Test-Path -LiteralPath $env:ANDROID_HOME) {
            Write-CheckResult -IsSuccess $true -Label ('SDK Android (ANDROID_HOME) : {0}' -f $displayPath)
            return $env:ANDROID_HOME
        }
        $label = 'ANDROID_HOME désigne un dossier absent : {0}' -f $displayPath
        Write-CheckResult -IsSuccess $false -Label $label -Suggestion $setAndroidHomeSuggestion
        return $null
    }
    if ($env:ANDROID_SDK_ROOT -and (Test-Path -LiteralPath $env:ANDROID_SDK_ROOT)) {
        $label = 'SDK Android (ANDROID_SDK_ROOT) : {0}' -f (Format-DisplayPath -Path $env:ANDROID_SDK_ROOT)
        Write-CheckResult -IsSuccess $true -Label $label
        Write-CheckNote -Text 'ANDROID_SDK_ROOT est obsolète : Expo ne cherche l''émulateur que par ANDROID_HOME.'
        return $env:ANDROID_SDK_ROOT
    }
    if (Test-Path -LiteralPath $defaultSdkPath) {
        $label = 'ANDROID_HOME n''est pas défini ; SDK trouvé : {0}' -f (Format-DisplayPath -Path $defaultSdkPath)
        Write-CheckResult -IsSuccess $false -Label $label -Suggestion $setAndroidHomeSuggestion
        return $defaultSdkPath
    }
    $suggestion = 'Installe Android Studio (winget install --id Google.AndroidStudio -e), puis le SDK depuis son assistant'
    Write-CheckResult -IsSuccess $false -Label 'SDK Android introuvable' -Suggestion $suggestion
    return $null
}

function Find-SdkTool {
    <# .SYNOPSIS Cherche un outil dans le SDK (<SDK>\<dossier>\<nom>.exe), puis sur le PATH. #>
    param(
        [AllowEmptyString()] [string] $SdkPath,
        [Parameter(Mandatory = $true)] [string] $SubdirectoryName,
        [Parameter(Mandatory = $true)] [string] $ToolName
    )
    if ($SdkPath) {
        $toolPath = Join-Path $SdkPath ('{0}\{1}.exe' -f $SubdirectoryName, $ToolName)
        if (Test-Path -LiteralPath $toolPath) {
            return $toolPath
        }
    }
    return Find-ApplicationPath -Name $ToolName
}

function Get-AndroidVirtualDevices {
    <# .SYNOPSIS Liste les AVD avec « emulator -list-avds ». #>
    param([Parameter(Mandatory = $true)] [string] $EmulatorPath)
    $result = Invoke-NativeTool -FilePath $EmulatorPath -ArgumentList '-list-avds'
    if ($result.IsTimedOut) {
        return
    }
    # Les lignes de journal (« INFO | ... ») sont ignorées : un nom d'AVD n'a ni espace ni « | ».
    foreach ($line in ($result.Output -split '\r?\n')) {
        if ($line -match '^[A-Za-z0-9._-]+$') {
            $line
        }
    }
}

function Start-AdbServer {
    <#
    .SYNOPSIS
        Démarre le serveur adb s'il ne tourne pas. Renvoie $true si ce script l'a démarré.
    .DESCRIPTION
        Start-Process, sans redirection : le serveur, qui reste en arrière-plan,
        ne garde ainsi aucun flux ouvert vers ce script.
    #>
    param([Parameter(Mandatory = $true)] [string] $AdbPath)
    if (Get-Process -Name 'adb' -ErrorAction SilentlyContinue) {
        return $false
    }
    $process = Start-Process -FilePath $AdbPath -ArgumentList 'start-server' -WindowStyle Hidden -PassThru
    [void]$process.WaitForExit($COMMAND_TIMEOUT_IN_SECONDS * 1000)
    return $true
}

function Get-ConnectedAndroidPhones {
    <#
    .SYNOPSIS
        Compte les téléphones branchés : { ReadyCount ; UnauthorizedCount }. Les émulateurs ne comptent pas.
    #>
    param([Parameter(Mandatory = $true)] [string] $AdbPath)
    $hasStartedServer = Start-AdbServer -AdbPath $AdbPath
    try {
        $result = Invoke-NativeTool -FilePath $AdbPath -ArgumentList 'devices'
    } finally {
        if ($hasStartedServer) {
            [void](Invoke-NativeTool -FilePath $AdbPath -ArgumentList 'kill-server')
        }
    }
    $readyCount = 0
    $unauthorizedCount = 0
    # Chaque ligne d'appareil a la forme « <numéro de série><tab><état> ».
    foreach ($line in ($result.Output -split '\r?\n')) {
        if ($line -match '^(\S+)\t(\S+)$') {
            $serialNumber = $Matches[1]
            $state = $Matches[2]
            if ($serialNumber -like 'emulator-*') {
                continue
            }
            if ($state -eq 'device') {
                $readyCount++
            } elseif ($state -eq 'unauthorized') {
                $unauthorizedCount++
            }
        }
    }
    return [pscustomobject]@{ ReadyCount = $readyCount; UnauthorizedCount = $unauthorizedCount }
}

function Test-AndroidTools {
    <#
    .SYNOPSIS
        Vérifie adb, l'émulateur, et le moyen d'ouvrir l'app.
    .DESCRIPTION
        Requis (spécification, phase 0) : Android Studio avec au moins un AVD, ou un téléphone
        autorisé en débogage USB. adb et l'émulateur seuls restent facultatifs.
    #>
    param(
        [AllowEmptyString()] [string] $SdkPath,
        [AllowEmptyString()] [string] $AndroidStudioHome
    )
    $sdkManagerHint = 'Android Studio > Settings > Languages & Frameworks > Android SDK > SDK Tools : « {0} »'

    $avdNames = @()
    $emulatorPath = Find-SdkTool -SdkPath $SdkPath -SubdirectoryName 'emulator' -ToolName 'emulator'
    if ($null -eq $emulatorPath) {
        Write-CheckResult -IsSuccess $false -Label 'Émulateur Android introuvable' -Suggestion ($sdkManagerHint -f 'Android Emulator')
    } else {
        # « emulator -version » affiche par exemple « Android emulator version 36.1.9.0 (build_id ...) ».
        $version = Get-ToolVersion -FilePath $emulatorPath -ArgumentList '-version' -Pattern 'version (\d+(?:\.\d+){1,3})'
        $label = ('Émulateur Android {0}' -f $version).Trim()
        Write-CheckResult -IsSuccess $true -Label $label
        $avdNames = @(Get-AndroidVirtualDevices -EmulatorPath $emulatorPath)
    }

    $phones = [pscustomobject]@{ ReadyCount = 0; UnauthorizedCount = 0 }
    $adbPath = Find-SdkTool -SdkPath $SdkPath -SubdirectoryName 'platform-tools' -ToolName 'adb'
    if ($null -eq $adbPath) {
        Write-CheckResult -IsSuccess $false -Label 'adb introuvable' -Suggestion ($sdkManagerHint -f 'Android SDK Platform-Tools')
    } else {
        # « adb version » affiche « Android Debug Bridge version 1.0.41 » (protocole),
        # puis la version des Platform-Tools en début de ligne : « Version 36.0.0-13206524 ».
        $version = Get-ToolVersion -FilePath $adbPath -ArgumentList 'version' -Pattern '(?m)^Version (\d+\.\d+\.\d+)'
        $label = ('adb {0}' -f $version).Trim()
        Write-CheckResult -IsSuccess $true -Label $label
        $phones = Get-ConnectedAndroidPhones -AdbPath $adbPath
    }

    $avdSummary = 'aucun AVD'
    if ($avdNames.Count -gt 0) {
        $avdSummary = '{0} AVD ({1})' -f $avdNames.Count, ($avdNames -join ', ')
    }
    $studioSummary = 'Android Studio absent'
    if ($AndroidStudioHome) {
        $studioSummary = 'Android Studio présent'
    }
    $label = 'Appareil pour ouvrir l''app : {0}, {1}, {2} téléphone(s) autorisé(s)' -f $studioSummary, $avdSummary, $phones.ReadyCount
    $hasEmulator = [bool]$AndroidStudioHome -and $avdNames.Count -gt 0
    $hasDevice = $hasEmulator -or $phones.ReadyCount -gt 0
    $suggestion = 'Installe Android Studio et crée un AVD (Device Manager), ou branche un téléphone en débogage USB'
    Write-CheckResult -IsSuccess $hasDevice -Label $label -Suggestion $suggestion -IsRequired
    if ($phones.UnauthorizedCount -gt 0) {
        $note = '{0} téléphone(s) en attente : accepte le débogage USB sur son écran.' -f $phones.UnauthorizedCount
        Write-CheckNote -Text $note
    }
}

# ---------------------------------------------------------------------------
# Facultatif : dépôt
# ---------------------------------------------------------------------------

function Test-RepositoryLocation {
    <# .SYNOPSIS Signale un dépôt placé dans OneDrive : node_modules y serait synchronisé. #>
    $repositoryPath = Split-Path -Parent $PSScriptRoot
    $oneDrivePaths = @($env:OneDrive, $env:OneDriveCommercial, $env:OneDriveConsumer) | Where-Object { $_ }
    foreach ($oneDrivePath in $oneDrivePaths) {
        # Le « \ » final évite qu'un dossier « OneDriveBackup » passe pour OneDrive.
        $oneDrivePrefix = $oneDrivePath.TrimEnd('\') + '\'
        if (($repositoryPath + '\').StartsWith($oneDrivePrefix, [System.StringComparison]::OrdinalIgnoreCase)) {
            $label = 'Le dépôt est dans OneDrive : node_modules y est synchronisé, des verrous (EPERM) sont possibles'
            Write-CheckResult -IsSuccess $false -Label $label -Suggestion 'Déplace le dépôt hors de OneDrive, par exemple dans C:\dev\vigilia'
            return
        }
    }
    Write-CheckResult -IsSuccess $true -Label ('Dépôt hors de OneDrive : {0}' -f (Format-DisplayPath -Path $repositoryPath))
}

# ---------------------------------------------------------------------------
# Programme principal
# ---------------------------------------------------------------------------

function Write-Summary {
    <# .SYNOPSIS Affiche le bilan des vérifications. #>
    Write-SectionTitle -Title 'Bilan'
    if ($script:missingRequiredCount -eq 0) {
        Write-CheckResult -IsSuccess $true -Label 'Requis : tout est prêt.'
    } else {
        $label = 'Requis : {0} point(s) à corriger, puis relance ce script.' -f $script:missingRequiredCount
        Write-Host ('  {0} ' -f $FAILURE_MARK) -ForegroundColor Red -NoNewline
        Write-Host $label
    }
    if ($script:optionalIssueCount -eq 0) {
        Write-CheckResult -IsSuccess $true -Label 'Facultatif : tout est prêt.'
    } else {
        # Seuls les groupes qui ont un point en échec sont cités.
        $groups = $script:optionalIssueGroupNames -join ', '
        $label = 'Facultatif : {0} point(s) à voir ({1}).' -f $script:optionalIssueCount, $groups
        Write-Host ('  {0} ' -f $FAILURE_MARK) -ForegroundColor Yellow -NoNewline
        Write-Host $label
    }
}

function Invoke-EnvironmentCheck {
    <# .SYNOPSIS Lance toutes les vérifications et affiche le bilan. #>
    Write-Host 'Vigilia : vérification de l''environnement Windows'
    Write-Host 'Lecture seule : rien n''est installé ni modifié.'

    Write-SectionTitle -Title 'Requis'
    Test-NodeInstallation
    Test-NpmInstallation
    Test-GitInstallation
    Test-PerlInstallation

    Write-SectionTitle -Title 'Facultatif : GitHub' -GroupName 'GitHub'
    Test-GitHubCliInstallation

    Write-SectionTitle -Title 'App Android (dernière ligne requise, le reste facultatif)' -GroupName 'app Android'
    $androidStudioHome = Find-AndroidStudioHome
    Test-JdkInstallation -AndroidStudioHome $androidStudioHome
    Test-AndroidStudioInstallation -AndroidStudioHome $androidStudioHome
    $sdkPath = Test-AndroidSdk
    Test-AndroidTools -SdkPath $sdkPath -AndroidStudioHome $androidStudioHome

    Write-SectionTitle -Title 'Facultatif : dépôt' -GroupName 'dépôt'
    Test-RepositoryLocation

    Write-Summary
}

# La console Windows n'affiche ✓ et ✗ qu'en UTF-8. L'encodage d'origine est rétabli à la fin.
$originalOutputEncoding = $null
try {
    $originalOutputEncoding = [Console]::OutputEncoding
    [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
} catch {
    Write-Verbose 'Encodage de la console inchangé.'
}

try {
    Invoke-EnvironmentCheck
} finally {
    if ($null -ne $originalOutputEncoding) {
        try { [Console]::OutputEncoding = $originalOutputEncoding } catch { Write-Verbose 'Encodage non rétabli.' }
    }
}

if ($script:missingRequiredCount -gt 0) {
    exit 1
}
exit 0
