// Loaded by field-worlds.py with the portfolio's own Three.js build.
import * as THREE from '/three.module.js'

const renderer = new THREE.WebGLRenderer({preserveDrawingBuffer:true, antialias:false})
renderer.setSize(320,192)
const camera = new THREE.PerspectiveCamera(50,320/192,.1,80)
camera.position.set(0,1,8)
const scene = new THREE.Scene()
scene.background = new THREE.Color(0x132536)
scene.add(new THREE.HemisphereLight(0xeceaff,0x8c9b94,2))
const light = new THREE.DirectionalLight(0xffdcaa,3)
light.position.set(3,6,4)
scene.add(light)
const geometry = new THREE.BoxGeometry(.32,.7,.32)
const material = new THREE.MeshStandardMaterial({color:0xd18744,roughness:.45})
const samples = []
for (let i=0;i<256;i++) {
  samples.push(new THREE.Matrix4().makeTranslation((i%16-7.5)*.55,1,Math.floor(i/16)*-.6))
}
function capture() {
  renderer.render(scene,camera)
  const pixels = new Uint8Array(320*192*4)
  const gl = renderer.getContext()
  gl.readPixels(0,0,320,192,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
  return {pixels,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles}
}
function diff(a,b) {
  return a.reduce((count,v,i)=>count+(v!==b[i]),0)
}
const group = new THREE.Group()
scene.add(group)
for (const matrix of samples) {
  const obj = new THREE.Mesh(geometry,material)
  obj.matrixAutoUpdate = false
  obj.matrix.copy(matrix)
  group.add(obj)
}
const full = capture()
scene.remove(group)
const batch = new THREE.InstancedMesh(geometry,material,samples.length)
samples.forEach((matrix,i)=>batch.setMatrixAt(i,matrix))
scene.add(batch)
const merged = capture()
const changed = diff(full.pixels,merged.pixels)
const controls = []
for (const roughness of [.15,.85]) {
  material.roughness = roughness
  controls.push(capture().pixels)
}
const surface = diff(...controls)
material.roughness = .45
// Apply a local contact darkening factor in linear space. The two-pass difference
// checks visibility of a material response, not the quality of a baked AO map.
const tint = new THREE.Color(1,1,1)
for (let i=0;i<samples.length;i++) {
  tint.setRGB(1,1,1).multiplyScalar(i%2===0 ? .7 : 1)
  batch.setColorAt(i,tint)
}
const contact = capture()
const contactChange = diff(merged.pixels,contact.pixels)
const high = new THREE.SphereGeometry(.18,32,16)
const low = new THREE.SphereGeometry(.18,8,4)
const detail = new THREE.InstancedMesh(high,material,256)
samples.forEach((matrix,i)=>detail.setMatrixAt(i,matrix))
scene.remove(batch)
scene.add(detail)
const dense = capture()
scene.remove(detail)
for (const [start,count,shape] of [[0,64,high],[64,192,low]]) {
  const draw = new THREE.InstancedMesh(shape,material,count)
  for (let i=0;i<count;i++) draw.setMatrixAt(i,samples[i+start])
  scene.add(draw)
}
const reduced = capture()
const errors = dense.pixels.reduce((sum,value,i)=>sum+Math.abs(value-reduced.pixels[i]),0)
const sizes = data=>[data.calls,data.triangles]
function route(hz,collect) {
  let position = 0, ticks = 0, unlocked = false
  for (let display=1; display<=hz*3; display++) {
    while (ticks < Math.floor(display*120/hz)) {
      if (position === 96 && collect) unlocked = true
      position = Math.min(position+1, unlocked ? 216 : 120)
      ticks++
    }
  }
  return [position,ticks,unlocked]
}
function cameraResponse(hz) {
  let cameraX = 0, velocity = 0, effects = 0
  for (let tick=1;tick<=hz;tick++) {
    const target = tick/hz > .5 ? 1 : 0
    const old = cameraX
    cameraX += (target-cameraX) * (1-Math.exp(-8/hz))
    velocity = (cameraX-old)*hz
    if (target && tick===hz/2+1) effects++
  }
  return [cameraX,velocity,effects]
}
const response = [30,60,144].map(cameraResponse)
const routes = [30,60,144].map(hz=>route(hz,true))
const blocked = route(60,false)
window.result = {response,routes,blocked,single:sizes(full),batch:sizes(merged),changed,surface,contactChange,
  dense:sizes(dense),lod:sizes(reduced),meanRGBA:errors/dense.pixels.length}
renderer.dispose()
