"""Read the two supplied Tripo files locally. All geometry calculations use millimetres."""
from pathlib import Path
from io import BytesIO
import hashlib, json, struct, sys
import numpy as np
from PIL import Image
from scipy.spatial.transform import Rotation

HERE = Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/'arm'))
from verify import read_glb

LOW = 'f6f15face1a36e75bddde3688a3ca63a0f82f3b9c5afea8b6933551615a7dd24'
HIGH = '907400183229e2dcb968c4fa5b004d3433358ec9a943d3fbdbf0c7d358b6bb8b'

def mesh(path, expected):
    doc, read, digest=read_glb(path)
    if digest!=expected:
        raise ValueError(f'Wrong source file {path}')
    primitive,=doc['meshes'][0]['primitives']
    attrs={k:read(i).copy() for k,i in primitive['attributes'].items()}
    return doc,read,attrs,read(primitive['indices']).reshape(-1,3).copy()

class Suit:
    def __init__(self,path):
        self.path=path
        doc,read,a,self.faces=mesh(path,LOW)
        self.doc=doc
        self.points=a['POSITION'].astype(float)*2000
        self.normals=a['NORMAL'].astype(float)
        self.uv=a['TEXCOORD_0']
        self.bones=a['JOINTS_0']
        self.weights=a['WEIGHTS_0']
        self.skin=doc['skins'][0]
        self.nodes=[doc['nodes'][i] for i in self.skin['joints']]
        self.names=[node['name'].split(':')[-1] for node in self.nodes]
        self.parents=[-1]*len(self.names)
        for parent,node in enumerate(self.nodes):
            for child in node.get('children',[]):
                self.parents[self.skin['joints'].index(child)]=parent
        self.bind=np.linalg.inv(read(self.skin['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1).astype(float))
        self.bind[:,:3,3]*=2000
        self.bind[:,:3,:3]=Rotation.from_matrix(self.bind[:,:3,:3]).as_matrix()
        self.pivots=self.bind[:,:3,3].copy()

    def image(self,i):
        raw=self.path.read_bytes()
        spec=self.doc['bufferViews'][self.doc['images'][i]['bufferView']]
        p=struct.unpack_from('<I',raw,12)[0]+28+spec.get('byteOffset',0)
        return raw[p:p+spec['byteLength']]

    def rgb(self,i):
        return np.asarray(Image.open(BytesIO(self.image(i))).convert('RGB'))
