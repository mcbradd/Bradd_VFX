"""Headless Blender test. Use a fresh output directory after --."""
import bpy
from mathutils import Vector
from pathlib import Path
import json
import sys

out = Path(sys.argv[sys.argv.index("--")+1])
out.mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 3
scene.cycles.use_denoising = False
scene.render.resolution_x = 320
scene.render.resolution_y = 192
scene.render.resolution_percentage = 100
scene.render.fps = 24
scene.render.image_settings.file_format = 'PNG'
scene.view_settings.view_transform = 'Standard'
scene.world = bpy.data.worlds.new("Sky")
scene.world.color = (.14,.17,.24)
scene.view_layers[0].use_pass_diffuse_direct = True
scene.view_layers[0].use_pass_normal = True
scene.view_layers[0].use_pass_diffuse_color = True

def mat(name, color, rough=.55):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    shader = m.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (*color,1)
    shader.inputs['Roughness'].default_value = rough
    return m

def box(name, pos, size, material):
    bpy.ops.mesh.primitive_cube_add(location=pos)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(material)
    return obj

def render(name):
    scene.render.filepath = str(out / (name+'.png'))
    bpy.ops.render.render(write_still=True)

clay = mat('Clay',(.4,.4,.4))
metal = mat('Painted iron',(.08,.22,.24),.32)
accent = mat('Safety orange',(.88,.14,.02))
stone = mat('Stone',(.22,.24,.27))
lamp = mat('Lamp',(.9,.65,.15))
lamp.node_tree.nodes.get('Principled BSDF').inputs['Emission Color'].default_value = (1,.48,.12,1)
lamp.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value = 3
ground = box('Floor',(0,0,-.05),(10,10,.1),stone)
prop = box('Housing',(0,0,.75),(1.6,1,1.5),metal)
bpy.ops.object.camera_add(location=(3,-5,2.8))
cam = scene.camera = bpy.context.object
cam.data.lens = 52
cam.rotation_euler = (Vector((0,0,.75))-cam.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.light_add(type='AREA', location=(-2,-3,4))
key = bpy.context.object
key.data.energy = 650
key.data.size = 3
key.rotation_euler = (Vector((0,0,.75))-key.location).to_track_quat('-Z','Y').to_euler()
for frame in (1,17):
    scene.frame_set(frame)
    cam.location.x = 3+(frame-1)/32
    cam.keyframe_insert(data_path="location")
scene.frame_set(1)
scene.view_layers[0].material_override = clay
reference = []
for frame in range(1,18):
    scene.frame_set(frame)
    reference.append(tuple(cam.location))
    render('layout%02d' % frame)
scene.frame_set(1)
scene.view_layers[0].material_override = None
bevel = prop.modifiers.new('Machined edge','BEVEL')
bevel.width = .045
bevel.segments = 3
box('Signal', (0,-.51,1.1),(.95,.02,.12),lamp)
for x in (-.58,.58):
    box('Guard',(x,-.52,.65),(.065,.04,1.1),accent)
for z in (.26,.42,.58):
    box('Vents',(0,-.51,z),(.85,.02,.055),stone)
bpy.context.view_layer.update()
bounds = [max(v[i] for v in prop.bound_box)-min(v[i] for v in prop.bound_box) for i in range(3)]
assert all(abs(a-b)<1e-5 for a,b in zip(bounds,(1.6,1,1.5)))
tree = scene.compositing_node_group = bpy.data.node_groups.new('Diagnostic passes','CompositorNodeTree')
source = tree.nodes.new('CompositorNodeRLayers')
for channel, tag in [('Normal','normal'),('Diffuse Color','albedo'),('Diffuse Direct','light')]:
    writer = tree.nodes.new('CompositorNodeOutputFile')
    writer.file_output_items.new('RGBA', tag)
    writer.directory = str(out)
    writer.file_name = tag
    tree.links.new(source.outputs[channel], writer.inputs[0])
render('finish')
scene.compositing_node_group = None
scene.view_layers[0].material_override = clay
render('clay')
scene.view_layers[0].material_override = None
ground.hide_render = True
for obj in scene.objects:
    if obj.type == 'MESH':
        modifier = obj.modifiers.new('Inspection','WIREFRAME')
        modifier.thickness = .009
render('wire')
for obj in scene.objects:
    if obj.type == 'MESH':
        obj.modifiers.remove(obj.modifiers['Inspection'])
ground.hide_render = False
moved = []
for frame in range(1,18):
    scene.frame_set(frame)
    cam.data.shift_x = .08 if frame == 7 else 0
    if (Vector(reference[frame-1])-cam.location).length > .0001 or cam.data.shift_x:
        moved.append(frame)
    render('shot%02d' % frame)
assert moved == [7]
(out/'checks.json').write_text(json.dumps(dict(bounds=bounds,drift=moved,version=bpy.app.version_string)))
