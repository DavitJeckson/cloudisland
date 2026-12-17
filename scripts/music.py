"""Render the original island score. Optional, only needed to change the music.
Run scripts/sing.ps1 first. Requires numpy, scipy, praat-parselmouth and ffmpeg.
"""
import json
import re
import subprocess
import sys
from functools import lru_cache
from pathlib import Path

import numpy as np
from scipy import signal
import parselmouth as pm
from parselmouth.praat import call


ROOT = Path(__file__).resolve().parents[1]
TRACKS = {t['file']: t for t in json.loads((ROOT / 'assets/music/playlist.json').read_text(encoding='utf-8'))}
SR = 32000
TAU = 2 * np.pi


def hz(n):
    return 440 * 2 ** ((n - 69) / 12)


def fade(a, attack=.003, release=.035):
    for seg, dur in [(a, attack), (a[::-1], release)]:
        k = min(len(a), int(SR * dur))
        seg[:k] *= np.linspace(0, 1, k)
    return a


@lru_cache(None)
def sing(word, note, length):
    # Slightly raise formants for a bright storybook voice. Stretch the vowel more
    # than the consonants, and write the actual melody into a new Praat pitch tier.
    sound = pm.Sound(str(ROOT / 'work/syllables' / (word + '.wav')))
    a = sound.values[0]
    # Keep the first word of the contextual recordings in sing.ps1 (Zira, rate -1).
    cut = {'a': .25, 'the': .29, 'choo': .38}.get(word)
    if cut:
        a = a[:round(cut * sound.sampling_frequency)]
    ix = np.flatnonzero(abs(a) > max(abs(a)) * .009)
    a = a[max(0, ix[0] - 330):ix[-1]+400]
    src = pm.Sound(a, sampling_frequency=sound.sampling_frequency * 1.175)
    m = call(src, 'To Manipulation', .008, 105, 480)
    pitch = call(m, 'Extract pitch tier')
    dur = call(m, 'Extract duration tier')
    span = src.duration
    start = call(pitch, 'Get time from index', 1)
    end = call(pitch, 'Get time from index', call(pitch, 'Get number of points'))
    call(pitch, 'Remove points between', 0, span)
    for u in np.linspace(0, 1, 26):
        vibrato = .011 * np.sin(TAU * 5.45 * length * u) * min(1, u * 2)
        slide = -.053 * np.exp(-18*u) - .032 * u**7
        # Slide across the syllable boundary without breaking a two-syllable word.
        n = np.interp(u, [.43, .53], note) if isinstance(note, tuple) else note
        call(pitch, 'Add point', u * span, hz(n) * (1 + vibrato + slide))
    call([pitch, m], 'Replace pitch tier')
    edge = min(1, length/span)
    stretch = (length - edge*(span-end+start))/(end-start)
    for t, factor in [(0, edge), (start, edge), (start+.01, stretch),
                      (end-.01, stretch), (end, edge), (span, edge)]:
        call(dur, 'Add point', t, factor)
    call([dur, m], 'Replace duration tier')
    out = call(m, 'Get resynthesis (overlap-add)').resample(SR).values[0].copy()
    out = signal.sosfilt(signal.butter(2, 125, btype='highpass', fs=SR, output='sos'), out)
    return fade(np.tanh(out * (.255 / np.sqrt(np.mean(out**2)))), .006, .038)


# Bass and close voicings for the thumb-picked accompaniment.
CHORDS = {
    'A': (45, 57, 61, 64), 'D': (38, 57, 62, 66), 'E': (40, 56, 59, 64),
    'F#m': (42, 57, 61, 66), 'Bm': (47, 59, 62, 66),
    'G': (43, 55, 59, 62), 'C': (36, 55, 60, 64), 'Em': (40, 55, 59, 64),
    'Am': (45, 57, 60, 64), 'F': (41, 57, 60, 65), 'Dm': (38, 57, 62, 65)
}


