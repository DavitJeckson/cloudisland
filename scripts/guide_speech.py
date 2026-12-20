"""Prepare and proofread the offline Chinese prompts using Bailian Qwen3."""
import argparse
import base64
import getpass
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys

import requests

ROOT = Path(__file__).resolve().parents[1]
AUDIO = ROOT / 'assets/audio'
WORK = ROOT / 'work/guide-speech'
TTS = 'qwen3-tts-flash'
ASR = 'qwen3-asr-flash'
VOICE = 'Cherry'
BASE = 'https://dashscope.aliyuncs.com'
TIPS = json.loads((AUDIO / 'tips.json').read_text('utf8'))


def ffmpeg(source, *opts):
    return subprocess.check_output(['ffmpeg', '-nostdin', '-v', 'error', *source, *opts])


def post(client, path, body, stream=False):
    headers = {'X-DashScope-SSE': 'enable'} if stream else {}
    response = client.post(BASE + path, json=body, headers=headers, stream=stream,
                           timeout=(10, 50), allow_redirects=False)
    if response.status_code != 200:
        try:
            info = response.json()
            code = info.get('code') or info.get('error', {}).get('code')
        except ValueError:
            code = 'unknown'
        response.close()
        raise RuntimeError(f'HTTP {response.status_code} ({code})')
    return response


def generate(client, text, target):
    args = {'model': TTS, 'input': {'text': text, 'voice': VOICE, 'language_type': 'Chinese'}}
    pcm = bytearray()
    finished = False
    with post(client, '/api/v1/services/aigc/multimodal-generation/generation', args, True) as r:
        for line in r.iter_lines():
            if not line.startswith(b'data:'):
                continue
            packet = json.loads(line[5:])
            if packet.get('code'):
                raise RuntimeError(packet['code'])
            out = packet['output']
            chunk = (out.get('audio') or {}).get('data')
            if chunk:
                pcm.extend(base64.b64decode(chunk))
            finished |= out.get('finish_reason') == 'stop'
    if pcm.startswith(b'RIFF') and pcm[8:12] == b'WAVE':
        pcm = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', 'pipe:0', '-ac', '1',
                                       '-ar', '24000', '-f', 's16le', 'pipe:1'], input=pcm)
    if not finished or len(pcm) < 48000 or len(pcm) % 2:
        raise RuntimeError(f'Incomplete audio: {len(pcm)} bytes')
    target.write_bytes(pcm)


def render(raw, target):
    source = ['-f', 's16le', '-ar', '24000', '-ac', '1', '-i', str(raw)]
    # Measure the entire short phrase. A transient at the start should not
    # determine the playback level of a two-second clip.
    fade = 'afade=t=in:d=0.015'
    stats = subprocess.run(['ffmpeg', '-nostdin', '-hide_banner', *source, '-af',
                            fade + ',ebur128', '-f', 'null', '-'],
                           stderr=subprocess.PIPE, check=True).stderr.decode('utf8', 'replace')
    level = float(re.findall(r'I:\s*(-?[0-9.]+) LUFS', stats)[-1])
    if not -45 < level < 0:
        raise RuntimeError('Unusable voice level')
    filters = (f'{fade},volume={-17-level:.1f}dB,apad=pad_dur=0.12,'
               'alimiter=limit=0.76:attack=5:release=60:level=false:latency=true')
    ffmpeg(source, '-y', '-af', filters, '-b:a', '128k', str(target))


def transcribe(client, clip):
    wav = ffmpeg(['-i', str(clip)], '-ar', '16000', '-ac', '1', '-f', 'wav', 'pipe:1')
    uri = 'data:audio/wav;base64,' + base64.b64encode(wav).decode()
    audio = {'type': 'input_audio', 'input_audio': {'data': uri}}
    args = {'model': ASR, 'messages': [{'role': 'user', 'content': [audio]}],
            'asr_options': {'language': 'zh', 'enable_itn': False}, 'stream': False}
    with post(client, '/compatible-mode/v1/chat/completions', args) as r:
        return r.json()['choices'][0]['message']['content'].strip()


def clean(text):
    return re.sub(r'\W', '', text)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=['sample', 'generate', 'install'])
    args = parser.parse_args()
    WORK.mkdir(parents=True, exist_ok=True)
    client = requests.Session()
    client.trust_env = False
    if args.action != 'install':
        key = os.environ.pop('DASHSCOPE_API_KEY', '')
        if not key:
            if not sys.stdin.isatty():
                sys.exit('Set DASHSCOPE_API_KEY or run in a terminal.')
            key = getpass.getpass('Bailian API key: ').strip()
        if not key:
            sys.exit('Missing key.')
        client.headers['Authorization'] = 'Bearer ' + key
    files = []
    for i, (name, text) in enumerate(TIPS.items()):
        if args.action == 'sample' and name != 'mole':
            continue
        stamp = hashlib.sha256((TTS + VOICE + text).encode()).hexdigest()[:12]
        target = WORK / f'{name}-{stamp}.mp3'
        raw = target.with_suffix('.pcm')
        if args.action != 'install':
            if not raw.exists():
                generate(client, text, raw)
            if not target.exists():
                render(raw, target)
        digest = hashlib.sha256(target.read_bytes()).hexdigest()[:12]
        transcript = target.with_suffix('.' + digest + '.txt')
        if args.action != 'install':
            if not transcript.exists():
                transcript.write_text(transcribe(client, target), 'utf8')
        heard = transcript.read_text('utf8')
        duration = len(ffmpeg(['-i', str(target)], '-f', 's16le', 'pipe:1')) / 48000
        # The rest message uses natural Mandarin erhua in the recording.
        spoken = heard.replace('一会儿', '一会') if name == 'rest' else heard
        ok = clean(text) == clean(spoken) and (0.35 if name == 'answer' else 1) < duration < 14
        print(i, name, round(duration, 2), heard, 'OK' if ok else 'REVIEW', flush=True)
        if ok:
            files.append((target, AUDIO / f'{i}-Guide.mp3'))
    if args.action == 'install':
        if len(files) != len(TIPS):
            sys.exit('Review mismatched recordings before installing.')
        for src, dest in files:
            shutil.copyfile(src, dest)


if __name__ == '__main__':
    main()
