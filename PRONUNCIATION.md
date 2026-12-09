# Offline pronunciation audio

The Listen button uses short, bundled synthetic speech clips. These are not
recordings of a human teacher. The Android test app and standalone browser build
do not need a connection, an installed device voice, or a microphone to play
them. English clips use British English letter names (including **zed** for Z)
and cover numbers 1–100. The Mandarin clips speak the full word or character
shown on the card, in standard Mainland Mandarin using the synthesizer's
dictionary and tone rules; multi-syllable words may sound different from the
written, citation-tone Pinyin because of tone changes in speech.

We generated the MP3 clips with [eSpeak NG 1.52.0](https://github.com/espeak-ng/espeak-ng)
using its `en-gb` and `cmn` voices and transcoded them with FFmpeg/libmp3lame.
No eSpeak code, voice tables, FFmpeg code, or trained voice model is distributed
in the app. The clips contain only the app's fixed vocabulary spoken by the
synthetic voice. The eSpeak NG runtime is GPL-3.0-or-later; see its
[license](https://github.com/espeak-ng/espeak-ng/blob/master/COPYING) and
the GPL FAQ's [guidance on program output](https://www.gnu.org/licenses/gpl-faq.html#GPLOutput).

To regenerate the data after changing the catalog, install eSpeak NG, FFmpeg
with `libmp3lame` and Python 3, then run:

```sh
python3 scripts/generate-pronunciation.py
npm test
```

The generated JSON stores MP3 bytes as Base64, split into small files for
source control. Vite embeds them in the standalone app: it makes no audio
requests to a server. Real-device sound still depends on the device's media
volume and browser playback settings.
