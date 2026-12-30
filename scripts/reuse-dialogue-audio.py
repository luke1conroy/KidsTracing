"""Reuse only the exact, previously verified offline dialogue pack; fall back to generation.
This extracts bundled app-generated MP3s from our own known prior build, not a third-party source.
"""
import base64, hashlib, json, re, subprocess, sys, zipfile
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'src/pronunciation-data/adult-dialogue.json'
EXPECTED_APK='f71521c167cb41735c55deab0ef8636237cba636ce84f0128998b482b0c8459a'
SOURCE_HASHES={"scripts/generate-dialogue-audio.py":"b30a488515fbe142f4b25d4ada368b0b909cbd82103bc065f61ad8ce4d28f735","src/mandarin-scenarios.ts":"2a75a9cdef264b13f568536d7e5f0802de4e114b352353dbe7081e6ca9d41651","src/mandarin-drills.ts":"51722f8f2ee320ccfbe2439dab2378695ffbfdd521a0a670230c5a957cdbaa63"}
def sha(path):
    with open(path,'rb') as f:
        return hashlib.file_digest(f,'sha256').hexdigest()
def keys():
    raw=subprocess.check_output(['node','--experimental-strip-types','--input-type=module','-e',
      "import {scenarios} from './src/mandarin-scenarios.ts'; import {sentences} from './src/mandarin-drills.ts'; console.log(JSON.stringify({scenarios,sentences}));"],cwd=ROOT,text=True)
    data=json.loads(raw)
    result=set()
    def add(lang,text):
        result.add(lang+':'+(text.upper() if lang=='en' else text))
        if lang=='zh': result.add(lang+':'+text+' [slow]')
    for scenario in data['scenarios']:
        for turn in scenario['turns']:
            add('zh',turn['prompt'])
            for choice in turn['choices']: add('zh',choice)
            add('en',turn['meaning'])
            add('en',turn['reply'])
    for sentence in data['sentences']:
        add('zh',''.join(sentence['tokens']))
        add('en',sentence['english'])
    return result
def validate(pack):
    assert isinstance(pack,dict) and set(pack)==keys(), 'Dialogue asset keys differ from current curriculum.'
    for clip in pack.values():
        assert isinstance(clip,str) and len(clip)<300000
        bytes_=base64.b64decode(clip,validate=True)
        assert len(bytes_)>400 and (bytes_[:3]==b'ID3' or bytes_[0]==255 and bytes_[1]&224==224), 'Invalid MP3 sample.'
def recover(apk):
    assert sha(apk)==EXPECTED_APK, 'Prior APK digest mismatch.'
    for name,digest in SOURCE_HASHES.items():
        assert sha(ROOT/name)==digest, 'Dialogue inputs changed: regenerate instead.'
    pattern=re.compile(rb'("(?:zh|en):(?:[^"\\]|\\.)+"):`([A-Za-z0-9+/=]+)`')
    candidates=[]
    with zipfile.ZipFile(apk) as z:
        for name in z.namelist():
            if not name.startswith('assets/public/assets/') or not name.endswith('.js'): continue
            content=z.read(name)
            group=[]
            def accept():
                if len(group)==len(keys_expected):
                    d={json.loads(m.group(1).decode('utf-8')):m.group(2).decode('ascii') for m in group}
                    if set(d)==keys_expected: candidates.append(d)
            keys_expected=keys()
            for match in pattern.finditer(content):
                if group and match.start()-group[-1].end()>3:
                    accept();group=[]
                group.append(match)
            accept()
    assert len(candidates)==1,'Expected exactly one matching asset pack.'
    pack=candidates[0];validate(pack)
    OUT.write_text(json.dumps(pack,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8')
    print(f'Reused {len(pack)} previously verified offline dialogue recordings.')
if __name__=='__main__':
    if len(sys.argv)==2 and sys.argv[1]=='--validate':
        validate(json.loads(OUT.read_text(encoding='utf-8')))
        print('Current offline dialogue pack matches curriculum and MP3 validation.')
    elif len(sys.argv)==2:
        recover(Path(sys.argv[1]))
    else:
        sys.exit('Usage: reuse-dialogue-audio.py --validate | previous.apk')
