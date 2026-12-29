"""Install pinned, offline model assets into the experimental Android build only."""
from pathlib import Path
import hashlib, re, shutil, sys
root = Path('android/app/src/main')
model = Path(sys.argv[1])
aar = Path(sys.argv[2])
expected = '1a0408dd0b315e20c2f7a340476c56e5581e923f44e0dc38e9f7750640905efc'
if hashlib.file_digest(aar.open('rb'), 'sha256').hexdigest() != expected:
    raise SystemExit('Unexpected Sherpa Android AAR checksum')
assets = root / 'assets/kokoro-zh'
assets.mkdir(parents=True, exist_ok=True)
files = ['model.onnx','voices.bin','tokens.txt','lexicon-us-en.txt','lexicon-zh.txt','phone-zh.fst','date-zh.fst','number-zh.fst']
for name in files:
    source = model / name
    if not source.is_file() or source.stat().st_size == 0:
        raise SystemExit(f'Missing model asset: {name}')
    shutil.copyfile(source, assets / name)
for source in model.glob('*'):
    if source.is_file() and ('license' in source.name.lower() or 'readme' in source.name.lower()):
        shutil.copyfile(source, assets / source.name)
libs = Path('android/app/libs'); libs.mkdir(exist_ok=True)
shutil.copyfile(aar, libs / 'sherpa-onnx-2.0.4.aar')
gradle = Path('android/app/build.gradle')
s = gradle.read_text()
if 'sherpa-onnx-2.0.4.aar' not in s:
    s += "\n dependencies {\n implementation files('libs/sherpa-onnx-2.0.4.aar')\n implementation 'org.jetbrains.kotlin:kotlin-stdlib:2.1.21'\n }\n"
    gradle.write_text(s)
activity, = (root / 'java').rglob('MainActivity.java')
s = activity.read_text()
package = re.search(r'^package\s+([\w.]+);',s,re.M)
assert package
activity.with_name('LocalKokoroVoicePlugin.java').write_text(Path('scripts/android-local-tts/LocalKokoroVoicePlugin.java').read_text().replace('__PACKAGE__',package.group(1)))
if 'registerPlugin(LocalKokoroVoicePlugin.class)' not in s:
    assert 'registerPlugin(LocalMandarinVoicePlugin.class);' in s
    activity.write_text(s.replace('registerPlugin(LocalMandarinVoicePlugin.class);','registerPlugin(LocalMandarinVoicePlugin.class);\n        registerPlugin(LocalKokoroVoicePlugin.class);',1))
