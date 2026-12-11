param([ValidateSet('requirements','build','download','start','stop')][string]$Mode='requirements',[switch]$Gpu,[switch]$AcknowledgeResources)
$ErrorActionPreference='Stop'
$taskRoot=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
Set-Location -LiteralPath $taskRoot
Write-Output 'Indic Parler: gated 3.75 GB primary weights plus tokenizer/cache and multi-GB runtime image. Plan >=16 GB host RAM (24-32 GB preferable); GPU mode needs compatible NVIDIA Docker support and an estimated 8-12 GB VRAM. These are planning estimates, not benchmarks.'
if($Mode -eq 'requirements'){exit 0}
if(-not $AcknowledgeResources){throw 'Read docs/INDIC_PARLER_TTS_SETUP.md and rerun with -AcknowledgeResources. Nothing was downloaded or started.'}
$compose=@('compose','--env-file','.env','-f','infra/indic-parler/compose.yaml')
if($Gpu){$compose+=@('-f','infra/indic-parler/compose.gpu.yaml')}
switch($Mode){
 'build' {& docker @compose --profile tts build indic-parler}
 'download' {
  if(-not(Test-Path -LiteralPath '.secrets/indic-parler/hf-token')){throw 'Accept the model gate and store a read-only HF token privately in .secrets/indic-parler/hf-token first.'}
  # Download-only profile has no model initialization or inference code path.
  & docker @compose --profile download run --rm -e INDIC_PARLER_DOWNLOAD_AUTHORIZED=true download
 }
 'start' {
  $config=[IO.File]::ReadAllText((Join-Path $taskRoot '.env'))
  foreach($flag in @('TTS_LIVE_CALLS_ENABLED','SARVAM_SYNTHESIS_ENABLED','INDIC_PARLER_ENABLED')){if($config -notmatch ('(?m)^'+$flag+'=true\r?$')){throw ($flag+' must be explicitly enabled for manual inference. No container started.')}}
  if(-not(Test-Path -LiteralPath '.secrets/indic-parler/service-token')){throw 'Private service token file is missing.'}
  & docker @compose --profile tts up -d --no-build --no-deps indic-parler
 }
 'stop' {& docker @compose --profile tts stop indic-parler}
}
if($LASTEXITCODE -ne 0){throw 'Dedicated TTS command failed. Existing n8n/Keploy resources were not targeted.'}