class Song:
    def __init__(self, track, bars, meter=4):
        self.meta = TRACKS[track+'.mp3']
        self.beat = 60 / self.meta['bpm']
        self.meter = meter
        self.score = bars.split()
        self.audio = np.zeros((int((len(self.score)*meter*self.beat + 1.65)*SR), 2))
        self.rng = np.random.default_rng(412 + list(COMPOSERS).index(track))

    def mix(self, onset, a, level, pan=0):
        idx = int((.08 + onset*self.beat)*SR)
        buf = self.audio[idx:idx+len(a)]
        buf += a[:len(buf), None] * (level*np.sqrt([1-pan, 1+pan]))

    def note(self, voice, n, at, length=1, gain=.1, pan=0):
        dur = length*self.beat
        t = np.arange(0, dur + (.45 if voice in ['bell','uke','wood'] else .09), 1/SR)
        p = TAU*hz(n)*t
        if voice == 'bass':
            a = (np.sin(p)+.37*np.sin(2*p)+.1*np.sin(3*p))*np.exp(-t*3.2)
        elif voice == 'flute':
            p += .32*np.sin(t*TAU*5)*np.minimum(t*2, 1) + .55*np.exp(-t*53)
            a = (np.sin(p)+.16*np.sin(2*p)+.04*np.sin(3*p))*(1-np.exp(-t*28))*np.exp(-.9*t)
        elif voice == 'bell':
            a = np.sin(p)*np.exp(-t*3.3)+.35*np.sin(2.01*p)*np.exp(-5*t)+.19*np.sin(3.97*p)*np.exp(-t*9)
        elif voice == 'wood':
            a = np.sin(p)*np.exp(-t*7)+.44*np.sin(3.98*p)*np.exp(-28*t)+.08*np.sin(9.3*p)*np.exp(-58*t)
        elif voice == 'keys':
            a = (np.sin(p)+.34*np.sin(2.004*p)*np.exp(-t*2)+.13*np.sin(3.01*p))*np.exp(-t*2.9)
        elif voice == 'pluck':
            a = (np.sin(p)+.4*np.sin(2*p)+.22*np.sin(3*p))*np.exp(-t*7.6)
        elif voice == 'uke':
            a = sum(np.sin(p*k + k*.17)*np.exp(-(5+k*1.9)*t)/(k**.95) for k in range(1,7))
        else:
            # Reed-like lead with a soft double and a short breath at each end.
            a = (np.sin(p)+.3*np.sin(p*1.006)+.28*np.sin(2*p)+.17*np.sin(3*p))*np.exp(-t*1.9)
        self.mix(at, fade(a, .006, .14 if voice in ['flute','reed'] else .08), gain, pan)

    def drum(self, kind, at, gain):
        t = np.arange(0, .25, 1/SR)
        if kind == 'kick':
            a = np.sin(TAU*(58*t + 2.8*(1-np.exp(-44*t))))*np.exp(-16*t)
        else:
            raw = self.rng.standard_normal(len(t))
            a = signal.sosfilt(signal.butter(2, [5000,11100] if kind=='shaker' else [950,4500],
                                             btype='bandpass', fs=SR, output='sos'), raw)
            if kind=='shaker':
                a *= np.exp(-32*t)
            else:
                a *= np.exp(-21*t)*(1.0+.53*np.cos(346*t))
                a += .32*np.sin(TAU*211*t)*np.exp(-40*t)
        self.mix(at, fade(a), gain, .22 if kind=='shaker' else -.12)

    def backing(self, style):
        waltz = self.meter == 3
        for b, symbol in enumerate(self.score):
            at = b*self.meter
            root, *chord = CHORDS[symbol]
            last = b == len(self.score)-1
            self.note('bass',root,at,1.6,.135)
            if last:
                for j,n in enumerate(chord):
                    self.note('bell',n+12,at+j*.13,2,.078,.22)
                continue
            if not waltz:
                self.note('bass', root+7, at+2, 1.25, .105)
                self.drum('kick', at, .116)
                self.drum('kick', at+2, .082)
                for k in [1,3]:
                    self.drum('clap', at+k,.061)
            for k in range(self.meter*2):
                self.drum('shaker',at+k*.5, (.015 if waltz else .023)*(1 if k%2 else .54))
            if waltz or style=='kite':
                for k,idx in enumerate(([0,1,2,1,0,2] if waltz else [0,2,1,2,0,1,2,1])):
                    self.note('uke',chord[idx]+12,at+k*.5,.65,.069,-.31)
            else:
                for off in ([.5,1.5,2.5,3.5] if style=='market' else [0,1,2.5,3]):
                    for j,n in enumerate(chord):
                        self.note('uke', n+12, at+off+j*.024,.56,.07,-.35)
            if style=='market':
                for off in [1,3]:
                    self.note('wood',chord[2],at+off,.6,.10,.36)

    def phrase(self, bar, notes, rhythm, voice, volume=.12):
        at = bar*self.meter
        for n,d in zip(notes,rhythm,strict=True):
            if n:
                self.note(voice, n, at, d*.89, volume, .19)
            at += d

    def verse(self, bar, lines, tunes):
        for j, (text, notes) in enumerate(zip(lines,tunes,strict=True)):
            words = re.findall('[a-z]+',text.lower())
            at = (bar+j*2)*4
            rhythm = [1,1,2,1,1,1.8] if len(words)==6 else [1,1,1,1,1,1,1.8]
            for word,n,d in zip(words,notes,rhythm,strict=True):
                vocal = sing(word,n,round(d*self.beat*.89,4))
                self.mix(at, vocal, .47)
                self.note('wood', n+12, at, .55, .048, .35)
                at += d
            self.note('bell',notes[-1]+12,(bar+2*j)*4+7.48,.6,.052,.27)

    def render(self):
        # Short stereo reflections to seat the voice and instruments in one space.
        mix = self.audio.copy()
        for sec,level in [(.033,.084),(.071,.063),(.136,.046),(.212,.039),(.31,.032)]:
            delay = int(sec*SR)
            mix[delay:] += self.audio[:-delay,::-1]*level
        mix = np.tanh(1.4*mix)
        mix *= .877/np.max(abs(mix))
        folder = ROOT / 'work/music'
        folder.mkdir(parents=True, exist_ok=True)
        dest = folder / self.meta['file']
        subprocess.run(['ffmpeg','-nostdin','-v','error','-y','-f','f32le','-ar',str(SR),
                        '-ac','2','-i','-','-b:a','112k',str(dest)],
                       input=mix.astype('<f4').tobytes(), check=True)
        print(dest.name, round(len(mix)/SR, 2), 'seconds, RMS', round(np.sqrt(np.mean(mix**2)),3))

