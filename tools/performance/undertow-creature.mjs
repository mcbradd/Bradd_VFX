// node tools/performance/undertow-creature.mjs /path/to/reference/checkout
// Compare the live rig's CPU deformation with an unmodified copy in another checkout.
import {deepStrictEqual as equal, ok} from 'node:assert'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createCreature} from '../../studies/undertow/creature.js'

if(!process.argv[2])throw Error('Pass a separate reference checkout')
const url=pathToFileURL(resolve(process.argv[2],'studies/undertow/creature.js'))
ok(url.href!==new URL('../../studies/undertow/creature.js',import.meta.url).href)
const reference=(await import(url)).createCreature(), candidate=createCreature()
equal(candidate.root.children.length,reference.root.children.length)
function compare(frame){
  const a=reference.root.children,b=candidate.root.children
  const bytes=x=>Buffer.from(x.buffer,x.byteOffset,x.byteLength)
  for(let i=0;i<a.length;i++){
    const label=frame+' '+a[i].name
    equal(a[i].name,b[i].name,label)
    equal(a[i].matrix.elements,b[i].matrix.elements,label)
    const g=a[i].geometry,h=b[i].geometry
    if(frame===0){
      equal(g.groups,h.groups,label)
      ok(bytes(g.index.array).equals(bytes(h.index.array)),label+' index')
      equal(Object.keys(g.attributes),Object.keys(h.attributes))
    }
    for(const key in g.attributes){
      const x=g.attributes[key],y=h.attributes[key]
      equal(x.version,y.version,label+' '+key+' uploads')
      ok(bytes(x.array).equals(bytes(y.array)),label+' '+key)
    }
  }
  for(const name in reference.anchors)equal(reference.anchors[name].toArray(),candidate.anchors[name].toArray(),frame+' '+name)
}
compare(0)
const frames=[0,1,28,30.5,32,33.125,38,43,49,50.5,59,62,62,67,74,85,92,96.5,100,123,155.9,233,285.1,359.99,360,-.25,59.14,145.2,1,275.25]
for(let i=0;i<30;i++)frames.push((i*23.1234567)%360)
if(process.argv.includes('--all'))for(let f=0;f<=360;f++)frames.push(f)
for(const f of frames){
  reference.pose(f)
  candidate.pose(f)
  compare(f)
}
console.log('Matched',frames.length,'poses,',candidate.root.children.length,'meshes and',Object.keys(candidate.anchors).length,'anchors')
const rigs=[reference,candidate],samples=[[],[]]
for(let i=0;i<96;i++)for(const j of [i%2,1-i%2]){
  const f=i%2===0?30+i*.64:(i*19.19)%360
  const start=performance.now()
  rigs[j].pose(f)
  samples[j].push(performance.now()-start)
}
function report(times){
  times.sort((a,b)=>a-b)
  return {median:times[48].toFixed(2),p90:times[86].toFixed(2)}
}
console.log('Pose time (ms, Node CPU only)',{reference:report(samples[0]),candidate:report(samples[1])})
