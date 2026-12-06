$ErrorActionPreference='Stop'
$taskRoot=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$toolRoot=Join-Path $taskRoot 'artifacts/tools/ffmpeg'
New-Item -ItemType Directory -Force -Path $toolRoot | Out-Null
$archivePath=Join-Path $toolRoot 'essentials.zip'
$checksumPath=Join-Path $toolRoot 'essentials.zip.sha256'
$source='https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip'
& curl.exe --fail --location --silent --show-error --output $archivePath $source
if($LASTEXITCODE){throw 'FFmpeg download failed'}
& curl.exe --fail --location --silent --show-error --output $checksumPath ($source+'.sha256')
if($LASTEXITCODE){throw 'FFmpeg checksum download failed'}
$expected=[regex]::Match([IO.File]::ReadAllText($checksumPath),'[a-fA-F0-9]{64}').Value
$actual=(Get-FileHash -LiteralPath $archivePath -Algorithm SHA256).Hash
if(-not $expected -or $expected -ne $actual){throw 'Vendor SHA-256 verification failed'}
Add-Type -AssemblyName System.IO.Compression.FileSystem
$archive=[IO.Compression.ZipFile]::OpenRead($archivePath)
try{foreach($binary in @('ffmpeg.exe','ffprobe.exe')){
 $entry=@($archive.Entries | Where-Object { $_.FullName.EndsWith('/bin/'+$binary) })
 if($entry.Count -ne 1){throw 'Expected one executable in trusted archive'}
 [IO.Compression.ZipFileExtensions]::ExtractToFile($entry[0],(Join-Path $toolRoot $binary),$true)
}}finally{$archive.Dispose()}
& (Join-Path $toolRoot 'ffmpeg.exe') -version | Select-Object -First 1
& (Join-Path $toolRoot 'ffprobe.exe') -version | Select-Object -First 1
@{source=$source;sha256=$actual;checksumVerified=$true;installedAt=[DateTime]::UtcNow.ToString('o');path=$toolRoot} | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $toolRoot 'installation.json')
Write-Output 'Installed isolated FFmpeg/FFprobe; vendor checksum matched. System PATH unchanged.'