def jump():
    verse = 'A A D E F#m D E A '
    song = Song('jump', 'A E '+verse+'D E '+verse+'E A')
    song.backing('jump')
    tune = [[57,61,64,66,64,61], [62,66,69,68,66,64],
            [66,64,61,57,59,61,62], [59,61,64,61,59,57]]
    for bar in [0,10,20]:
        song.phrase(bar,[69,73,76,78,76,73,71,68,69],[.5,.5,1,.5,.5,1,1,1,2],'wood',.17)
    song.verse(2,song.meta['lyrics'][:4],tune)
    song.verse(12,song.meta['lyrics'][4:],tune)
    song.render()


def sails():
    song=Song('sails','G Em C D G Em D G C G Am D Em C D G G Em C D G C D G',3)
    song.backing('sails')
    a=[[71,74,76,74],[71,67,66,64],[67,72,76,79],[78,76,74,69],
       [71,74,79,78],[76,71,67,64],[66,69,74,72],[71,69,67,0]]
    b=[[76,79,84,83],[81,79,74,71],[72,76,81,79],[78,74,69,0],
       [71,76,79,78],[76,72,67,69],[74,78,81,78],[79,74,71,0]]
    for j,mel in enumerate(a+b+a):
        song.phrase(j,mel,[1,.5,1,.5] if j%2==0 else [.5,.5,1.5,.5],
                    'flute' if j<16 else 'bell',.107)
        if j%2 and j<23:
            song.note('bell',mel[2]+12,3*j+2,.9,.043,.54)
    song.render()


