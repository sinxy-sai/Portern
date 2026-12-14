#requires -Version 5.1
[CmdletBinding()]
param([switch]$SkipInstall, [switch]$Package)

$ErrorActionPreference = 'Stop'
function Assert-PorternStep([string] $Step) {
    if ($LASTEXITCODE -ne 0) { throw "$Step failed ($LASTEXITCODE)" }
}

Push-Location -LiteralPath $PSScriptRoot
try {
    $target = go env GOOS GOARCH
    Assert-PorternStep 'Go toolchain'
    if (($target -join '/') -ne 'windows/amd64') { throw 'Build on Windows x64.' }
    if (-not $SkipInstall) {
        npm.cmd ci --prefix frontend --ignore-scripts --no-audit --no-fund
        Assert-PorternStep 'npm ci'
    }
    npm.cmd run build --prefix frontend
    Assert-PorternStep 'UI build'

    # The WebView embeds this directory. Do not ship local or stale files.
    $assets = @('.keep','app.css','app.js','index.html','Portern.svg','space-grotesk-license.txt','ibm-plex-mono-license.txt')
    foreach ($file in Get-ChildItem -LiteralPath 'frontend/dist' -Force) {
        if ($file.PSIsContainer -or $file.LinkType -or $file.Name -cnotin $assets) {
            throw "Unexpected embedded asset: $($file.Name)"
        }
    }
    go mod download
    Assert-PorternStep 'Go modules'
    go mod verify
    Assert-PorternStep 'Module verification'
    go run -mod=readonly ./cmd/icon
    Assert-PorternStep 'Windows resources'
    go test -mod=readonly -count=1 ./...
    Assert-PorternStep 'Go tests'
    go vet -mod=readonly -tags 'desktop,production' ./...
    Assert-PorternStep 'Go vet'
    $version = (Get-Content -Raw -LiteralPath frontend/package.json | ConvertFrom-Json).version
    $out = Join-Path $PSScriptRoot 'dist'
    [IO.Directory]::CreateDirectory($out) | Out-Null
    $exe = Join-Path $out 'Portern.exe'
    go build -mod=readonly -trimpath -buildvcs=false -tags 'desktop,production' -ldflags '-s -w -H windowsgui' -o $exe .
    Assert-PorternStep 'Go build (exit Portern from the tray before rebuilding)'
    go run -mod=readonly ./cmd/icon -verify $exe
    Assert-PorternStep 'Embedded ICO verification'
    $meta = (Get-Item -LiteralPath $exe).VersionInfo
    if ($meta.ProductName -cne 'Portern' -or $meta.OriginalFilename -cne 'Portern.exe' -or $meta.ProductVersion -ne $version) {
        throw 'Version resource mismatch'
    }
    Write-Host "Built $exe (v$version)"
    if ($Package) {
        node scripts/notices.mjs --check
        Assert-PorternStep 'Third-party notices'
        $name = "Portern-v$version-windows-x64.zip"
        $bundle = Join-Path $out $name
        $files = [ordered]@{
            'Portern.exe' = $exe
            'README.txt' = 'docs/quickstart.txt'
            'LICENSE' = 'LICENSE'
            'NOTICE' = 'NOTICE'
            'THIRD_PARTY_NOTICES.txt' = 'THIRD_PARTY_NOTICES.txt'
        }
        Add-Type -AssemblyName System.IO.Compression
        $stream = [IO.File]::Open($bundle, [IO.FileMode]::Create)
        try {
            $zip = [IO.Compression.ZipArchive]::new($stream, [IO.Compression.ZipArchiveMode]::Create)
            try {
                foreach ($key in $files.Keys) {
                    $entry = $zip.CreateEntry($key)
                    $entry.LastWriteTime = [DateTimeOffset]::new(2000,1,1,0,0,0,[TimeSpan]::Zero)
                    $file = (Resolve-Path -LiteralPath $files[$key]).Path
                    $bytes = [IO.File]::ReadAllBytes($file)
                    $writer = $entry.Open()
                    try { $writer.Write($bytes,0,$bytes.Length) } finally { $writer.Dispose() }
                }
            } finally { $zip.Dispose() }
        } finally { $stream.Dispose() }
        $hash = (Get-FileHash -LiteralPath $bundle -Algorithm SHA256).Hash.ToLowerInvariant()
        [IO.File]::WriteAllText("$bundle.sha256", "$hash  $name" + [char]10, [Text.Encoding]::ASCII)
        Write-Host "Packaged $bundle ($hash)"
        & (Join-Path $PSScriptRoot 'scripts\build-installer.ps1')
    }
} finally {
    Pop-Location
}
