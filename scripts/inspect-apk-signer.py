"""Extract the signing-block leaf certificate fingerprint (not cryptographic signature verification)."""
import hashlib, struct, sys
from pathlib import Path
p=Path(sys.argv[1])
def lp(data,off):
    n=struct.unpack_from('<I',data,off)[0]
    assert off+4+n<=len(data),'Malformed APK signature field'
    return data[off+4:off+4+n],off+4+n
with p.open('rb') as f:
    f.seek(0,2);size=f.tell();f.seek(max(0,size-65557));tail=f.read()
    end=tail.rfind(b'PK\x05\x06')
    assert end>=0 and end+22+struct.unpack_from('<H',tail,end+20)[0]==len(tail),'Invalid ZIP directory'
    central=struct.unpack_from('<I',tail,end+16)[0]
    f.seek(central-24);footer=f.read(24);n=struct.unpack_from('<Q',footer)[0]
    assert footer[8:]==b'APK Sig Block 42' and 24<=n<=min(16*1024*1024,central-8),'APK signing block absent or malformed'
    f.seek(central-n-8);block=f.read(n+8);assert struct.unpack_from('<Q',block)[0]==n
    i=8;digests=set()
    while i<len(block)-24:
        length=struct.unpack_from('<Q',block,i)[0]; i+=8
        assert length>=4 and i+length<=len(block)-24
        ident=struct.unpack_from('<I',block,i)[0]
        if ident in (0x7109871a,0xf05368c0,0x1b93ad61):
            signers,_=lp(block[i+4:i+length],0)
            signer,_=lp(signers,0)
            signed_data,_=lp(signer,0)
            _,off=lp(signed_data,0)
            certs,_=lp(signed_data,off)
            cert,_=lp(certs,0)
            assert cert and cert[0]==0x30
            digests.add(hashlib.sha256(cert).hexdigest())
        i+=length
    assert len(digests)==1,'Expected one consistent signing certificate.'
    print('APK signing-block public certificate SHA-256:',next(iter(digests)))