def colors():
    verse='G G D G C Em D G '
    song=Song('colors','C D '+verse+'Em D '+verse+'C G')
    song.backing('kite')
    tune=[[59,59,62,62,67,66,62],[57,57,62,60,59,57,55],
          [60,60,64,67,64,62,59],[57,60,62,66,64,62,55]]
    for bar in [0,10,20]:
        song.phrase(bar,[72,76,79,76,74,72,71,69,67],[.5,.5,1,1,1,1,.5,.5,2],'bell',.097)
    song.verse(2,song.meta['lyrics'],tune)
    song.verse(12,song.meta['lyrics'],tune)
    song.render()


def market():
    song=Song('market','C Am F G C Am G C F C Dm G Am F G C C Am F G C Am G C')
    song.backing('market')
    theme=[[72,76,79,81,79,76],[76,72,69,72,76,0],[77,76,72,69,72,77],[74,71,67,71,74,0],
           [72,74,76,79,76,72],[69,72,76,81,79,76],[74,76,74,71,67,71],[72,76,79,76,72,0]]
    bridge=[[81,79,77,76,77,81],[79,76,72,74,76,0],[74,77,81,79,77,74],[71,74,79,81,79,0],
            [76,81,84,83,81,79],[77,76,72,69,72,77],[79,74,71,74,76,74],[72,67,64,67,72,0]]
    for j,mel in enumerate(theme+bridge+theme):
        song.phrase(j,mel,[.5,.5,1,.5,.5,1] if j%2==0 else [1,.5,.5,.5,1,.5],
                    'wood' if j<8 else 'reed',.13 if j<8 else .089)
        if j>=16:
            song.note('bell',mel[0]+12,j*4,.75,.047,-.34)
    song.render()


# Two bars per line. Notes are MIDI pitches and lengths are in beats.
# Paired notes keep the original consonants intact across two sung syllables.
def morning():
    return rhyme('morning', 'C G', 'C G F G Am F G C', 'F G', 'G C',
                 'bell', [72,76,79,76,74,71,67,71], [.5,.5,1,2,1,1,1,1], [
        ([60,(64,62),67,64,62], [1,3,1,1,2]),
        ([60,65,64,62,59,62], [.75,1.75,.75,1.25,1,2.5]),
        ([64,64,69,65,64,62,60], [1,1,2,1,1,.5,1.5]),
        ([62,59,57,55,(64,62),62,60], [1,.75,.75,1.5,1.5,1,1.5]),
    ], ending=([62,59,57,55,67,64,60], [1,.75,.75,1.5,1,1,2]))


def count():
    return rhyme('count', 'G D', 'G D G C Am D D G', 'C D', 'D G',
                 'wood', [67,71,74,79,78,76,74,69,74], [.5,.5,1,2,.5,.5,1,1,1], [
        ([59,(62,59),55,57,(62,60),57], [1,1.5,1.5,1,1.5,1.5]),
        ([55,59,62,64,67,64,60], [1,1,2,1,1,.5,1.5]),
        ([57,60,64,62,(60,62),66], [.75,1.25,2,.75,1.5,1.75]),
        ([62,66,69,67,64,62], [1,1,2,.75,1.25,2]),
    ], ending=([62,66,69,67,62,55], [1,1,2,1,1,2]))


def train():
    return rhyme('train', 'D A', 'D A Bm G D G A D', 'G A', 'A D',
                 'reed', [74,74,78,81,78,76,73,69,73,76], [.5,.5,1,1,1,1,.5,.5,1,1], [
        ([57,62,64,66,69,69,64], [.75,1,.5,1.75,1,1,2]),
        ([66,62,59,67,64,62], [.75,1.25,2,1,1,2]),
        ([66,64,62,(66,64),62,64,67], [1,.75,.5,1.75,1,1,2]),
        ([69,69,64,62,66,64,62], [1,1,2,.75,1,.5,1.75]),
    ])


