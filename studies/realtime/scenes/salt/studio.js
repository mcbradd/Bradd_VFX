import {shiftedShadows} from './lights.js'

// The turntable uses the original rigid pose. Its rear foot is lifted
// above the floor, with a distinct shadow in the side and rear views.
function groundContact(position, floor) {
  let ground = Infinity
  for (let i=0; i<position.count; ++i) ground = Math.min(ground,position.getY(i)-.0005)
  // Add the short-range floor contact term near the lowest sole.
  // The original bake carries the penumbra under the raised shoes.
  const scale = 256/1.7
  for (let i=0; i<position.count; ++i) {
    const h = (position.getY(i)-ground)*scale
    if (h>3) continue
    const x = position.getX(i)*scale+127.5, z = -position.getZ(i)*scale+127.5
    for (let u=Math.ceil(x-5); u<=x+5; ++u) for (let v=Math.ceil(z-5); v<=z+5; ++v) {
      const d2 = (u-x)**2+(v-z)**2+2*h*h
      const pixel = (v*256+u)*4+3
      floor[pixel] = Math.min(floor[pixel],255*(1-Math.exp(-.22*d2)))
    }
  }
  return ground
}

// Pixal is a single indexed primitive with two lossless embedded maps and no normals.
async function robot(THREE, buffer, visibility, floor, signal) {
  const view = new DataView(buffer)
  const length = view.getUint32(12, true)
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, length)))
  const bytes = index => {
    const {byteOffset, byteLength} = json.bufferViews[index]
    return new Uint8Array(buffer, length + 28 + byteOffset, byteLength)
  }
  const primitive = json.meshes[0].primitives[0]
  const attribute = (index, Type, width) => {
    const data = bytes(json.accessors[index].bufferView)
    return new THREE.BufferAttribute(new Type(buffer, data.byteOffset, data.byteLength / Type.BYTES_PER_ELEMENT), width)
  }
  const mesh = new THREE.BufferGeometry()
  mesh.setAttribute('position', attribute(primitive.attributes.POSITION, Float32Array, 3))
  mesh.setAttribute('uv', attribute(primitive.attributes.TEXCOORD_0, Float32Array, 2))
  mesh.setAttribute('visibility', new THREE.BufferAttribute(visibility, 4, true))
  const indices=attribute(primitive.indices, Uint32Array, 1)
  mesh.setIndex(mesh.attributes.position.count<=65535
    ? new THREE.Uint16BufferAttribute(indices.array,1) : indices)
  // A failed decode must not mutate the shared floor or leak its sibling bitmap.
  const decoded = await Promise.allSettled(json.images.map(async image => {
    const blob = new Blob([bytes(image.bufferView)], {type: image.mimeType})
    return createImageBitmap(blob, {colorSpaceConversion: 'none'})
  }))
  const failure = decoded.find(result => result.status === 'rejected')
  if (failure || signal?.aborted || decoded.length !== 2) {
    for (const result of decoded) result.value?.close()
    mesh.dispose()
    signal?.throwIfAborted()
    throw failure?.reason ?? Error('Expected two studio maps')
  }
  const groundY = groundContact(mesh.attributes.position,floor)
  mesh.computeVertexNormals()
  mesh.computeBoundingBox()
  const maps = decoded.map(({value}) => {
    const texture = new THREE.Texture(value)
    texture.generateMipmaps = true
    texture.minFilter = THREE.LinearMipmapLinearFilter
    texture.flipY = false
    texture.needsUpdate = true
    return texture
  })
  maps[0].colorSpace = THREE.SRGBColorSpace
  return {mesh, maps, groundY}
}

const vertexShader = `
attribute vec4 visibility;
varying vec4 exposure;
varying vec3 world, smoothNormal;
varying vec2 tex;
void main(){
  world = (modelMatrix * vec4(position, 1.)).xyz;
  smoothNormal = normal;
  tex = uv;
  exposure = visibility;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
}`

