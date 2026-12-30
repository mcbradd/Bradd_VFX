import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import * as T from '../realtime/vendor/three.core.js'
import {buildFoam} from '../realtime/scenes/quay/foam.js'

const wakes=JSON.parse(await readFile(new URL('../realtime/data/last-orders/foam.json',import.meta.url)))
for(const [shot,keys] of wakes.entries()){
  let geo
  const update=buildFoam({T,resources:new Set(),mesh(_,g){geo=g;return new T.Mesh(g)}},null,keys,shot===1)
  const {position,normal}=geo.attributes
  const indicesPerRidge=42*8*6
  assert.equal(geo.index.count,[25,28][shot]*indicesPerRidge)
  // Visit fractional frames in both directions to exercise expanding and shrinking ranges.
  for(let i=0;i<320;i++){
    const frame=shot*80+(i%2?319-i:i)/4+(i%2?.25:0)
    update(frame,1.25)
    const drawn=geo.drawRange.count
    assert(drawn>0 && drawn<=geo.index.count)
    const end=(geo.index.getX(drawn-5)+1)*3
    for(const attr of [position,normal]){
      assert.equal(attr.updateRanges.length,1)
      const [{start,count}]=attr.updateRanges
      assert.equal(start,0)
      assert.equal(count,drawn/indicesPerRidge*43*8*3)
      assert(count===end && count<=attr.array.length)
    }
  }
}
