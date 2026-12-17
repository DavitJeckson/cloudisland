# Optional production step. Render a small bank of English syllables for the score.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$tracks = Get-Content -Raw -Encoding utf8 (Join-Path $root 'assets/music/playlist.json') | ConvertFrom-Json
$dir = New-Item -ItemType Directory -Force -Path (Join-Path $root 'work/syllables')
$voice = New-Object -ComObject SAPI.SpVoice
$english = $voice.GetVoices('Language=409')
if (!$english.Count) { throw 'English SAPI voice required.' }
$voice.Voice = $english.Item(0)
foreach ($v in $english) {
    if ($v.GetDescription() -like '*Zira*') { $voice.Voice = $v; break }
}
$voice.Rate = -1
# Use the unstressed article before consonants. Isolated words otherwise
# get the dictionary reading ("ay", "thee"), and "choo" can sound like "shoe".
$context = @{ a = 'a book'; the = 'the book'; choo = 'choo choo' }
$words = ($tracks.lyrics -join ' ').ToLowerInvariant() -split "[^a-z']+" | Sort-Object -Unique
foreach ($word in $words) {
    if (!$word) { continue }
    $stream = New-Object -ComObject SAPI.SpFileStream
    $stream.Open((Join-Path $dir.FullName "$word.wav"), 3, $false)
    try {
        $voice.AudioOutputStream = $stream
        $spoken = if ($context.ContainsKey($word)) { $context[$word] } else { $word }
        $null = $voice.Speak($spoken, 16)
    } finally {
        $stream.Close()
    }
}
