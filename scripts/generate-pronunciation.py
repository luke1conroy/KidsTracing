"""Generate offline KidsTracing pronunciation clips with eSpeak NG + ffmpeg.

Run from repository root with espeak-ng and ffmpeg on PATH, or override
ESPEAK_NG (and ESPEAK_DATA_PATH if required by that installation). This script
does not fetch data or call a hosted API. See PRONUNCIATION.md.
"""
import base64
import concurrent.futures
import json
import os
from pathlib import Path
import re
import subprocess
import string

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "src/pronunciation-data"
TTS = os.environ.get("ESPEAK_NG", "espeak-ng")
# Passing a single uppercase letter produces a letter name, not a word.
# A is explicitly eɪ and Z explicitly zed (we use en-gb).
LETTERS = {c: c for c in string.ascii_uppercase}
LETTERS.update({"A": "[[eI]]", "Z": "zed"})


def generate(item):
    key, spoken = item
    voice = "cmn" if key.startswith("zh:") else "en-gb"
    wav = subprocess.run(
        [TTS, "-v", voice, "-s", "133", "-p", "48", "--stdout", spoken],
        capture_output=True, check=True).stdout
    mp3 = subprocess.run([
        "ffmpeg", "-hide_banner", "-loglevel", "error", "-f", "wav", "-i", "pipe:0",
        "-ar", "16000", "-ac", "1", "-c:a", "libmp3lame", "-b:a", "24k",
        "-write_id3v2", "0", "-write_xing", "0", "-id3v2_version", "0", "-f", "mp3", "pipe:1"
    ], input=wav, capture_output=True, check=True).stdout
    if len(mp3) < 400 or not mp3.startswith(b"\xff"):
        raise ValueError(f"Invalid MP3 result for {key}")
    return key, base64.b64encode(mp3).decode("ascii")


def main():
    source = (ROOT / "src/mandarin.ts").read_text(encoding="utf-8")
    words = re.findall(r'"word":"([^"]+)"', source)
    assert len(set(words)) == 100
    items = [(f"en:{key}", name) for key, name in LETTERS.items()]
    items += [(f"en:{n}", str(n)) for n in range(1, 101)]
    items += [(f"zh:{word}", word) for word in words]
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
        clips = list(pool.map(generate, items))
    OUT.mkdir(exist_ok=True)
    for old in OUT.glob("clips-*.json"):
        old.unlink()
    chunk = {}
    size = index = 0

    def write_chunk():
        (OUT / f"clips-{index:02}.json").write_text(
            json.dumps(chunk, ensure_ascii=False, separators=(",", ":"), sort_keys=True) + "\n",
            encoding="utf-8")

    for key, value in clips:
        if chunk and size + len(value) + 60 > 80000:
            write_chunk()
            chunk = {}
            size = 0
            index += 1
        chunk[key] = value
        size += len(value) + len(key.encode()) + 6
    if chunk:
        write_chunk()
    print(f"Generated {len(clips)} clips in {index + 1} offline data files")


if __name__ == "__main__":
    main()