def knock():
    return rhyme('knock', 'G D', 'G D C G Em C D G', 'C D', 'D G',
                 'flute', [71,74,79,78,74,69], [1,1,1,1.5,.5,1], [
        ([62,62,57,59], [1,2,1,2]),
        ([60,(64,60),59,62], [1,2,1,2]),
        ([64,62,59,60], [1,1,1,3]),
        ([57,62,59,55], [1,2,1,2]),
    ], meter=3)


def mouse():
    return rhyme('mouse', 'Dm A', 'Dm Am F C Dm G A Dm', 'G A', 'A Dm',
                 'pluck', [74,77,76,74,69,73,76,73,69,0], [.5,.5,.5,.5,2,.5,.5,1,1,1], [
        ([62,65,64,62,60,64,62,60], [1,.5,.5,2,1,.5,.5,2]),
        ([60,65,64,60,60,64,62,67], [.75,1,.5,1.75,.75,1,.5,1.75]),
        ([65,64,62,57,59,62,67], [1,.75,.5,1.75,1,1,2]),
        ([64,(61,59),57,64,65,64,62], [.5,1.5,.5,1.5,1,1,2]),
    ])


def snack():
    return rhyme('snack', 'F G', 'C F Dm G C Am G C', 'F G', 'G C',
                 'keys', [69,67,65,60,62,67,71,74], [1,.5,1,1.5,1,1,.5,1.5], [
        ([60,64,62,67,69,65,65], [.75,1,.5,1.75,1,1,2]),
        ([62,65,64,62,59,62,60,55], [1,.5,.5,2,1,.5,.5,2]),
        ([(64,62),67,(64,62),69], [2,2,2,2]),
        ([67,62,64,62,60], [1,2,1,1,3]),
    ], second={2:([64,67,64,69], [1.5,2.5,1.5,2.5])})


@lru_cache(None)
def course_voices():
    # Use the same role-to-file mapping as the game, including duplicate lines.
    plan = subprocess.check_output(
        ['node','-e',"process.stdout.write(JSON.stringify(require('./scripts/course.cjs').speechPlan()))"],
        cwd=ROOT)
    return {(row['role'],row['text']):row['file'] for row in json.loads(plan)}


def dialogue(song, bar):
    end=0
    for j, (role, text) in enumerate(song.meta['dialogue']):
        file = ROOT / 'assets/audio' / course_voices()[role,text]
        raw = subprocess.check_output(['ffmpeg','-v','error','-i',str(file),'-ac','1',
                                       '-ar',str(SR),'-f','f32le','-'])
        a = np.frombuffer(raw, dtype='<f4')
        ix = np.flatnonzero(abs(a) > np.max(abs(a))*.015)
        a = a[max(0,ix[0]-600):ix[-1]+1200]
        # Let a longer answer borrow space from a short question.
        duration=len(a)/SR/song.beat
        onset=min(j*song.meter, 2*song.meter-duration-.3)
        if onset<end:
            raise ValueError('Spoken exchange longer than two bars: '+text)
        song.mix(bar*song.meter+onset, a, .104/np.sqrt(np.mean(a*a)), -.13 if not j else .13)
        end=onset+duration+.25


