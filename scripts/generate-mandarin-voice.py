"""Generate the approved offline Mandarin recordings with Kokoro v1.1-zh."""
import argparse
import array
import base64
import collections
import json
from pathlib import Path
import re
import subprocess
import tempfile
import sherpa_onnx as sh

ROOT = Path(__file__).resolve().parents[1]
PARSER = argparse.ArgumentParser(description=__doc__)
PARSER.add_argument('model_dir', type=Path, help='Extracted sherpa-onnx kokoro-multi-lang-v1_1 directory')
ARGS = PARSER.parse_args()
model = ARGS.model_dir.resolve()
data = ROOT / 'src' / 'pronunciation-data'
words = re.findall(r'"word":"([^"]+)"', (ROOT / 'src' / 'mandarin.ts').read_text())
assert len(words) == len(set(words)) == 100

# Keep the pinyin/meaning aligned for the heteronym 长 (long, not grow).
# Preserve neutral syllables in the specifically labelled compound words.
entries = {}
for line in (model / 'lexicon-zh.txt').read_text().splitlines():
    if line.strip():
        word, *phones = line.split()
        entries.setdefault(word, phones)
entries['长'] = entries['常']
for word in ('妈妈','爸爸','哥哥','姐姐','弟弟','妹妹','爷爷','奶奶','朋友','耳朵','眼睛','谢谢','早上','晚上'):
    assert len(word) == 2 and word[0] in entries and word[1] in entries
    entries[word] = list(entries[word[0]]) + list(entries[word[1]][:-1]) + ['5']
assert entries['你好'] == ['ㄋ', 'ㄧ', '2', 'ㄏ', 'ㄠ', '3'] # Natural third-tone sandhi.

rendered = {}
with tempfile.TemporaryDirectory() as work:
    lexicon = Path(work) / 'lexicon-zh.txt'
    lexicon.write_text(''.join(f"{word} {' '.join(phones)}\n" for word, phones in entries.items()))
    kokoro = sh.OfflineTtsKokoroModelConfig(
        model=str(model / 'model.onnx'), voices=str(model / 'voices.bin'),
        tokens=str(model / 'tokens.txt'),
        lexicon=f"{model / 'lexicon-us-en.txt'},{lexicon}",
    )
    settings = sh.OfflineTtsConfig(
        model=sh.OfflineTtsModelConfig(kokoro=kokoro, num_threads=3, debug=False),
        rule_fsts=','.join(str(model / name) for name in ('date-zh.fst','phone-zh.fst')),
    )
    assert settings.validate()
    tts = sh.OfflineTts(settings)
    for i, word in enumerate(words, 1):
        clip = tts.generate(word, sid=3, speed=.9) # zf_001, user-approved voice 1.
        assert 0.15 < len(clip.samples) / clip.sample_rate < 4, word
        pcm = array.array('h', (int(max(-1,min(1,float(x)))*28000) for x in clip.samples))
        audio = subprocess.run([
            'ffmpeg','-hide_banner','-loglevel','error','-f','s16le',
            '-ar',str(clip.sample_rate),'-ac','1','-i','pipe:0',
            '-af','volume=5dB,alimiter=limit=0.87:attack=4:release=45:level=false:latency=true',
            '-ac','1','-c:a','libmp3lame','-b:a','48k','-id3v2_version','0','-write_id3v1','0','-f','mp3','pipe:1'
        ],input=pcm.tobytes(),capture_output=True,check=True).stdout
        assert 400 <= len(audio) < 20000, (word,len(audio))
        rendered[f'zh:{word}'] = base64.b64encode(audio).decode()
        if i % 20 == 0: print(f'{i}/100 clips rendered',flush=True)

# Retain the old English byte strings; leave English-only shards untouched.
def encode(items):
    return json.dumps(items,ensure_ascii=False,separators=(',',':')) + '\n'

for path in sorted(data.glob('clips-*.json')):
    if int(path.stem.removeprefix('clips-')) >= 20:
        path.unlink()
        continue
    original = json.loads(path.read_text())
    english = {key:value for key,value in original.items() if not key.startswith('zh:')}
    if english == original: continue
    if english: path.write_text(encode(english))
    else: path.unlink()

index, bucket = 20, {}
for key, value in rendered.items():
    if bucket and len(encode({**bucket,key:value}).encode()) > 78000:
        (data / f'clips-{index:02}.json').write_text(encode(bucket))
        index, bucket = index+1, {}
    bucket[key] = value
if bucket: (data / f'clips-{index:02}.json').write_text(encode(bucket))
print('All 100 Mandarin clips written; English unchanged.')
