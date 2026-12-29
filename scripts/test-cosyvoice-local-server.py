import importlib.util
import json
from pathlib import Path
import threading
import unittest
import urllib.request
import urllib.error
from http.server import ThreadingHTTPServer

spec=importlib.util.spec_from_file_location("local_synth",Path(__file__).with_name("cosyvoice-local-server.py"))
mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)

class ServerTests(unittest.TestCase):
    def setUp(self):
        self.calls=[]
        self.token="a"*43
        def synth(text,slow):
            self.calls.append((text,slow))
            return b"RIFF"+b"0000"+b"WAVE"+b"0"*32
        self.server=ThreadingHTTPServer(("127.0.0.1",0),mod.make_handler(self.token,synth))
        self.thread=threading.Thread(target=self.server.serve_forever,daemon=True);self.thread.start()
        self.addCleanup(self.server.server_close);self.addCleanup(self.server.shutdown)
    def post(self,path,body=b"",auth=True):
        req=urllib.request.Request(f"http://127.0.0.1:{self.server.server_port}"+path,data=body,headers={"Authorization":"Bearer "+(self.token if auth else "wrong")})
        try:
            with urllib.request.urlopen(req,timeout=2) as r: return r.status,r.read()
        except urllib.error.HTTPError as e: return e.code,e.read()
    def test_check_does_not_synthesize(self):
        status,body=self.post("/check");self.assertEqual(status,200)
        self.assertEqual(json.loads(body)["engine"],"cosyvoice-sft");self.assertEqual(self.calls,[])
    def test_unauthorized_and_invalid_never_synthesize(self):
        self.assertEqual(self.post("/speak",b'{}',False)[0],401)
        self.assertEqual(self.post("/speak",b'{}')[0],400)
        self.assertEqual(self.post("/speak",json.dumps({"text":"x"*201,"slow":False}).encode())[0],400)
        self.assertEqual(self.calls,[])
    def test_one_dynamic_reply(self):
        status,wav=self.post("/speak",json.dumps({"text":"你好，你喜欢什么？","slow":False}).encode())
        self.assertEqual(status,200);self.assertEqual(wav[:4],b"RIFF")
        self.assertEqual(self.calls,[("你好，你喜欢什么？",False)])
if __name__=="__main__":unittest.main()
