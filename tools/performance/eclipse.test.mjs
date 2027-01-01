import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const source=readFileSync(new URL('../../studies/eclipse.js',import.meta.url),'utf8')
const thresholds=[...source.matchAll(/stars\(v,([\d.]+),([\d.]+)\)/g)].map(m=>Number(m[2]))
assert.deepEqual(thresholds,[.964,.927,.83,.74])
assert.match(source,/if\(h<=threshold\)return vec3\(0\.\);/)
assert.match(source,/smoothstep\(threshold,1\.,h\)/)
assert.match(source,/vec3 initialRay=ray;/)
assert.match(source,/cross\(origin,initialRay\)/)

for(const threshold of thresholds){
  const edge=Math.fround(threshold)
  for(let i=0;i<=256;i++){
    const h=Math.fround(i/256)
    const t=Math.max(0,Math.min(1,(h-edge)/(1-edge)))
    const visibility=t*t*(3-2*t)
    assert.equal(h<=edge?0:visibility,visibility)
  }
  assert.equal(Math.max(0,(edge-edge)/(1-edge)),0)
}
