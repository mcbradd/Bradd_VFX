import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {posix} from 'node:path'
import * as THREE from '../../studies/realtime/vendor/three.module.js'

const base='studies/realtime/'
const vendor=new URL('../../'+base+'vendor/three.module.js',import.meta.url).href
function entry(slug,original){
  const modules=new Map()
  function resolve(path){
    if(modules.has(path))return modules.get(path)
    const source=original?execFileSync('git',['show','330b3d5:'+base+path],{encoding:'utf8'}):
      readFileSync(base+path,'utf8')
    const code=source.replaceAll(/^(?:import .*|}) from '([^']+)'/gm,(match,name)=>{
      const prefix=match.slice(0,match.indexOf('from '))
      if(name==='three')return prefix+"from '"+vendor+"'"
      const file=name.split('?')[0].replace(/^three\/addons\//,'vendor/addons/')
      const target=file.startsWith('.')?posix.join(posix.dirname(path),file):file
      return prefix+"from '"+resolve(target)+"'"
    })
    const url='data:text/javascript;base64,'+Buffer.from(code).toString('base64')
    modules.set(path,url)
    return url
  }
  return import(resolve('scenes/'+slug+'.js'))
}

function digest(array){
  return createHash('sha256').update(array).digest('hex')
}
async function sample(slug,original){
  const {createFilm}=await entry(slug,original)
  const renderer={shadowMap:{}}
  const film=await createFilm({THREE,renderer,assetURL:path=>base+path})
  const frames=[]
  const geometry=new Map()
  for(const frame of [0,12.25,79,160,214.75,239,80,93.5,159,0]){
    for(const pass of ['final','mesh','ids','clay','effects']){
      const intensity=pass==='ids'?0:pass==='effects'?.45:1
      film.update({frame,shot:Math.floor(frame/80),pass,intensity,light:.36})
      film.scene.updateMatrixWorld(true)
      const meshes=[]
      film.scene.traverseVisible(obj=>{
        if(!obj.isMesh)return
        const g=obj.geometry
        const attributes=[...Object.entries(g.attributes),['index',g.index]].filter(([,a])=>a)
        const buffers=attributes.map(([name,attr])=>{
          const cached=geometry.get(attr)
          if(cached?.version===attr.version)return cached.value
          const value=[name,attr.array.constructor.name,attr.normalized,digest(attr.array)]
          geometry.set(attr,{version:attr.version,value})
          return value
        })
        const m=obj.material
        meshes.push([obj.userData.kind,obj.matrixWorld.toArray(),g.drawRange,buffers,
          m.uniforms?.hullSdf?digest(m.uniforms.hullSdf.value.image.data):null,
          m.type,m.color?.getHex(),m.wireframe,m.customProgramCacheKey(),obj.renderOrder])
      })
      frames.push([film.camera.matrixWorld.toArray(),film.camera.projectionMatrix.toArray(),meshes])
    }
  }
  film.dispose()
  return frames
}
globalThis.fetch=async path=>({ok:true,json:async()=>JSON.parse(readFileSync(path,'utf8'))})
for(const slug of ['still-water','last-orders']){
  const reference=await sample(slug,true)
  const current=await sample(slug,false)
  for(let i=0;i<reference.length;i++){
    assert.equal(digest(JSON.stringify(current[i])),digest(JSON.stringify(reference[i])),slug+' sample '+i)
  }
  console.log(slug,reference.length,'matching scene states')
}
