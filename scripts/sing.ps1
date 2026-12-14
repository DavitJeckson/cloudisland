# Optional production step. Render a small bank of English syllables for the score.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$tracks = Get-Content -Raw -Encoding utf8 (Join-Path $root 'assets/music/playlist.json') | ConvertFrom-Json
$dir = New-Item -ItemType Directory -Force -Path (Join-Path $root 'work/syllables')
$voice = New-Object -ComObject SAPI.SpVoice
$english = $voice.GetVoices('Language=409')
if (!$english.Count) { throw 'English SAPI voice required.' }
$voice.Voice = $english.Item(0)
$voice.Rate = -1
$words = ($tracks.lyrics -join ' ').ToLowerInvariant() -split '[^a-z]+' | Sort-Object -Unique
foreach ($word in $words) {
    if (!$word) { continue }
    $stream = New-Object -ComObject SAPI.SpFileStream
    $stream.Open((Join-Path $dir.FullName "$word.wav"), 3, $false)
    try {
        $voice.AudioOutputStream = $stream
        $null = $voice.Speak($word, 16)
    } finally {
        $stream.Close()
    }
}
