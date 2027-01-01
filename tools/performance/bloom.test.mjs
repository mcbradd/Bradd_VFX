import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const source=readFileSync(new URL('../../studies/bloom.js',import.meta.url),'utf8')
const stub=source.replace(/^import .*$/gm,'').replace('const garden=',`
const parameterGrid=''
const createSurfaces=()=>()=>{}
const createStudy=(gl,field,layers)=>(time,x,y,pass)=>{
  for(const layer of layers)layer.draw?.(gl,false,pass,{})
}
const garden=`)
const {createBloom}=await import('data:text/javascript;base64,'+Buffer.from(stub).toString('base64'))
let shadows=0
const pollen=[]
const gl=new Proxy({
  clear(){shadows++},
  drawArrays(mode,first,count){pollen.push([first,count])}
},{get:(target,key)=>target[key]??(()=>{})})
const render=await createBloom(gl)
const draw=(pass=0,controls={},time=1,x=0,y=0,energy=.65)=>render(time,x,y,pass,energy,controls)
draw(1)
draw(4)
assert.equal(shadows,0)
draw()
draw(3,{split:.2},1,0,0,.4)
draw(2)
draw(1)
draw(4)
draw()
assert.equal(shadows,1)
assert.deepEqual(pollen[0],[164,496])
for(const [key,value] of Object.entries({yaw:.2,pitch:.2,amount:.2,steering:.2,tap:{time:.2}})){
  const before=shadows
  draw(0,{[key]:value})
  draw(0,{[key]:value})
  assert.equal(shadows,before+1,key)
  draw()
  assert.equal(shadows,before+2,key)
}
draw(0,{},2)
draw(0,{},2,.1)
draw(0,{},2,.1,.1)
assert.equal(shadows,14)
draw(0,{tap:{time:0}},2.58)
assert.deepEqual(pollen.at(-1),[0,660])
draw(0,{tap:{time:0}},2.59)
assert.deepEqual(pollen.at(-1),[164,496])
