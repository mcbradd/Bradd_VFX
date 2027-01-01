"""Pack exact stereo PCM16 words for the gallery WAVs."""
from pathlib import Path
import argparse, gzip, hashlib, json
import numpy as np
root=OUT=Path(__file__).resolve().parents[1]/'studies'

SAMPLES={'ashfall':481333,'redline':481333,'undertow':480000}

def source(name):
    b=(root/(name+'.wav')).read_bytes()
    if b[:4]!=b'RIFF' or b[8:12]!=b'WAVE' or int.from_bytes(b[4:8],'little')+8!=len(b):
        raise ValueError('Invalid WAV header')
    i=12
    while i+8<=len(b):
        size=int.from_bytes(b[i+4:i+8],'little')
        if b[i:i+4]==b'data':
            if size!=SAMPLES[name]*4 or i+8+size!=len(b):
                raise ValueError('Unexpected gallery WAV size')
            return b[:i+8],np.frombuffer(b[i+8:],'<u2').reshape(-1,2)
        i+=8+size+(size&1)
    raise ValueError('Missing WAV samples')

def delta(a):
    d=a.copy()
    d[1:]-=a[:-1]
    return d

def zig(a):return (a<<1)^(0-(a>>15))

def mid_side(pcm):
    left,right=pcm.T
    side=right-left
    mid=left+(side.view('<i2')>>1).view('<u2')
    return np.stack([mid,side],axis=1).astype('<u2')

def lanes(a):return a.astype('<u2').view('u1').reshape(len(a),4).T.tobytes()

PROFILES={'ashfall':(2,1,'4'),'redline':(1,0,'2'),'undertow':(2,1,'1')}

def sha(data):
    return hashlib.sha256(data).hexdigest()

def pack(name,order,use_zig,revision):
    header,pcm=source(name)
    original=(root/(name+'.wav')).read_bytes()
    assert len(pcm)==SAMPLES[name] and len(header)%2==0
    assert header[12:36]==b'fmt '+bytes.fromhex('1000000001000200007d000000f4010004001000')
    values=mid_side(pcm)
    for _ in range(order):values=delta(values)
    if use_zig:values=zig(values)
    packet=bytearray(gzip.compress(header+lanes(values),compresslevel=6,mtime=0))
    packet[9]=255
    stream=gzip.decompress(packet)
    d=np.frombuffer(stream[len(header):],'u1').reshape(4,len(pcm)).T.copy().view('<u2')
    if use_zig:d=(d>>1)^(0-(d&1))
    for _ in range(order):d=np.cumsum(d,axis=0,dtype='<u2')
    mid,side=d.T
    l=mid-(side.view('<i2')>>1).view('<u2')
    restored=stream[:len(header)]+np.stack([l,l+side],axis=1).astype('<u2').tobytes()
    assert original==restored
    meta=dict(wav=name+'.wav?v='+revision,packet=name+'.wgp?v='+sha(packet),
        bytes=len(original),packedBytes=len(packet),header=len(header),frames=len(pcm),
        order=order,zig=use_zig,sha=sha(original),packedSHA=sha(packet))
    return bytes(packet),meta

def main():
    p=argparse.ArgumentParser()
    p.add_argument('--check',action='store_true')
    args=p.parse_args()
    if not __debug__:raise ValueError('Validation requires Python assertions')
    manifest={}
    outputs={}
    for name,profile in PROFILES.items():
        packet,meta=pack(name,*profile)
        outputs[OUT/(name+'.wgp')]=packet
        manifest[name]=meta
        print(name,meta['bytes'],'to',meta['packedBytes'],'saved',meta['bytes']-meta['packedBytes'])
    runtime=OUT/'wave.js'
    line,code=runtime.read_bytes().split(b'\n',1)
    assert line.startswith(b'export const waveAssets=')
    outputs[runtime]=b'export const waveAssets='+json.dumps(manifest,separators=(',',':')).encode()+b'\n'+code
    for path,contents in outputs.items():
        if args.check:
            if contents!=path.read_bytes():raise ValueError('Outdated '+str(path))
        else:path.write_bytes(contents)

if __name__=='__main__':main()