const fragmentShader = `
uniform sampler2D paint, finish, shadow;
uniform highp sampler3D display;
uniform float turn;
uniform sampler2D depth0, depth1, depth2;
uniform mat4 lightMatrix[3];
uniform int stage, mode;
uniform float intensity;
varying vec3 world, smoothNormal;
varying vec4 exposure;
varying vec2 tex;

// Sample a widening disk in light space. The depth field uses 0.1 to 10 m.
float visibilityAt(sampler2D depthMap, mat4 transform, vec3 normal, float radius) {
  vec4 clip=transform*vec4(world+.003*normal,1.);
  vec3 uvz=clip.xyz/clip.w*.5+.5;
  if(clip.w<=0. || any(greaterThan(abs(uvz.xy-.5),vec2(.49)))) return 1.;
  float receiver=clip.w;
  float distance=0.;
  float blocked=0.;
  for(int i=0;i<12;i++){
    float a=float(i)*2.4;
    vec2 offset=vec2(cos(a),sin(a))*sqrt((float(i)+.5)/12.)*.035;
    float sampleDepth=1./(10.-9.9*textureLod(depthMap,uvz.xy+offset,0.).r);
    if(sampleDepth<receiver-.008){
      distance+=receiver-sampleDepth;
      blocked+=1.;
    }
  }
  float width=clamp(.71*radius*distance/(max(1.,blocked)*receiver*receiver),.002,.1);
  float visible=0.;
  for(int i=0;i<32;i++){
    float a=float(i)*2.4;
    vec2 offset=vec2(cos(a),sin(a))*sqrt((float(i)+.5)/32.)*width;
    float sampleDepth=1./(10.-9.9*textureLod(depthMap,uvz.xy+offset,0.).r);
    visible+=step(receiver-.008,sampleDepth);
  }
  return visible/32.;
}

vec3 disk(vec3 center, float radius, float power, vec3 tint, vec3 N, vec3 V,
          vec3 diffuse, vec3 f0, float rough, float visibility) {
  vec3 offset = center - world;
  float dist = length(offset);
  vec3 L = offset / dist;
  float facing = max(dot(normalize(center), L), 0.);
  float lambert = max(dot(N,L),0.);
  float width = radius / dist;
  float soft = max(0., (dot(N,L) + width*.5) / (1.+width*.5));
  vec3 H = normalize(L+V);
  float nh = max(dot(N,H),0.);
  float nv = max(.05,dot(N,V));
  float a = rough*rough;
  float spread = a*a + width*width*.25;
  float d = 1. - nh*nh*(1.-spread);
  float specular = spread / (4.*d*d*max(.2,nv)) * lambert;
  vec3 reflected = reflect(-V,N);
  float edge = length(reflected-L);
  float penumbra = max(.09,a*1.22);
  float highlight = 1.-smoothstep(width-penumbra,width+penumbra,edge);
  specular = mix(specular,highlight/(width*width+penumbra*penumbra),.6);
  vec3 fresnel = f0 + (1.-f0)*pow(1.-max(0.,dot(V,H)),5.);
  return visibility*tint*power*facing/(39.4784*dist*dist) * (diffuse*(1.-fresnel)*soft + fresnel*specular*1.69);
}

void main(){
  if(mode==2){gl_FragColor=vec4(vec3(stage==1?.17:.83),1.);return;}
  vec3 V = normalize(cameraPosition-world);
  vec3 N = stage == 1 ? normalize(smoothNormal) : normalize(cross(dFdx(world),dFdy(world)));
  if(dot(N,V)<0.) N = -N;
  // Keep hard boundaries on the shell, lens rim and joints.
  if(stage==0 && dot(N,smoothNormal)>.7) N=normalize(mix(N,normalize(smoothNormal),.70));
  vec3 base = stage == 1 ? vec3(.8) : texture2D(paint,tex).rgb;
  vec2 rm = stage == 1 ? vec2(.5,0.) : texture2D(finish,tex).gb;
  if(mode==1) {base=vec3(.48); rm=vec2(.7,0.);}
  vec3 diffuse = base*(1.-rm.y);
  vec3 f0 = mix(vec3(.04),base,rm.y);
  vec4 visible = stage == 1 ? texture2D(shadow,vec2(world.x,-world.z)/1.7+.5) : exposure;
  if(turn!=0.){
    visible.xyz=vec3(visibilityAt(depth0,lightMatrix[0],N,1.),
                     visibilityAt(depth1,lightMatrix[1],N,.625),
                     visibilityAt(depth2,lightMatrix[2],N,.6));
  }
  if(stage==1) visible.xyz*=smoothstep(.0,.24,visible.w);
  if(intensity!=1.) visible=clamp(1.-(1.-visible)*intensity,0.,1.);
  mat3 r = mat3(cos(turn),0.,-sin(turn), 0.,1.,0., sin(turn),0.,cos(turn));
  vec3 sky = vec3(.285,.315,.37);
  vec3 direct = disk(r*vec3(-1.6,2.8,1.2),1.,175.,vec3(1,.87,.72),N,V,diffuse,f0,rm.x,visible.x);
  direct += disk(r*vec3(1.1,1.65,-.8),.625,180.,vec3(.6,.82,1),N,V,diffuse,f0,rm.x,visible.y);
  direct += disk(r*vec3(.6,.4,1.6),.6,27.,vec3(1,.67,.46),N,V,diffuse,f0,rm.x,visible.z);
  vec3 light;
  if(stage==1) {
    float spill = 1.-smoothstep(1.9,6.7,length(world));
    // A soft wall wash keeps the cove continuous beyond the lit stage.
    float wall = smoothstep(3.7,7.55,length(world.xz));
    vec3 wash = mix(vec3(.16,.165,.17),vec3(.28,.29,.30),smoothstep(0.,5.7,world.y));
    light = direct*2.75*(1.-wall) + diffuse*sky*(.08+.55*visible.w)*spill + wash*wall;
    light *= mix(vec3(1.17,.95,.82),vec3(1.),smoothstep(.52,.98,visible.w));
  } else {
    // The three fixed disks and the white floor illuminate different
    // hemispheres. The floor is most visible at grazing incidence.
    float down = .5-.5*N.y;
    vec3 bounce = mix(sky,vec3(.72,.74,.78),down);
    vec3 mirror = reflect(-V,N);
    float ground = 1.-smoothstep(-.55,.08,mirror.y);
    float grazing = pow(1.-max(0.,dot(N,V)),1.5);
    vec3 F=f0+(1.-f0)*pow(1.-clamp(dot(N,V),0.,1.),5.);
    vec3 indirect = (diffuse*(1.-F)*(.82+.30*down)+F*.24)*bounce;
    indirect += F*ground*vec3(.9,1.02,1.16)*(1.-.48*rm.x);
    indirect += f0*bounce*(1.-ground)*visible.w*rm.y*1.47;
    indirect += vec3(.22,.224,.229)*ground*grazing*(1.-.8*rm.x);
    light = direct*3.28 + indirect*visible.w;
    light *= vec3(1.,.99,.98)*(1.-.5*(1.-rm.x)*rm.y);
    light += diffuse*sky*(.3+.075*down);
  }
  vec3 coord = (clamp((log2(max(light,vec3(.00024414)))+12.)/16.,0.,1.)*47.+.5)/48.;
  vec3 color = texture(display,coord).rgb;
  if(mode==3) color=stage==1?vec3(.19,.21,.32):base.r>base.g*1.5?vec3(.95,.28,.1):vec3(.2,.72,.76);
  if(mode==4) color=stage==1?vec3(1.-visible.w,1.-visible.x,1.-visible.y):vec3(.05);
  gl_FragColor=vec4(color,1.);
}`

