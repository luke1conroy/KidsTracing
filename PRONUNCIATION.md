# Offline pronunciation audio

The Listen button plays bundled synthetic speech without a connection, an
installed device voice or a microphone. The 26 English letter names and
numbers 1–100 use eSpeak NG 1.52.0 (British English, including **zed**).
The 100 Simplified Mandarin entries use the approved **voice 1** (speaker
`zf_001`, ID 3) from [Kokoro v1.1-zh](https://huggingface.co/hexgrad/Kokoro-82M-v1.1-zh),
with the same pace and +5 dB gain as the approved audition.

The Mandarin generator uses the [sherpa-onnx export](https://k2-fsa.github.io/sherpa/onnx/tts/all/Chinese-English/kokoro-multi-lang-v1_1.html).
It selects *cháng* for 长 (“long”), uses neutral endings where the displayed
Pinyin calls for one, and preserves natural tone changes in phrases such as
你好. The spelling in the app shows citation tones; the spoken phrase may
differ in context. The app ships recordings, not a model or speech runtime.

To regenerate the Mandarin recordings, install Python 3, sherpa-onnx and
FFmpeg with libmp3lame, and extract the model from the link above. Then run:

```sh
python3 scripts/generate-mandarin-voice.py /path/to/kokoro-multi-lang-v1_1
npm test
```

The original eSpeak script is retained for English regeneration. If using it,
run the Mandarin generator immediately afterwards, because the legacy script
writes both languages. Model/runtime tools are not bundled in the app. The
[Kokoro model card](https://huggingface.co/hexgrad/Kokoro-82M-v1.1-zh) lists Apache
2.0; eSpeak NG's code is [GPL-3.0-or-later](https://github.com/espeak-ng/espeak-ng/blob/master/COPYING).
