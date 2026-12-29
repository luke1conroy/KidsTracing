"""Private USB/loopback CosyVoice synthesis. Run in the existing CosyVoice Python environment."""
import argparse
import hmac
import io
import json
import os
from pathlib import Path
import secrets
import sys
import threading
import wave
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORT = 8765
MAX_BODY = 4096
MAX_WAV = 3_000_000

def validate_request(value):
    if not isinstance(value, dict) or set(value) != {"text", "slow"}:
        raise ValueError("Invalid request")
    text, slow = value["text"], value["slow"]
    if not isinstance(text, str) or not text.strip() or len(text) > 200 or type(slow) is not bool:
        raise ValueError("Invalid text")
    return text.strip(), slow

def make_handler(token, synthesize):
    lock = threading.Lock()
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass  # Never log conversations, pairing token or bodies.
        def send_bytes(self, status, data, mime):
            self.send_response(status)
            self.send_header("Content-Type", mime)
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(data)
        def error(self, status):
            self.send_bytes(status, b'{"ok":false}', "application/json")
        def do_POST(self):
            if self.client_address[0] != "127.0.0.1" or not hmac.compare_digest(self.headers.get("Authorization", "").encode(), ("Bearer " + token).encode()):
                self.error(401); return
            if self.path not in ("/check", "/speak"):
                self.error(404); return
            try:
                if self.headers.get("Transfer-Encoding"):
                    raise ValueError()
                length = int(self.headers.get("Content-Length", "0"))
                if not 0 <= length <= MAX_BODY:
                    raise ValueError()
                body = self.rfile.read(length)
                if self.path == "/check":
                    if length: raise ValueError()
                    self.send_bytes(200,b'{"engine":"cosyvoice-sft","ready":true}',"application/json"); return
                text,slow = validate_request(json.loads(body))
            except (ValueError,TypeError,UnicodeError):
                self.error(400); return
            if not lock.acquire(blocking=False):
                self.error(409); return
            try:
                audio = synthesize(text,slow)
                if not isinstance(audio, bytes) or len(audio)>MAX_WAV or not audio.startswith(b"RIFF") or audio[8:12]!=b"WAVE":
                    raise ValueError("Invalid wave")
                self.send_bytes(200,audio,"audio/wav")
            except (BrokenPipeError,ConnectionResetError):
                pass
            except Exception:
                try: self.error(503)
                except (BrokenPipeError,ConnectionResetError): pass
            finally:
                lock.release()
    return Handler

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("checkout", type=Path)
    parser.add_argument("model", type=Path)
    args = parser.parse_args()
    checkout, model = args.checkout.resolve(), args.model.resolve()
    if not checkout.is_dir() or not model.is_dir():
        parser.error("Provide the installed CosyVoice checkout and local model directory")
    sys.path[:0] = [str(checkout), str(checkout / "third_party/Matcha-TTS")]
    os.chdir(checkout)
    import torch
    from cosyvoice.cli.cosyvoice import AutoModel
    torch.set_num_threads(min(4, os.cpu_count() or 1))
    voice = AutoModel(model_dir=str(model), load_jit=False, load_trt=False, fp16=False)
    if "中文女" not in set(voice.list_available_spks()):
        raise RuntimeError("The installed SFT model does not offer the Mandarin female speaker")
    def synthesize(text, slow):
        parts=[]
        total=0
        with torch.inference_mode():
            for part in voice.inference_sft(text, "中文女", stream=False, speed=.78 if slow else 1.0):
                samples=part["tts_speech"].detach().cpu()
                total+=samples.shape[-1]
                if total>voice.sample_rate*45: raise ValueError("Audio too long")
                parts.append(samples)
        if not parts: raise ValueError("No audio")
        pcm=(torch.cat(parts,dim=-1).clamp(-1,1)*32767).to(torch.int16).contiguous().numpy().astype("<i2").tobytes()
        buff=io.BytesIO()
        with wave.open(buff,"wb") as out:
            out.setnchannels(1);out.setsampwidth(2);out.setframerate(voice.sample_rate);out.writeframes(pcm)
        return buff.getvalue()
    token=secrets.token_urlsafe(32)
    server=ThreadingHTTPServer(("127.0.0.1",PORT),make_handler(token,synthesize))
    print("CosyVoice ready on 127.0.0.1:8765; run adb reverse tcp:8765 tcp:8765",flush=True)
    print("Pairing code (enter in Mandarin Lab): "+token,flush=True)
    try: server.serve_forever()
    except KeyboardInterrupt: pass
    finally: server.server_close()
if __name__ == "__main__":
    main()
