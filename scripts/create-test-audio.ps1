$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$samplePath = Join-Path (Split-Path $PSScriptRoot -Parent) 'artifacts/audio/groq-test.wav'
New-Item -ItemType Directory -Force -Path (Split-Path $samplePath -Parent) | Out-Null
$synthesizer = New-Object System.Speech.Synthesis.SpeechSynthesizer
try {
    $synthesizer.SetOutputToWaveFile($samplePath)
    $synthesizer.Speak('Hello. This is a short infrastructure verification sample.')
} finally { $synthesizer.Dispose() }
Write-Output 'Created non-sensitive local speech sample.'
