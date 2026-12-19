param([string] $Cases, [string] $OutDir)
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Speech
$voice=New-Object System.Speech.Synthesis.SpeechSynthesizer
$info=$voice.GetInstalledVoices()|Where-Object {$_.Enabled -and $_.VoiceInfo.Culture.Name -eq 'zh-CN'} |Select-Object -First 1
if(-not $info){throw 'zh-CN voice not found'}
$voice.SelectVoice($info.VoiceInfo.Name)
Write-Output $info.VoiceInfo.Name
$format=New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(16000,[System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen,[System.Speech.AudioFormat.AudioChannel]::Mono)
$i=0
foreach($row in (Get-Content -Raw -LiteralPath $Cases -Encoding UTF8|ConvertFrom-Json)){
 $voice.Rate=$i%3-1
 $i++
 $voice.SetOutputToWaveFile((Join-Path $OutDir "$i.wav"),$format)
 $voice.Speak([string]$row.sentence)
 $voice.SetOutputToNull()
}
$voice.Dispose()
