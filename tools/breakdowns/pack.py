"""Create byte-limited, seekable web clips from the local masters."""
from render import dest, root, takes
import subprocess,sys
from PIL import Image

out = root / 'breakdown' / 'media'
out.mkdir(exist_ok=True,parents=True)
for name in takes:
    if sys.argv[1:] and name not in sys.argv and name.split('-')[0] not in sys.argv:
        continue
    print(name,flush=True)
    src = dest / (name+'.mp4')
    frame = Image.open(src.with_suffix('.webp'))
    frame.resize((416,234),Image.Resampling.LANCZOS).save(out/(name+'.webp'),quality=78)
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i',str(src),'-an','-vf',
        'scale=768:432:flags=lanczos','-c:v','libx264','-preset','slow','-threads','6',
        '-crf','21','-maxrate','550k','-bufsize','420k','-g','24',
        '-pix_fmt','yuv420p','-movflags','+faststart',str(out/src.name)],check=True)
