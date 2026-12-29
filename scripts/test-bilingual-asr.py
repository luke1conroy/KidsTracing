"""Decode the upstream bilingual model's actual speech fixture, never user audio."""
from pathlib import Path
import re, sys, wave
from array import array
import sherpa_onnx

root=Path(sys.argv[1])
recognizer=sherpa_onnx.OnlineRecognizer.from_transducer(
    tokens=str(root/'tokens.txt'),
    encoder=str(root/'encoder-epoch-99-avg-1.int8.onnx'),
    decoder=str(root/'decoder-epoch-99-avg-1.onnx'),
    joiner=str(root/'joiner-epoch-99-avg-1.int8.onnx'),
    num_threads=2, sample_rate=16000, feature_dim=80, decoding_method='greedy_search', provider='cpu',
)
with wave.open(str(root/'test_wavs/0.wav'),'rb') as wav:
    assert wav.getsampwidth()==2 and wav.getnchannels()==1 and wav.getframerate()==16000
    samples=array('h',wav.readframes(wav.getnframes()))
    if sys.byteorder!='little': samples.byteswap()
    pcm=[v/32768.0 for v in samples]
stream=recognizer.create_stream()
for i in range(0,len(pcm),1600):
    stream.accept_waveform(16000,pcm[i:i+1600])
    while recognizer.is_ready(stream):recognizer.decode_stream(stream)
stream.accept_waveform(16000,[0.0]*8000)
stream.input_finished()
while recognizer.is_ready(stream):recognizer.decode_stream(stream)
text=recognizer.get_result(stream)
assert isinstance(text,str) and re.search(r'[\u4e00-\u9fff]',text) and re.search(r'[A-Za-z]{2}',text), 'Expected bilingual fixture transcription'
print('Bundled bilingual ASR model decoded Mandarin and English speech:',text)
