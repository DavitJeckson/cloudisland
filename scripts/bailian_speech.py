"""Generate offline classroom audio using Qwen Audio. Requires Python requests."""
import base64
import json
import os
import argparse
import getpass
import shutil
import sys
import time
import subprocess
import hashlib
import re
import random
import numpy as np
import threading
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parents[1]
WORK = ROOT / 'work' / 'bailian'
WORK.mkdir(parents=True, exist_ok=True)
MODEL = 'qwen-audio-3.1-tts-plus'
API = 'https://dashscope.aliyuncs.com/api/v1/services/audio/tts/SpeechSynthesizer'
local = threading.local()
KEY = os.environ.pop('DASHSCOPE_API_KEY', '')


def synthesize(params):
    if not hasattr(local, 'client'):
        local.client = requests.Session()
        local.client.trust_env = False
    headers = {'Authorization': 'Bearer ' + KEY, 'X-DashScope-SSE': 'enable'}
    with local.client.post(API, json={'model': MODEL, 'input': params}, headers=headers,
                           stream=True, timeout=(10, 55), allow_redirects=False) as r:
        if not r.ok:
            raise RuntimeError('HTTP '+str(r.status_code))
        audio = bytearray()
        complete = False
        for line in r.iter_lines():
            if not line.startswith(b'data:'):
                continue
            try:
                event = json.loads(line[5:])
            except ValueError:
                raise RuntimeError('Stream format error')
            if 'code' in event:
                raise RuntimeError(event['code'])
            out = event['output']
            chunk = (out.get('audio') or {}).get('data')
            if chunk:
                audio.extend(base64.b64decode(chunk))
            complete |= out.get('finish_reason') == 'stop'
        if not complete or len(audio) < 800:
            raise RuntimeError(f'Incomplete {complete} {len(audio)}')
        return audio


CAST = json.loads((ROOT/'assets/audio/cast.json').read_text('utf8'))
PLAN = json.loads(subprocess.check_output(['node', '-e',
    "console.log(JSON.stringify(require('./scripts/course.cjs').speechPlan()))"], cwd=ROOT))
CACHE = WORK / 'cache'
CACHE.mkdir(exist_ok=True)
STOP = threading.Event()


def options(item):
    text = item['text']
    voice, _, style = CAST[item['role']]
    chinese = bool(re.search(r'[\u3400-\u9fff]', text))
    lang = 'zh' if chinese else 'en'
    direction = '用标准普通话，吐字清晰，语速舒缓。' if chinese else '用标准美式英语，发音准确清晰，语速稍慢，适合儿童跟读。'
    if not chinese:
        # Isolated short words and letter names can otherwise be treated as abbreviations.
        text = {'an':'Ann.', 'j':'Jay.', 'l':'El.',  'i':'Eye.', 'k':'Kay.',
                'r':'Are.', 's':'Ess.', 't':'Tee.', 'u':'You.', 'P':'Pee.', 'S':'Ess.'}.get(text,text)
        text = re.sub(r'\bMr\b\.?', 'Mister', text).replace('pencil-case','pencil case').replace('living-room','living room').replace('ice-cream','ice cream')
        if text in ('P, S','I, J, K, L, M','Q, R, S, T, U'):
            text = '. '.join(text.split(', '))+'.'
    return dict(text=text, voice=voice+'_v3.1', format='pcm', sample_rate=24000,
                seed=321, language_hints=[lang], enable_llm_tn=False,
                instruction=direction+style+'。')


def pieces(item):
    # Never ask the Chinese front end to guess how to read an English phonics clue.
    text = item['text']
    if text == 'P, S':
        return ['P','S']
    if text.startswith(('听 plane','听 scooter')):
        word, rest = text[2:].split('，')
        return ['听一听。',word,rest]
    if text.startswith('m　和 mum'):
        return ['M. Mum.', '哪种动物和它的开头相同？']
    if text.startswith('q 和 u '):
        return ['Q. U.', '这两个字母在一起，哪一个是鸭子的叫声？']
    if re.match('[ijklmrstu]　', text):
        return text.split('　',1)
    return [text]


def paths(item):
    params = options(item) if len(pieces(item))==1 else [options(dict(item,text=t)) for t in pieces(item)]
    key = hashlib.sha256(json.dumps([MODEL,params],sort_keys=True).encode()).hexdigest()
    return CACHE/(key+'.pcm'), WORK/item['file']


