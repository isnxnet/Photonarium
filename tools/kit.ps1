# Run after npm run check and npm run package on Windows.
$ErrorActionPreference = 'Stop'
$root = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$version = (Get-Content -LiteralPath (Join-Path $root 'package.json') -Raw | ConvertFrom-Json).version
if ($version -notmatch '^\d+\.\d+\.\d+$') { throw 'Check the package version' }
$archive = Join-Path $root "release/Photonarium-$version.zip"
$items = @('release/Photonarium.html','release/Start here.txt','docs/Photonarium Manual.html','docs/verification.json','docs/benchmarks/guide-sweeps.csv','THIRD_PARTY_NOTICES.txt','examples')
$inputs = foreach ($item in $items) { Join-Path $root $item }
$expected = @{}
foreach ($path in $inputs) {
    $entry = Get-Item -LiteralPath $path
    if ($entry.PSIsContainer) {
        foreach ($file in Get-ChildItem -LiteralPath $path -File) {
            $expected[$entry.Name + '/' + $file.Name] = $file.FullName
        }
    } else {
        $expected[$entry.Name] = $entry.FullName
    }
}
Compress-Archive -LiteralPath $inputs -DestinationPath $archive -CompressionLevel Optimal -Force
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [System.IO.Compression.ZipFile]::OpenRead($archive)
try {
    if ($zip.Entries.Count -ne $expected.Count) { throw 'Unexpected archive contents' }
    foreach ($file in $zip.Entries) {
        $name = $file.FullName.Replace('\','/')
        if (-not $expected.ContainsKey($name)) { throw "Unexpected file $name" }
        $stream = $file.Open()
        try {
            $embedded = Get-FileHash -InputStream $stream -Algorithm SHA256
            $original = Get-FileHash -LiteralPath $expected[$name] -Algorithm SHA256
            if ($embedded.Hash -ne $original.Hash) { throw "Content check failed for $name" }
            Write-Output "Verified $name"
            $expected.Remove($name)
        } finally { $stream.Dispose() }
    }
    if ($expected.Count -ne 0) { throw 'Some files are missing from the archive' }
} finally { $zip.Dispose() }
Get-Item -LiteralPath $archive | Select-Object Name,Length
