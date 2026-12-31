"""Keep only the approved blocking curves from 7a826e7, independent of its mesh."""
from inputs import *
import subprocess, tempfile

def extract():
    def at(name):
        return subprocess.check_output(['git','show','7a826e7:studies/ashfall/'+name])
    with tempfile.TemporaryDirectory() as d:
        path=Path(d)/'prior.glb'
        path.write_bytes(at('astronaut.glb'))
        data=read_glb(path)[0]['extras']['joints']
    axis=np.diag([1,-1,-1,1])
    take=axis@np.frombuffer(at('take.bin'),'<f4').reshape(361,len(data),4,4).transpose(0,1,3,2)@axis
    curves={}
    for key in ['hips','waist','chest','neck','head']+[k+s for s in 'LR' for k in ('thigh','shin','foot')]+[
            s+k for s in 'LR' for k in ('upper','fore','guard','hand','clavicle')]:
        m=take[:,list(data).index(key)].copy()
        m[:,:3,3]=m[:,:3,3]*1000+m[:,:3,:3]@data[key]['origin']
        curves[key]=m[:,:3,:].astype('<f4')
    np.savez_compressed(HERE/'blocking.npz',**curves)

if __name__=='__main__':
    extract()
