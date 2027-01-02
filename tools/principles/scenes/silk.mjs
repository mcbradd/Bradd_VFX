import {silk} from '../../../studies/lab/silk.js'
import {fx, scene, world} from '../../../studies/lab/common.js'
import {contactFill, drapePose, drapeWidth, seamWidth, supportRadius} from '../../../studies/principles/silk.mjs'

function distance(a,b,start=0) {
  let error=0
  for(let i=start;i<a.length;i+=3) {
    error=Math.max(error,Math.hypot(a[i]-b[i],a[i+1]-b[i+1],a[i+2]-b[i+2]))
  }
  return error
}

export function measure() {
  const originalDocument=globalThis.document
  const groups=[scene,world,fx]
  const counts=groups.map(group=>group.children.length)
  // Exercise the actual geometry and material updates without a GPU context.
  globalThis.document={createElement:()=>({getContext:()=>new Proxy({}, {get:()=>()=>{}})})}
  try {
    const demo=silk()
    const cloth=fx.children.at(-1)
    const {position,uv}=cloth.geometry.attributes
    const material=cloth.material
    const shader={uniforms:{},vertexShader:'#include <project_vertex>',fragmentShader:'#include <opaque_fragment>'}
    material.onBeforeCompile(shader)
    const initialUV=uv.array.slice()
    const edgeVertices=[]
    for(let i=0;i<uv.count;i++) {
      if(Math.max(Math.abs(uv.getX(i)-.5),Math.abs(uv.getY(i)-.5))>.4999) edgeVertices.push(i)
    }
    if(!edgeVertices.length)throw Error('Missing free hem')
    let penetration=0,crownError=0,crownFill=Infinity,hemFill=0,glint=0
    let uvShift=0,minRoughness=Infinity,maxRoughness=0
    for(const variant of [0,1,2,3]) {
      for(const time of [0,2.4,4,7.5,9,13.5,17.99]) {
        demo.update(time,1.7,variant)
        const pose=drapePose(time,1.7,variant)
        const center=shader.uniforms.supportCenter.value
        const fill={fill:shader.uniforms.goldBounce.value}
        glint=Math.max(glint,shader.uniforms.threadGlint.value)
        minRoughness=Math.min(minRoughness,material.roughness)
        maxRoughness=Math.max(maxRoughness,material.roughness)
        for(let i=0;i<position.count;i++) {
          const x=position.getX(i)-center.x,y=position.getY(i)-center.y,z=position.getZ(i)-center.z
          const radius=Math.hypot(x,y,z)
          penetration=Math.max(penetration,supportRadius-radius)
          if(i===0) {
            crownError=Math.max(crownError,Math.hypot(position.getX(i)-pose.x,position.getY(i)-pose.y-supportRadius,position.getZ(i)))
            crownFill=Math.min(crownFill,contactFill(radius,Math.hypot(uv.getX(i)-.5,uv.getY(i)-.5)*drapeWidth,fill))
          }
          uvShift=Math.max(uvShift,Math.abs(uv.getX(i)-initialUV[2*i]),Math.abs(uv.getY(i)-initialUV[2*i+1]))
        }
        for(const i of edgeVertices) {
          const radius=Math.hypot(position.getX(i)-center.x,position.getY(i)-center.y,position.getZ(i)-center.z)
          hemFill=Math.max(hemFill,contactFill(radius,Math.hypot(uv.getX(i)-.5,uv.getY(i)-.5)*drapeWidth,fill))
        }
      }
    }
    const capture=(time,gain)=>{
      demo.update(time,gain,3)
      return position.array.slice()
    }
    const calm=capture(4,0),gust=capture(4,1.7)
    const hemShift=Math.max(...edgeVertices.map(i=>Math.hypot(
      calm[3*i]-gust[3*i],calm[3*i+1]-gust[3*i+1],calm[3*i+2]-gust[3*i+2])))
    capture(10,1.7)
    const rewind=capture(4,1.7)
    const first=capture(0,1.7),last=capture(18,1.7)
    const seam=Number(shader.fragmentShader.match(/float binding=1.-smoothstep\([^,]+,([\d.]+),/)[1])
    if(seam!==seamWidth || !shader.fragmentShader.includes('*'+drapeWidth))throw Error('Hem and weave scales diverged')
    return {
      contact:{penetration_m:penetration,crown_error_m:crownError},
      lighting:{crown_fill:crownFill,hem_fill:hemFill,grazing_gain:glint},
      effects:{hem_shift_m:hemShift,root_shift_m:Math.hypot(calm[0]-gust[0],calm[1]-gust[1],calm[2]-gust[2]),
        replay_error_m:distance(gust,rewind),loop_error_m:distance(first,last)},
      detail:{uv_shift:uvShift,roughness_range:maxRoughness-minRoughness,seam_width_m:seam}
    }
  } finally {
    if(originalDocument===undefined)delete globalThis.document
    else globalThis.document=originalDocument
    for(const [index,group] of groups.entries()) {
      while(group.children.length>counts[index])group.remove(group.children.at(-1))
    }
  }
}
