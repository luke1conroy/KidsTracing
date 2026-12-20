"""Generate adult dialogue clips only; never modify the children's speech pack."""
import array, base64, json, subprocess, sys
from pathlib import Path
import sherpa_onnx as sh

root = Path(__file__).resolve().parents[1]
model = Path(sys.argv[1]).resolve()
source = """
import {scenarios} from './src/mandarin-scenarios.ts';
import {sentences} from './src/mandarin-drills.ts';
console.log(JSON.stringify({scenarios,sentences}));
"""
data = json.loads(subprocess.check_output(['node','--experimental-strip-types','--input-type=module','-e',source],cwd=root,text=True))
settings = sh.OfflineTtsConfig(model=sh.OfflineTtsModelConfig(
    kokoro=sh.OfflineTtsKokoroModelConfig(
        model=str(model/'model.onnx'), voices=str(model/'voices.bin'),
        tokens=str(model/'tokens.txt'), data_dir=str(model/'espeak-ng-data'),
        lexicon=f"{model/'lexicon-us-en.txt'},{model/'lexicon-zh.txt'}"),
    num_threads=3,debug=False))
assert settings.validate()
tts=sh.OfflineTts(settings)
items={}
def add(text,lang,sid):
    items.setdefault((lang,text),sid)
for scenario in data['scenarios']:
    for turn in scenario['turns']:
        add(turn['prompt'],'zh',3)
        for choice in turn['choices']: add(choice,'zh',58)
        add(turn['meaning'],'en',2)
        add(turn['reply'],'en',2)
for sentence in data['sentences']:
    add(''.join(sentence['tokens']),'zh',3)
    add(sentence['english'],'en',2)
clips={}
for (lang,text),sid in items.items():
    for slow in ([False,True] if lang=='zh' else [False]):
        clip=tts.generate(text,sid=sid,speed=.76 if slow else 1.0)
        assert .1 < len(clip.samples)/clip.sample_rate < 25, text
        pcm=array.array('h',(int(max(-1,min(1,float(x)))*28000) for x in clip.samples))
        audio=subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-f','s16le','-ar',str(clip.sample_rate),'-ac','1','-i','pipe:0','-c:a','libmp3lame','-b:a','48k','-id3v2_version','0','-f','mp3','pipe:1'],input=pcm.tobytes(),capture_output=True,check=True).stdout
        assert len(audio)>400
        key=lang+':'+(text.upper() if lang=='en' else text)+(' [slow]' if slow else '')
        clips[key]=base64.b64encode(audio).decode()
        print(key,flush=True)
(root/'src/pronunciation-data/adult-dialogue.json').write_text(json.dumps(clips,ensure_ascii=False,separators=(',',':'))+'\n')
print(f'Generated {len(clips)} adult dialogue recordings.')
