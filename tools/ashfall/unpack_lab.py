"""Blender 5.2 with factory settings. Pass -- followed by the local GLB path."""
from pathlib import Path
import bpy,sys,struct,json
import numpy as np

src=Path(sys.argv[-1]).resolve()
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(src),import_pack_images=True)
out=src.with_suffix('')
data=src.read_bytes()
length=struct.unpack_from('<I',data,12)[0]
doc=json.loads(data[20:20+length])
print('asset', src.name,len(doc['meshes']),len(doc['materials']),doc.get('extensionsRequired'), flush=True)
for i,image in enumerate(doc.get('images',[])):
    v=doc['bufferViews'][image['bufferView']]
    off=28+length+v.get('byteOffset',0)
    dest=out.with_name(out.name+'_'+str(i)+'.img')
    dest.write_bytes(data[off:off+v['byteLength']])
print('pbr',doc['materials'][0])
for obj in bpy.context.scene.objects:
    if obj.type!='MESH':continue
    m=obj.data
    print(obj.name, len(m.vertices),len(m.polygons),list(obj.dimensions),list(obj.location),flush=True)
    if len(m.polygons)>100000: continue
    m.calc_loop_triangles()
    def read(what,key,dtype,n):
        a=np.empty(len(what)*n,dtype=dtype)
        what.foreach_get(key,a)
        return a.reshape(len(what),n)
    v=read(m.vertices,'co','f',3)
    a=np.asarray(obj.matrix_world)
    # Blender x,y,z to glTF right,up,toward viewer
    r=np.array([[1,0,0],[0,0,1],[0,-1,0]])
    pts=(v@a[:3,:3].T+a[:3,3])@r.T
    vi=read(m.loops,'vertex_index','i',1).ravel()
    normal=read(m.corner_normals,'vector','f',3)@np.linalg.inv(a[:3,:3])@r.T
    uv=read(m.uv_layers.active.data,'uv','f',2)
    uv[:,1]=1-uv[:,1]
    faces=read(m.loop_triangles,'loops','i',3)
    mat=doc['materials'][0]
    pbr=mat['pbrMetallicRoughness']
    maps=[doc['textures'][m['index']]['source'] for m in (pbr['baseColorTexture'],mat['normalTexture'],pbr['metallicRoughnessTexture'])]
    np.savez(out.with_suffix('.npz'),p=pts[vi],n=normal,uv=uv,f=faces,maps=maps)
    print(pts.min(0),pts.max(0),uv.min(0),uv.max(0))