def render(item):
    raw, target = paths(item)
    x = np.fromfile(raw, dtype='<i2').astype(float)
    if len(x)<4800 or np.max(np.abs(x))<200:
        raise RuntimeError('Short or silent clip')
    if item['text'] == '可以说':
        # Fade the quiet breath after the last voiced syllable before the answer.
        frames = x[:len(x)//480*480].reshape(-1,480)
        rms = np.sqrt(np.mean(frames**2,axis=1))
        end = (np.flatnonzero(rms > rms.max()*.07)[-1]+1)*480
        tail = min(len(x)-end,1440)
        x[end:end+tail] *= np.linspace(1,0,tail)
        x[end+tail:] = 0
    pitch = CAST[item['role']][1]
    # Small pitch shifts separate characters using the same base voice.
    # Limit peaks and add a short protective tail for mobile playback.
    filters = (f'asetrate={round(24000*pitch)},aresample=24000,atempo={1/pitch},'
               'apad=pad_dur=0.13,alimiter=limit=0.88:level=false:latency=true')
    gain = min(.82*32767/np.max(np.abs(x)),.11*32767/np.sqrt(np.mean(x*x)))
    pcm = np.clip(x*gain,-32767,32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg','-nostdin','-loglevel','error','-y','-f','s16le','-ar','24000',
                    '-ac','1','-i','pipe:0','-af',filters,'-c:a','libmp3lame','-b:a','96k',
                    str(target)],input=pcm,check=True)


def download(item):
    data = []
    for t in pieces(item):
        part = dict(item,text=t)
        raw,_ = paths(part)
        if not raw.exists():
            audio = synthesize(options(part))
            if len(audio)<9600 or len(audio)%2:
                raise RuntimeError('Invalid PCM')
            tmp = raw.with_suffix('.tmp'+str(threading.get_ident()))
            tmp.write_bytes(audio)
            tmp.replace(raw)
        data.append(raw.read_bytes())
    if len(data)>1:
        paths(item)[0].write_bytes(bytes(4800).join(data))


def make(item):
    raw, target = paths(item)
    for attempt in range(9):
        if STOP.is_set():
            return
        try:
            if not raw.exists():
                download(item)
            if not target.exists() or target.stat().st_mtime<=raw.stat().st_mtime or len(pieces(item))>1:
                render(item)
            return
        except (requests.RequestException,RuntimeError) as exc:
            msg = str(exc) if isinstance(exc,RuntimeError) else type(exc).__name__
            if msg in ('HTTP 400','HTTP 401','HTTP 403') or attempt==8:
                STOP.set()
                print(item['file'],msg,flush=True)
                return
            if attempt==2:
                print('retry',item['file'],msg,flush=True)
            time.sleep(min(10,2**attempt)+random.random())


def install():
    # Verify the entire batch before replacing any source audio. No API calls.
    def verify(item):
        raw, target = paths(item)
        if not raw.is_file():
            raise FileNotFoundError(item['file']+' needs generation')
        render(item)
        data = subprocess.check_output(['ffmpeg','-v','error','-xerror','-i',str(target),
                                       '-f','s16le','-ar','24000','-ac','1','pipe:1'])
        x = np.frombuffer(data,dtype='<i2').astype(float)
        duration = len(x)/24000
        if not (.35<duration<30 and abs(duration-raw.stat().st_size/48000)<.32
                and np.max(np.abs(x))<32767 and np.mean(x*x)>10000):
            raise ValueError('Check level or timing of '+item['file'])
        return duration

    with ThreadPoolExecutor(5) as pool:
        seconds = sum(pool.map(verify,PLAN))
    for item in PLAN:
        target = paths(item)[1]
        shutil.copyfile(target, ROOT/'assets/audio'/target.name)
    print(f'Installed {len(PLAN)} verified clips ({seconds:.1f}s)')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('mode', choices=['sample','generate','install'])
    parser.add_argument('--text', help='Generate or install only this exact course line across the cast.')
    args = parser.parse_args()
    if args.text is not None:
        if args.mode == 'sample':
            parser.error('--text is only supported for generate and install')
        PLAN = [item for item in PLAN if item['text'] == args.text]
        if not PLAN:
            parser.error('No matching course line')
    if not all(re.fullmatch(r'\d+(-[A-Za-z]+)?\.mp3',x['file']) for x in PLAN):
        sys.exit('Check prompts.json and cast before generating clips.')
    if args.mode=='install':
        install()
        sys.exit()
    if not KEY:
        KEY=getpass.getpass('Bailian API Key: ')
    if not KEY:
        sys.exit('No key supplied.')
    jobs = PLAN
    if args.mode=='sample':
        jobs = [next(x for x in PLAN if x['role']==role and x['text']==text)
                for role,text in [('Lolo','Good morning.'),('Sunny',"I'm Sunny."),('Tango','one'),('Pip','eraser')]]
        jobs += [next(x for x in PLAN if x['role']=='Lolo' and re.search('[一-龥]',x['text']))]
    print(len(jobs),'clips',flush=True)
    with ThreadPoolExecutor(3) as pool:
        for index,_ in enumerate(pool.map(make,jobs),1):
            if STOP.is_set():
                sys.exit(1)
            if index%40==0 or len(jobs)<10:
                print(index,jobs[index-1]['file'],flush=True)
    print('Ready',len(jobs),flush=True)
