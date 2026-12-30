"""Pack the Rosso LOD0 rig into Redline's indexed geometry stream."""
import json, struct, sys
import numpy as np

with open(sys.argv[1], 'rb') as f:
    magic, version, length, size, kind = struct.unpack('<4s4I', f.read(20))
    assert magic == b'glTF' and version == 2
    d = json.loads(f.read(size))
    f.read(8)
    data = f.read()

def read(index):
    a = d['accessors'][index]
    view = d['bufferViews'][a['bufferView']]
    assert 'byteStride' not in view and not a.get('sparse')
    offset = view.get('byteOffset',0) + a.get('byteOffset',0)
    dtype = {5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']]
    width = {'SCALAR':1,'VEC3':3}[a['type']]
    return np.frombuffer(data,dtype,a['count']*width,offset).reshape(-1,width)

vertices, indices = [], []
materials = ['Rosso_Clearcoat','Intake_Black','Graphite_Satin','Canopy_Smoked',
             'Headlight_LED','Shield_Enamel','Carbon_Twill','Brake_LED','Billet_Titanium',
             'Tire_Slick','Machined_Copper','Rotor_Ceramic','Caliper_Orange']
wheels = ['FL','FR','RL','RR']
def visit(i, origin):
    node = d['nodes'][i]
    assert not {'rotation','scale','matrix'}.intersection(node)
    origin = origin + node.get('translation',[0,0,0])
    for child in node.get('children',[]): visit(child,origin)
    if 'mesh' not in node: return
    name = node['name']
    part = node['mesh']
    if name.startswith(('Rolling_', 'Upright_')):
        part = (14 if name.startswith('Rolling_') else 18) + wheels.index(name[-2:])
    for prim in d['meshes'][node['mesh']]['primitives']:
        attr = prim['attributes']
        pos = read(attr['POSITION']) + origin
        norm = read(attr['NORMAL'])
        mat = materials.index(d['materials'][prim['material']]['name'])
        if name=='Undertray' and mat==2:
            # Recess the inboard liner behind the swept front tire.
            pos[:,0] = np.clip(pos[:,0],-.695,.695)
        indices.append(read(prim['indices']).astype('<u4') + sum(map(len,vertices)))
        v = np.empty((len(pos),7),'<i2')
        v[:,:3] = np.rint(pos*10000)
        v[:,3:6] = np.rint(norm*32767)
        v[:,6] = mat+1+256*part
        vertices.append(v)
visit(d['scenes'][0]['nodes'][0],np.zeros(3))
# Flexible seal with a road-following edge, and opposed extraction slots.
def quad(points, normal, material, part=11):
    offset = sum(map(len,vertices))
    v = np.empty((4,7),'<i2')
    v[:,:3] = np.rint(np.array(points)*10000)
    v[:,3:6] = np.array(normal)*32767
    v[:,6] = material+256*part
    indices.append(np.array([0,1,2,0,2,3],'<u4').reshape(-1,1)+offset)
    vertices.append(v)

for side in (-1,1):
    x = side*.69
    z = .358+side*1.075
    quad([(x,y,w) for y,w in [(.008,-.717),(.008,1.433),(.082,1.433),(.082,-.717)]],(side,0,0),7,10)
    quad([(a,y,z) for a,y in [(-.69,.008),(.69,.008),(.69,.082),(-.69,.082)]],(0,0,side),7,10)
    for y,h,mat in [(.081,.05,2),(.075,.006,3),(.131,.006,3)]:
        quad([(side*.916,b,w) for b,w in [(y,-.142),(y,.858),(y+h,.858),(y+h,-.142)]],(side,0,0),mat)
    for w in np.linspace(-.142,.858,15):
        quad([(side*a,b,w) for a,b in [(.916,.081),(.927,.081),(.927,.131),(.916,.131)]],(0,0,1),3)
v = np.concatenate(vertices)
idx = np.concatenate(indices)
assert idx.max()<len(v) and len(idx)%3==0
with open(sys.argv[2],'wb') as f:
    f.write(struct.pack('<II',len(v),len(idx)))
    idx.tofile(f)
    v.tofile(f)
print(len(v),'vertices,',len(idx)//3,'triangles')
