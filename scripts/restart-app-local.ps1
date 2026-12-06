$ErrorActionPreference='Stop'
$taskRoot=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$expectedExecutable=Join-Path $taskRoot 'node_modules\node\bin\node.exe'
foreach($component in @('api','worker')){
 $pidFile=Join-Path $taskRoot "artifacts\app\$component.pid"
 if(Test-Path -LiteralPath $pidFile){
  $ownedProcessId=[int]([IO.File]::ReadAllText($pidFile))
  $ownedProcess=Get-CimInstance Win32_Process -Filter "ProcessId=$ownedProcessId"
  $moduleName=if($component -eq 'api'){'server/main.ts'}else{'server/worker.ts'}
  if($ownedProcess -and $ownedProcess.ExecutablePath -eq $expectedExecutable -and $ownedProcess.CommandLine.Contains($moduleName)){Stop-Process -Id $ownedProcessId}
 }
}
Set-Location -LiteralPath $taskRoot
& $expectedExecutable scripts/start-app-local.mjs --worker
