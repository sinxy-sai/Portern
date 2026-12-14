#requires -Version 5.1
[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot

function Get-PorternCompiler {
    # A local override also supports offline builds. CI uses the pinned portable compiler.
    if ($env:PORTERN_ISCC) {
        return (Resolve-Path -LiteralPath $env:PORTERN_ISCC).ProviderPath
    }
    $tools = Join-Path $root '.local\inno-7.1.1'
    $compiler = Join-Path $tools 'bin\ISCC.exe'
    if (Test-Path -LiteralPath $compiler -PathType Leaf) { return $compiler }
    [IO.Directory]::CreateDirectory($tools) | Out-Null
    $file = 'innosetup-7.1.1-x64.exe'
    $download = Join-Path $tools $file
    $url = "https://github.com/jrsoftware/issrc/releases/download/is-7_1_1/$file"
    # Microsoft winget-pkgs, JRSoftware.InnoSetup.7, x64 7.1.1.
    $sha = '8a5a6711c3766a6e5fb74f280ba0e3551e719ce94538d901fdbd1f8f9920b3f0'
    if (-not (Test-Path -LiteralPath $download -PathType Leaf)) {
        Write-Host "Downloading the portable Inno Setup compiler from $url"
        Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile "$download.part"
        Move-Item -LiteralPath "$download.part" -Destination $download
    }
    if ((Get-FileHash -Algorithm SHA256 -LiteralPath $download).Hash -ne $sha) {
        throw "Compiler installer checksum mismatch: $download"
    }
    $signature = Get-AuthenticodeSignature -LiteralPath $download
    if ($signature.Status -ne 'Valid' -or $signature.SignerCertificate.Subject -notmatch '^CN=Pyrsys B\.V\.,') {
        throw 'Could not verify the Inno Setup publisher.'
    }
    $arguments = @('/VERYSILENT','/SUPPRESSMSGBOXES','/NORESTART','/SP-','/CURRENTUSER',
        '/PORTABLE=1','/NOICONS','/MERGETASKS="!desktopicon,!fileassoc"',('/DIR="' + (Join-Path $tools 'bin') + '"'))
    $proc = Start-Process -FilePath $download -ArgumentList $arguments -WindowStyle Hidden -PassThru -Wait
    if ($proc.ExitCode -ne 0 -or -not (Test-Path -LiteralPath $compiler -PathType Leaf)) {
        throw "Could not unpack Inno Setup ($($proc.ExitCode))."
    }
    return $compiler
}

Push-Location -LiteralPath $root
try {
    $version = (Get-Content -LiteralPath frontend/package.json -Raw | ConvertFrom-Json).version
    $app = (Get-Item -LiteralPath dist/Portern.exe).VersionInfo
    if ($version -notmatch '^\d{1,4}\.\d{1,4}\.\d{1,4}$' -or $app.ProductName -cne 'Portern' -or $app.ProductVersion -cne $version) {
        throw 'Build Portern.exe from this version of the source tree first.'
    }
    $compiler = Get-PorternCompiler
    $toolVersion = & $compiler --version
    if ($LASTEXITCODE -or $toolVersion -ne '7.1.1') { throw 'Use the x64 Inno Setup 7.1.1 compiler.' }
    $name = 'Portern-Setup-x64.exe'
    $setup = Join-Path $root "dist\$name"
    & $compiler --no-ide-signtools --quiet-progress "--define=AppVersion=$version" 'installer\windows.iss'
    if ($LASTEXITCODE) { throw "Inno Setup compilation failed ($LASTEXITCODE)." }
    $info = (Get-Item -LiteralPath $setup).VersionInfo
    if ($info.ProductName.Trim() -cne 'Portern' -or $info.ProductVersion.Trim() -cne "$version.0") {
        throw 'Unexpected installer version resource.'
    }
    $hash = (Get-FileHash -LiteralPath $setup -Algorithm SHA256).Hash.ToLowerInvariant()
    [IO.File]::WriteAllText("$setup.sha256", "$hash  $name" + [char]10, [Text.Encoding]::ASCII)
    Write-Host "Packaged $setup ($hash)"
} finally {
    Pop-Location
}