def rhyme(name, intro, verse, bridge, coda, lead, motif, lengths, melody, *,
          meter=4, ending=None, second=None):
    song=Song(name, ' '.join((intro,verse,bridge,verse,coda)), meter)
    assert len(song.score)==22 and sum(lengths)==2*meter
    play_band(song, name)
    song.phrase(0,motif,lengths,lead,.12)
    dialogue(song,10)
    for verse_no,bar in enumerate((2,12)):
        for j, (notes, rhythm) in enumerate(melody):
            if verse_no:
                if j==3 and ending:
                    notes,rhythm=ending
                elif second and j in second:
                    notes,rhythm=second[j]
            line=song.meta['lyrics'][4*verse_no+j]
            words=re.findall("[a-z']+",line.lower())
            assert len(words)==len(notes)==len(rhythm) and sum(rhythm)==meter*2, line
            at=(bar+j*2)*meter
            for i,(word,n,d) in enumerate(zip(words,notes,rhythm,strict=True)):
                # Leave enough space for the child to hear the reply as a separate phrase.
                hold=min(1.55 if isinstance(n,tuple) else 1.34, d*(.82 if d>=1.5 else .94))
                vocal=sing(word,n,round(hold*song.beat,4))
                song.mix(at,vocal,.49)
                pitch=n[0] if isinstance(n,tuple) else n
                if i==0 or (verse_no and i%2==0):
                    song.note('wood',pitch+12,at,.46,.053,.33)
                at+=d
            song.note(lead,notes[-1]+12,at-.54,.5,.062,.3)
    # Cadence answers the opening motif and leaves room for the next track.
    final=CHORDS[coda.split()[-1]][0]+36
    song.phrase(20,[motif[-2],motif[-1],final],[1,meter-1,meter],lead,.108)
    song.render()


def play_band(song,name):
    # Different grooves for the six scenes, with quiet space for the spoken exchange.
    for bar,symbol in enumerate(song.score):
        at=bar*song.meter
        root,*chord=CHORDS[symbol]
        soft=bar in (10,11)
        song.note('bass',root,at,1.6,.092 if soft else .145)
        if bar==21 or soft:
            for j,n in enumerate(chord):
                song.note('bell' if not soft else 'keys',n+12,at+.1*j,1.8,.048,-.24)
            continue
        if name=='knock':
            for k in (1,2):
                for j,n in enumerate(chord):
                    song.note('keys',n+12,at+k+.03*j,.82,.069,-.33)
            if bar in (0,2,12):
                for k in (0,1):
                    song.note('wood',51,at+k,.27,.21,.3)
                    song.drum('clap',at+k,.047)
            continue
        song.note('bass',root+7,at+2,1,.108)
        song.drum('kick',at,.09 if name=='mouse' else .14)
        if name!='mouse':
            for k in [1,3]:
                song.drum('clap',at+k,.059)
        if name=='train':
            for k in range(8):
                song.drum('shaker',at+k*.5,.045 if k%2 else .02)
            song.drum('kick',at+2,.10)
            if bar in (0,1,20):
                for n in (69,74):
                    song.note('flute',n,at+.5,1,.055,-.4)
        elif name=='snack':
            for k in [0,.66,1.66,2,2.66,3.66]:
                song.drum('shaker',at+k,.036)
        else:
            for k in [.5,1.5,2.5,3.5]:
                song.drum('shaker',at+k,.021)
        if name in ('morning','mouse'):
            for k,idx in enumerate([0,1,2,1,0,2,1,2]):
                if name=='mouse' and k%4==2:
                    continue
                song.note('keys' if name=='morning' else 'pluck',chord[idx]+12,
                          at+k*.5,.74,.073,-.32)
        else:
            offsets={'train':[.5,1.5,2.5,3.5],'count':[0,1.5,3],'snack':[0,1.66,2.66]}
            for k in offsets[name]:
                for j,n in enumerate(chord):
                    song.note('uke',n+12,at+k+.022*j,.58,.068,-.26)
            if name=='count':
                for k in (1,2.5):
                    song.note('wood',chord[1]+12,at+k,.36,.081,.4)


COMPOSERS={f.__name__:f for f in [jump,sails,colors,market,morning,count,train,knock,mouse,snack]}

if __name__ == '__main__':
    if set(TRACKS)!={name+'.mp3' for name in COMPOSERS}:
        raise ValueError('Missing score or playlist entry')
    for file in sys.argv[1:] or TRACKS:
        COMPOSERS[Path(file).stem]()
