# Optional local rendering for the bilingual lessons. Only write review files to work/audio.
param([int[]]$Ids)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$lines = Get-Content -Raw -Encoding utf8 (Join-Path $root 'assets/audio/prompts.json') | ConvertFrom-Json
$overrides = Get-Content -Raw -Encoding utf8 (Join-Path $root 'assets/audio/pronunciations.json') | ConvertFrom-Json
if (!$Ids) { $Ids = 279..($lines.Count - 1) }
$out = New-Item -ItemType Directory -Force -Path (Join-Path $root 'work/audio')
$voice = New-Object -ComObject SAPI.SpVoice
$voices = @{}
foreach ($v in $voice.GetVoices()) { $voices[$v.GetAttribute('Language')] = $v }
foreach ($id in $Ids) {
    if ($id -lt 0 -or $id -ge $lines.Count) { throw "Unknown prompt $id" }
    $line = $lines[$id]
    $lang = if ($line -match '[\u3400-\u9fff]') { '804' } else { '409' }
    if (!$voices[$lang]) { throw "Install a local SAPI voice for language $lang first." }
    $voice.Voice = $voices[$lang]
    $voice.Rate = if ($lang -eq '804') { -1 } else { 0 }
    if ($overrides.$line) { $line = $overrides.$line }
    $line = $line -replace '-', ' ' -replace '\bMr ', 'Mister ' -replace '\bGao\b', 'Gow'
    $wav = Join-Path $out.FullName "$id.wav"
    $mp3 = Join-Path $out.FullName "$id.mp3"
    $stream = New-Object -ComObject SAPI.SpFileStream
    $stream.Open($wav, 3, $false)
    try {
        $voice.AudioOutputStream = $stream
        $null = $voice.Speak($line, 16)
    } finally {
        $stream.Close()
    }
    ffmpeg -nostdin -loglevel error -y -i $wav -af 'highpass=f=80,volume=1.5,alimiter=limit=0.9,apad=pad_dur=0.1' -ar 22050 -b:a 56k $mp3
    if ($LASTEXITCODE -ne 0) { throw "Encoding failed for prompt $id" }
}
Write-Output "Rendered $($Ids.Count) clips under work/audio."
