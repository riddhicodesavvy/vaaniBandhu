param([ValidateSet('before','after')] [string]$Phase='after')
$ErrorActionPreference='Stop'
$taskRoot=(Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$evidence=Join-Path $taskRoot 'artifacts/p1/docker'
New-Item -ItemType Directory -Force $evidence | Out-Null
$stores=@{}
foreach($store in @('CurrentUser','LocalMachine')){$stores[$store]=@(Get-ChildItem -LiteralPath ('Cert:\'+$store+'\Root') | Select-Object Subject,Issuer,Thumbprint,FriendlyName)}
$stores | ConvertTo-Json -Depth 5 | Set-Content (Join-Path $evidence ('windows-roots-'+$Phase+'.json'))
$matching=@($stores.Values | ForEach-Object {$_} | Where-Object {$_.Subject -match 'Keploy|My Custom CA' -or $_.Issuer -match 'Keploy' -or $_.FriendlyName -match 'Keploy'})
$unchanged=$true
if($Phase -eq 'after'){$before=Get-Content (Join-Path $evidence 'windows-roots-before.json') -Raw | ConvertFrom-Json;foreach($store in @('CurrentUser','LocalMachine')){$old=@($before.$store.Thumbprint | Sort-Object);$current=@($stores[$store].Thumbprint | Sort-Object);if(($old -join ',') -ne ($current -join ',')){$unchanged=$false}}}
@{phase=$Phase;matchingKeployRoots=$matching.Count;rootThumbprintsUnchanged=$unchanged;trustWriteCommandsExecuted=$false} | ConvertTo-Json | Set-Content (Join-Path $evidence ('trust-verification-'+$Phase+'.json'))
if($matching.Count -or -not $unchanged){throw 'Windows certificate inventory changed or contains a matching Keploy entry. Stop and investigate; no trust modifications will be performed.'}
Write-Output ('Windows Root stores verified read-only: no Keploy entry; unchanged='+$unchanged)
