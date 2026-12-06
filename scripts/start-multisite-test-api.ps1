$ErrorActionPreference='Stop'
$root=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$executable=Join-Path $root 'node_modules\node\bin\node.exe'
$pidFile=Join-Path $root 'artifacts\multisite\test-api.pid'
if(Test-Path -LiteralPath $pidFile){$testProcess=Get-CimInstance Win32_Process -Filter "ProcessId=$([int]([IO.File]::ReadAllText($pidFile)))";if($testProcess -and $testProcess.ExecutablePath -eq $executable -and $testProcess.CommandLine.Contains('scripts/multisite-test-server.ts')){Stop-Process -Id $testProcess.ProcessId}}
if($args -contains '--stop'){Write-Output 'Stopped owned mock-provider acceptance API';exit}
Set-Location -LiteralPath $root
$env:VB_MOCK_PROVIDERS='true'
$process=Start-Process -FilePath $executable -ArgumentList @('--import','tsx','scripts/multisite-test-server.ts') -WorkingDirectory $root -WindowStyle Hidden -RedirectStandardOutput (Join-Path $root 'artifacts\multisite\test-api.log') -RedirectStandardError (Join-Path $root 'artifacts\multisite\test-api-error.log') -PassThru
[IO.File]::WriteAllText($pidFile,[string]$process.Id)
Write-Output 'Started owned real-auth mock-provider acceptance API'
