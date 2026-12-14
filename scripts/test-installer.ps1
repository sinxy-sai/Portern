#requires -Version 5.1
# Integration test for a clean Windows runner. Never take over an existing installation.
[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$setup = Join-Path $root 'dist\Portern-Setup-x64.exe'
$target = Join-Path $root ('.local\installer-test-' + [guid]::NewGuid().ToString('N'))
$key = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\{7D5F6E6F-55DB-457A-97BE-8A930D5B3BF2}_is1'
$shortcut = Join-Path ([Environment]::GetFolderPath('Programs')) 'Portern.lnk'
$desktop = Join-Path ([Environment]::GetFolderPath('DesktopDirectory')) 'Portern.lnk'
$profileDir = Join-Path $env:LOCALAPPDATA 'Portern'
$uninstall = Join-Path $target 'unins000.exe'
$expected = (Get-FileHash -LiteralPath (Join-Path $root 'dist\Portern.exe')).Hash
$version = (Get-Content -LiteralPath (Join-Path $root 'frontend\package.json') -Raw | ConvertFrom-Json).version

function Invoke-PorternWizard([string]$Path, [string[]]$Options) {
    $arguments = @('/VERYSILENT','/SUPPRESSMSGBOXES','/NORESTART') + $Options
    $proc = Start-Process -FilePath $Path -ArgumentList $arguments -WindowStyle Hidden -PassThru -Wait
    if ($proc.ExitCode -ne 0) { throw "$Path failed ($($proc.ExitCode))" }
}

function Get-PorternProfileHashes {
    foreach ($name in @('config.json','history.json')) {
        $path = Join-Path $profileDir $name
        if (Test-Path -LiteralPath $path -PathType Leaf) {
            "$name=" + (Get-FileHash -LiteralPath $path).Hash
        }
    }
}

function Test-PorternRegistration {
    if (-not (Test-Path -LiteralPath $key)) { return $false }
    $reg = Get-ItemProperty -LiteralPath $key
    return ($reg.DisplayName -ceq 'Portern' -and $reg.DisplayVersion -ceq $version -and
        $reg.InstallLocation.TrimEnd('\') -eq $target -and $reg.UninstallString.Trim('"') -eq $uninstall)
}

if (Get-Process -Name 'Portern' -ErrorAction SilentlyContinue) { throw 'Exit Portern from the tray first.' }
foreach ($path in @($key,$shortcut,$desktop,$target,(Join-Path $env:LOCALAPPDATA 'Programs\Portern'))) {
    if (Test-Path -LiteralPath $path) { throw "Test requires a clean user profile. Already present: $path" }
}
if ((Get-FileHash -LiteralPath $setup).Hash -ne ((Get-Content -LiteralPath "$setup.sha256" -Raw) -split '\s+')[0]) {
    throw 'Installer hash mismatch.'
}
$before = @(Get-PorternProfileHashes) -join '|'
$archive = Join-Path $root "dist\Portern-v$version-windows-x64.zip"
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [IO.Compression.ZipFile]::OpenRead($archive)
try {
    foreach ($pass in 1,2) {
        $options = @('/SP-', ('/DIR="' + $target + '"'))
        if ($pass -eq 1) { $options += @('/LANG=zh','/TASKS=""') }
        else { $options += @('/LANG=en','/TASKS="desktopicon"') }
        Invoke-PorternWizard $setup $options
        if (-not (Test-PorternRegistration)) { throw 'Missing or incorrect uninstall entry.' }
        if (-not (Test-Path -LiteralPath $shortcut) -or (Test-Path -LiteralPath $desktop) -ne ($pass -eq 2)) {
            throw 'Shortcut selection was not respected.'
        }
        foreach ($link in @($shortcut,$desktop)) {
            if (Test-Path -LiteralPath $link) {
                $shell = New-Object -ComObject WScript.Shell
                if ($shell.CreateShortcut($link).TargetPath -ne (Join-Path $target 'Portern.exe')) {
                    throw 'Incorrect shortcut target.'
                }
            }
        }
        foreach ($entry in $zip.Entries) {
            if ($entry.FullName -notin @('Portern.exe','README.txt','LICENSE','NOTICE','THIRD_PARTY_NOTICES.txt')) {
                throw 'Unexpected portable ZIP member.'
            }
            $stream = $entry.Open()
            try { $hash = (Get-FileHash -InputStream $stream -Algorithm SHA256).Hash }
            finally { $stream.Dispose() }
            if ($hash -ne (Get-FileHash -LiteralPath (Join-Path $target $entry.Name)).Hash) {
                throw "Installed file differs from ZIP: $($entry.Name)"
            }
        }
        if ($zip.Entries.Count -ne 5 -or (Get-FileHash -LiteralPath (Join-Path $target 'Portern.exe')).Hash -ne $expected) {
            throw 'Unexpected payload.'
        }
        if ((@(Get-PorternProfileHashes) -join '|') -cne $before) { throw 'Installer changed user data.' }
        Write-Host "Install pass $pass verified."
    }
} finally {
    $zip.Dispose()
    # Only run the uninstaller registered for the fresh random directory above.
    if ((Test-PorternRegistration) -and (Test-Path -LiteralPath $uninstall -PathType Leaf)) {
        Invoke-PorternWizard $uninstall @()
    }
}
foreach ($path in @($key,$shortcut,$desktop,$target)) {
    if (Test-Path -LiteralPath $path) { throw "Uninstall left an item: $path" }
}
if ((@(Get-PorternProfileHashes) -join '|') -cne $before) { throw 'Uninstall changed user data.' }
Write-Host 'Uninstall verified. No program files, shortcuts or uninstall entry left behind.'
