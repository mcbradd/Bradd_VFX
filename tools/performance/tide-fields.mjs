import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import * as T from '../../studies/realtime/vendor/three.module.js'

const [reference,candidate]=process.argv.slice(2)
assert(reference&&candidate,'node tide-fields.mjs <reference> <candidate>')

const original=['reef-delta.gz','drift-delta.gz']
const packed=['reef-fields-a4e91d5150f5.gz','drift-fields-c0c3666e15df.gz']
const reef=JSON.parse(readFileSync(resolve(reference,'studies/lab/reef.json'),'utf8'))
const flows=[]
for(const [tree,expected] of [[reference,process.argv.includes('--packed-reference')?packed:original],[candidate,packed]]){
 const lab=resolve(tree,'studies/lab')
 const requests=[]
 // Use the real stream decoder. A missing packed input can trigger a successful
 // legacy fallback, so check the full request list even after a successful load.
 const fetch=async(file,{signal}={})=>{
  requests.push(file)
  signal?.throwIfAborted()
  return new Response(readFileSync(resolve(lab,file)))
 }
 const src=readFileSync(pathToFileURL(resolve(tree,'studies/lab/water.js')),'utf8')
 const cache=src.slice(src.indexOf('async function cache('),src.indexOf('// tools/bake-coastal-light'))
 assert.ok(cache.startsWith('async function cache('))
 const begin=src.indexOf('function restoreFrames('),end=src.indexOf('function whitewater(')
 assert.ok(begin>=0&&end>begin)
 const text=src.slice(begin,end).replace('return {map,residue,current,update,','return {frame,map,residue,current,update,')
 assert.ok(text.includes('return {frame,map'))
 const state=src.slice(src.indexOf('function seaState('),src.indexOf('export async function prepare('))
 const make=Function('T','fetch',cache+text+state+'\nreturn {tide,seaState}')
 const {tide,seaState}=make(T,fetch)
 const flow=await tide()
 assert.deepEqual(requests,expected,'Unexpected field transport for '+tree)
 flows.push({flow,seaState,requests})
}
const poses=[]
for(const mode of [0,1,2,3])for(const level of [.3,1,1.7]){
 for(let i=0;i<216;i++)poses.push({mode,level,time:(i+(i%7)/7)/12})
 for(const time of [0,2.28,2.43,12.63,17.999999,18,18.01,36,74.813])poses.push({mode,level,time})
}
const fieldKeys=['frame','map','residue','column','current']
const view=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength)
const fields=flow=>fieldKeys.map(key=>view(flow[key].image?.data??flow[key]))
const outputs=flows.map(x=>fields(x.flow))
const digest=createHash('sha256')
let checked=0
const args=[]
for(const {mode,level,time} of poses){
 const states=flows.map(({flow,seaState})=>seaState(time,level,mode,reef,flow))
 assert.deepEqual(states[0],states[1])
 const {sea,events,level:gain}=states[0]
 args.push([sea,events,gain])
 for(const {flow} of flows)flow.update(sea,events,gain)
 for(let i=0;i<fieldKeys.length;i++){
  const a=outputs[0][i],b=outputs[1][i]
  assert.ok(a.equals(b),fieldKeys[i]+' mismatch at '+JSON.stringify({time,level,mode}))
  checked+=a.length
  digest.update(a)
 }
}
const report={requests:flows.map(f=>f.requests),poses:poses.length,checked,digest:digest.digest('hex'),pairs:[]}
console.log('validated',report)
const run=(which,offset)=>{
 const {flow}=flows[which]
 const start=performance.now()
 for(let j=0;j<96;j++)flow.update(...args[(offset+j)%args.length])
 return (performance.now()-start)/96
}
for(let i=0;i<10;i++){
 const result=[]
 for(const side of i%2?[1,0]:[0,1])result[side]=run(side,i*223)
 report.pairs.push(result)
}
const median=arr=>{const a=arr.slice().sort((x,y)=>x-y);return (a[4]+a[5])/2}
report.median=[0,1].map(i=>median(report.pairs.map(pair=>pair[i])))
report.deltaPct=100*(report.median[1]/report.median[0]-1)
report.wins=report.pairs.filter(([a,b])=>b<a).length
writeFileSync('tide-fields.json',JSON.stringify(report,null,2))
console.log(report)
