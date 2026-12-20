"""Generate candidate offline speech with the built-in CosyVoice SFT speakers.
Run inside the upstream CosyVoice Python environment. No API or voice cloning.
"""
import argparse, base64, json, os, re, subprocess, sys, tempfile
from pathlib import Path

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('checkout', type=Path)
parser.add_argument('model', type=Path)
parser.add_argument('--samples-only', action='store_true')
args = parser.parse_args()
checkout, model = args.checkout.resolve(), args.model.resolve()
sys.path[:0] = [str(checkout), str(checkout/'third_party/Matcha-TTS')]
os.chdir(checkout)
import torch
import wave
from cosyvoice.cli.cosyvoice import AutoModel

torch.set_num_threads(min(4, os.cpu_count() or 1))
tts = AutoModel(model_dir=str(model), load_jit=False, load_trt=False, fp16=False)
speakers = set(tts.list_available_spks())
assert {'中文女','中文男','英文女'} <= speakers, speakers
items = {}
def add(text, lang='zh', speaker=None):
    text = text.strip()
    if text:
        items.setdefault((lang,text), speaker or ('中文女' if lang=='zh' else '英文女'))

# Review isolated numbers before any full generation.
samples = ['一','二','三','四','五','六','七','八','九','十','一二三四五','二十二','妈妈','麻','马','骂','吗','你好','我想喝水','你吃饭了吗？']
for text in samples: add(text)
source = """
import {scenarios} from './src/mandarin-scenarios.ts';
import {sentences,toneQuestions} from './src/mandarin-drills.ts';
console.log(JSON.stringify({scenarios,sentences,toneQuestions}));
"""
if not args.samples_only:
    data = json.loads(subprocess.check_output(['node','--experimental-strip-types','--input-type=module','-e',source],cwd=root,text=True))
    for scenario in data['scenarios']:
        for turn in scenario['turns']:
            add(turn['prompt'])
            for choice in turn['choices']: add(choice,speaker='中文男')
            add(turn['meaning'],'en')
            add(turn['reply'],'en')
    for sentence in data['sentences']:
        add(''.join(sentence['tokens']))
        add(sentence['english'],'en')
    for tone in data['toneQuestions']: add(tone['hanzi'])
    # Include every existing Chinese clip, so numbers in KidsTracing also use the new voice.
    for path in sorted((root/'src/pronunciation-data').glob('clips-*.json')):
        for key in json.loads(path.read_text()):
            if key.startswith('zh:'): add(key[3:])
    for filename in ['mandarin.ts','mandarin-adult-vocabulary.ts']:
        for word in re.findall(r'"word"\s*:\s*"([^"]+)"',(root/'src'/filename).read_text()): add(word)

clips = {}
sample_dir = root/'voice-review'
sample_dir.mkdir(exist_ok=True)
manifest = []
for (lang,text),speaker in items.items():
    for slow in ([False,True] if lang=='zh' else [False]):
        key=lang+':'+(text.upper() if lang=='en' else text)+(' [slow]' if slow else '')
        with torch.inference_mode():
            parts=[part['tts_speech'].detach().cpu() for part in tts.inference_sft(text,speaker,stream=False,speed=.78 if slow else 1.0)]
        if not parts: raise RuntimeError(f'No speech: {key}')
        samples_tensor=torch.cat(parts,dim=-1)
        if not .12 < samples_tensor.shape[-1]/tts.sample_rate < 35: raise RuntimeError(f'Unexpected duration: {key}')
        with tempfile.TemporaryDirectory() as work:
            wav=Path(work)/'clip.wav'
            pcm=(samples_tensor.clamp(-1,1)*32767).to(torch.int16).contiguous().numpy().astype('<i2').tobytes()
            with wave.open(str(wav),'wb') as out:
                out.setnchannels(1)
                out.setsampwidth(2)
                out.setframerate(tts.sample_rate)
                out.writeframes(pcm)
            audio=subprocess.check_output(['ffmpeg','-hide_banner','-loglevel','error','-i',str(wav),'-ac','1','-c:a','libmp3lame','-b:a','64k','-f','mp3','pipe:1'])
        if len(audio)<400: raise RuntimeError(f'Invalid MP3: {key}')
        clips[key]=base64.b64encode(audio).decode()
        if text in samples:
            filename=f'{samples.index(text)+1:02d}-'+('slow' if slow else 'normal')+'.mp3'
            (sample_dir/filename).write_bytes(audio)
            manifest.append({'file':filename,'text':text,'speaker':speaker,'slow':slow})
        print(key,flush=True)
(sample_dir/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2))
if not args.samples_only:
    output=root/'src/pronunciation-data/cosyvoice-candidate.json'
    output.write_text(json.dumps(clips,ensure_ascii=False,separators=(',',':'))+'\n')
    print(f'Generated {len(clips)} clips in {output}',flush=True)
