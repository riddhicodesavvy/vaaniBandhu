$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Speech
$taskAudioRoot=Join-Path (Split-Path $PSScriptRoot -Parent) 'artifacts/v2/audio'
New-Item -ItemType Directory -Force -Path $taskAudioRoot | Out-Null
$taskSamples=@{
 'today'='What is my work today?'
 'yes'='Yes.'
 'acknowledge'='Acknowledge my task.'
 'teachback'='I will use protective equipment. I will respect the restricted area. I will obtain supervisor clearance.'
 'start'='Start my task.'
 'blocker'='I cannot continue because the mock materials are missing.'
 'finished'='I have finished my task.'
 'earnings'='How much have I earned?'
 'assign'='Assign painting work to Rahul.'
 'painter'='Rahul the painter.'
 'details'='The task title is Review mock paint. The instructions are to review the fictional painting materials only. The location is Block A. Start tomorrow at nine in the morning, and end tomorrow at ten in the morning. No separate safety clearance is required.'
 'question'='Ask my contractor where the materials are.'
 'incident'='Fictional demonstration only. Someone is injured near Block A. Identity and clinical details are unknown.'
 'hospital-ack'='Acknowledge receipt of this handover.'
}
foreach($taskEntry in $taskSamples.GetEnumerator()){
 $taskSynth=New-Object System.Speech.Synthesis.SpeechSynthesizer
 try{$taskSynth.Rate=0;$taskSynth.SetOutputToWaveFile((Join-Path $taskAudioRoot ($taskEntry.Key+'.wav')));$taskSynth.Speak($taskEntry.Value)}finally{$taskSynth.Dispose()}
}
Write-Output 'Created fictional synthetic speech fixtures. No personal data or credentials.'
