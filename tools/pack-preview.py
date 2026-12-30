"""Build sequential preview chunks without changing any decoded frame."""
from pathlib import Path
import subprocess as sp
import tempfile
import hashlib

root = Path(__file__).resolve().parents[1]

def frames(path):
    return sp.check_output(['ffmpeg','-v','error','-i',path,'-f','hash','-hash','sha256','-'])

with tempfile.TemporaryDirectory() as temp:
    for stem in ('start','start-hd','water'):
        original = (root if stem.startswith('start') else root/'studies/lab') / (stem+'.mp4')
        out = Path(temp) / original.name
        sp.run(['ffmpeg','-v','error','-i',original,'-c','copy','-movflags',
                '+empty_moov+frag_keyframe+default_base_moof',*(['-frag_duration','1000000'] if stem=='water' else []),out],check=True)
        if frames(original)!=frames(out):
            raise ValueError('Decoded video changed')
        data = out.read_bytes()
        cuts = [0]
        pos = 0
        first = True
        while pos < len(data):
            size = int.from_bytes(data[pos:pos+4],'big')
            if size<8: raise ValueError('Expected small MP4 boxes')
            if data[pos+4:pos+8]==b'moof':
                if not first: cuts.append(pos)
                first = False
            pos += size
        cuts.append(pos)
        folder = root / 'assets' / (stem+'-'+hashlib.sha256(data).hexdigest()[:8])
        folder.mkdir(exist_ok=True)
        print(folder.name,len(cuts)-1)
        for i,(a,b) in enumerate(zip(cuts,cuts[1:])):
            (folder / f'{i}.m4s').write_bytes(data[a:b])