// A continuous infinity cove for low inspection angles. The directed lens
// sees only the flat portion. A quarter circle joins the white stage to
// the studio wall, with room above the maximum upward inspection tilt.
function studioFloor(THREE, groundY) {
  const profile = [new THREE.Vector2(0,groundY)]
  const radius = 2.4
  const rim = 5.6
  for (let i=0; i<=24; ++i) {
    const a = i*Math.PI/48
    profile.push(new THREE.Vector2(rim+radius*Math.sin(a),groundY+radius*(1-Math.cos(a))))
  }
  profile.push(new THREE.Vector2(rim+radius,groundY+12))
  return new THREE.LatheGeometry(profile,192)
}

export async function createShot({THREE, renderer, assetURL, signal}) {
  const load = async name => {
    const result = await fetch(assetURL(name), {signal})
    if (!result.ok) throw Error('Missing studio asset ' + name)
    return result.arrayBuffer()
  }
  const data = 'data/salt-circuit/sim/'
  const [candidate, housing, floor, lut] = await Promise.all([
    load(data+'pixal-webp.glb').catch(() => null), load(data+'housing.bin'), load(data+'floor.bin'), load(data+'display.bin')
  ])
  signal?.throwIfAborted()
  const floorLight = new Uint8Array(floor)
  const build = buffer => robot(THREE, buffer, new Uint8Array(housing), floorLight, signal)
  let model
  if (candidate) {
    try { model = await build(candidate) }
    catch (error) { if (signal?.aborted) throw error }
  }
  const {mesh, maps, groundY} = model ?? await build(await load(data+'pixal.glb'))
  const shadow = new THREE.DataTexture(floorLight, 256, 256)
  const rgb = new Uint8Array(lut)
  const rgba = new Uint8Array(rgb.length * 4 / 3)
  for (let i = 0; i < rgb.length; i += 3) rgba.set(rgb.subarray(i,i+3),i*4/3)
  const display = new THREE.Data3DTexture(rgba, 48, 48, 48)
  for (const texture of [shadow, display]) {
    texture.minFilter = texture.magFilter = THREE.LinearFilter
    texture.needsUpdate = true
  }
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(1, 16/9, .01, 250)
  camera.filmGauge = 36
  camera.setFocalLength(59)
  const orbitTarget = new THREE.Vector3(0,-.025,0)
  const ground = studioFloor(THREE,groundY)
  const moved = shiftedShadows(THREE,renderer,mesh)
  const materials = [mesh,ground].map((geometry, stage) => {
    const uniforms = {
      ...moved.uniforms,intensity:{value:1},
      paint: {value:maps[0]}, finish: {value:maps[1]}, shadow:{value:shadow}, display:{value:display},
      stage:{value:stage}, mode:{value:0}, turn:{value:0}
    }
    const material = new THREE.ShaderMaterial({vertexShader,fragmentShader,uniforms,side:THREE.DoubleSide})
    scene.add(new THREE.Mesh(geometry,material))
    return material
  })
  return {
    scene, camera, orbitTarget, eyeFloor:groundY+.02,
    update({localFrame, light, pass,intensity}) {
      const a = localFrame * Math.PI/60
      camera.position.set(2.58*Math.sin(a), .78, 2.58*Math.cos(a))
      camera.lookAt(orbitTarget)
      for (const material of materials) {
        material.uniforms.intensity.value=intensity
        material.uniforms.turn.value = light
        material.uniforms.mode.value = ['final','clay','mesh','ids','effects'].indexOf(pass)
        material.wireframe = pass === 'mesh'
      }
    },
    render({light,pass}) {
      if(pass!=='mesh'&&pass!=='ids')moved.update(light)
      renderer.render(scene,camera)
    },
    dispose() {
      moved.dispose()
      for (const item of [mesh,ground,shadow,display,...materials,...maps]) item.dispose()
      for (const map of maps) map.image.close()
    }
  }
}
