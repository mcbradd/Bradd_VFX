"""Test one video encode and audio passthrough on a scratch VFR fixture."""
from pathlib import Path
from tempfile import TemporaryDirectory
from subprocess import run, check_output
import json

src = Path(__file__).resolve().parents[1]/'atelier/salt-circuit/media/pilot.mp4'
def render(*args):
    run(['ffmpeg','-v','error',*args],check=True)
def packets(path, stream, fields):
    return json.loads(check_output(['ffprobe','-v','error','-select_streams',stream,
        '-show_packets','-show_entries','packet='+fields,'-show_data_hash','sha256',
        '-of','json',path]))['packets']
with TemporaryDirectory() as temp:
    fixture, master = [Path(temp)/name for name in ('fixture.mp4','master.mp4')]
    render('-i',src,'-f','lavfi','-i','anullsrc=r=48000:cl=stereo:d=5.0625',
        '-vf',r'select=not(eq(mod(n\,7)\,3))','-fps_mode','vfr','-c:v','libx264',
        '-bf','0','-c:a','aac',fixture)
    render('-i',fixture,'-map','0:v','-map','0:a','-vf',
        "drawbox=x=20:y=20:w=20:h=20:c=red:t=fill:enable='between(t,1,2)'",
        '-fps_mode','passthrough','-enc_time_base:v','demux','-c:v','libx264',
        '-bf','0','-c:a','copy',master)
    for stream,fields in [('v','pts_time'),('a','pts_time,data_hash')]:
        a,b = [packets(path,stream,fields) for path in (fixture,master)]
        assert a and a==b
        print(stream,len(a),a[0],a[-1])
