param([ValidateSet('setup','record','replay')] [string]$Mode='setup',[string]$TestSet='')
$ErrorActionPreference='Stop'
$taskRoot=(Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
Set-Location -LiteralPath $taskRoot
$evidence=Join-Path $taskRoot 'artifacts/p1/docker'
New-Item -ItemType Directory -Force $evidence | Out-Null
$cli=Join-Path $taskRoot 'artifacts/p1/tools/keploy-native.exe'
$compose=@('compose','-f','infra/keploy/compose.test.yaml')
function DockerChecked([string[]]$Arguments){& docker @Arguments; if($LASTEXITCODE -ne 0){throw 'Dedicated Docker test command failed.'}}
function ReadSharedLog([string]$Path){
 $stream=[IO.File]::Open($Path,[IO.FileMode]::Open,[IO.FileAccess]::Read,[IO.FileShare]::ReadWrite)
 $reader=[IO.StreamReader]::new($stream)
 try{return $reader.ReadToEnd()}finally{$reader.Dispose();$stream.Dispose()}
}
if($Mode -eq 'setup'){
 if(-not(Test-Path (Join-Path $evidence 'windows-roots-before.json'))){& "$PSScriptRoot/check-windows-trust.ps1" -Phase before}else{& "$PSScriptRoot/check-windows-trust.ps1" -Phase after}
 & docker network inspect vaanibandhu-keploy-bridge *> $null
 if($LASTEXITCODE -ne 0){DockerChecked (@('network','create','--driver','bridge','--label','vaanibandhu.purpose=isolated-keploy-tests','vaanibandhu-keploy-bridge'))}
 DockerChecked ($compose+@('config','--quiet'))
 DockerChecked ($compose+@('build'))
 DockerChecked ($compose+@('up','-d','--wait','db','mock'))
 DockerChecked ($compose+@('run','--rm','--no-deps','seed'))
 DockerChecked ($compose+@('run','--rm','--no-deps','seed','node','--import','tsx','tests/docker/reset.ts','before'))
 exit 0
}
if(-not(Test-Path $cli)){throw 'The existing verified Keploy CLI is missing.'}
& "$PSScriptRoot/check-windows-trust.ps1" -Phase after
DockerChecked (@('compose','-f','infra/keploy/compose.capture.yaml','stop','app'))
DockerChecked ($compose+@('run','--rm','--no-deps','seed','node','--import','tsx','tests/docker/reset.ts','before'))
if($Mode -eq 'replay'){
 & node_modules\.bin\node.cmd scripts/p1/scan-keploy.mjs
 if($LASTEXITCODE -ne 0){throw 'Recording privacy check failed; replay not started.'}
 DockerChecked ($compose+@('stop','mock'))
}
$log=Join-Path $evidence ($Mode+'.log');$err=Join-Path $evidence ($Mode+'-stderr.log')
$keployArgs=@($(if($Mode -eq 'record'){'record'}else{'test'}),'--config-path','infra/keploy','--cmd-type','docker-compose','--container-name','vaanibandhu-keploy-app','--network-name','vaanibandhu-keploy-bridge','--pass-through-ports','5432')
if($Mode -eq 'record'){$keployArgs+=@('--record-timer','90s','--disableAutoReplay','--upstream-tls-verify')}else{$keployArgs+=@('--disableMockUpload','--disableReportUpload')}
if($TestSet){if($TestSet -notmatch '^test-set-[0-9]+$'){throw 'Invalid isolated test set name.'};$keployArgs+=@('--test-sets',$TestSet)}
$beforePrompts=@(Get-Process | Where-Object {$_.MainWindowTitle -match 'Security Warning|Certificate Installation'} | Select-Object -ExpandProperty Id)
$process=Start-Process -FilePath $cli -ArgumentList $keployArgs -WorkingDirectory $taskRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput $log -RedirectStandardError $err
# Keep the native process handle alive so Windows PowerShell retains ExitCode.
$taskKeployHandle=$process.Handle
$exercised=$false
try{
 while(-not $process.HasExited){
  $text=((ReadSharedLog $log)+(ReadSharedLog $err))
  $newPrompt=@(Get-Process | Where-Object {$_.Id -notin $beforePrompts -and $_.MainWindowTitle -match 'Security Warning|Certificate Installation'})
  if($newPrompt.Count -or $text -match 'certutil[^\r\n]*-addstore|Windows[^\r\n]*(?:Root store|certificate store)|install[^\r\n]*Windows[^\r\n]*certificate'){
   Stop-Process -Id $process.Id
   & docker compose -f infra/keploy/compose.capture.yaml stop app *> $null
   throw 'Stopped unexpected Windows certificate operation. Investigate Docker detection; never approve the prompt.'
  }
  if($Mode -eq 'record' -and -not $exercised){try{$ready=Invoke-WebRequest http://127.0.0.1:3131/api/health -UseBasicParsing -TimeoutSec 1}catch{$ready=$null};if($ready -and $ready.StatusCode -eq 200){DockerChecked ($compose+@('run','--rm','--no-deps','seed','node','tests/docker/exercise.mjs'));$exercised=$true}}
  Start-Sleep -Seconds 1;$process.Refresh()
 }
 $process.WaitForExit()
 if($process.ExitCode -ne 0){throw ('Keploy '+$Mode+' failed; see local logs.')}
 if($Mode -eq 'record' -and -not $exercised){throw 'No APIs exercised; empty recording cannot pass.'}
}finally{
 if(-not $process.HasExited){Stop-Process -Id $process.Id}
 & "$PSScriptRoot/check-windows-trust.ps1" -Phase after
 if($Mode -eq 'replay'){$taskPreviousPreference=$ErrorActionPreference;try{$ErrorActionPreference='Continue';& docker @compose start mock *> $null}finally{$ErrorActionPreference=$taskPreviousPreference}}
}
& node_modules\.bin\node.cmd scripts/p1/scan-keploy.mjs
if($LASTEXITCODE -ne 0){throw 'Recording/report privacy check failed.'}
if($Mode -eq 'replay'){
 & node_modules\.bin\node.cmd scripts/p1/check-keploy-rate-policy.mjs
 if($LASTEXITCODE -ne 0){throw 'Rate-policy semantic check failed.'}
 if($TestSet){& node_modules\.bin\node.cmd scripts/p1/check-keploy-commit-clock.mjs $TestSet;if($LASTEXITCODE -ne 0){throw 'Commit-clock policy check failed.'}}
}
DockerChecked ($compose+@('run','--rm','--no-deps','seed','node','--import','tsx','tests/docker/reset.ts','after'))
Write-Output ('Docker-only Keploy '+$Mode+' completed; inspect actual counts/results before acceptance.')
