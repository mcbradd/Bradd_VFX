// Exercise the production draw count without a WebGL context.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

const source=readFileSync(new URL('../../studies/redline.js',import.meta.url),'utf8')
const start=source.indexOf('const rubber={')
const end=source.indexOf('export async function createRedline',start)
assert.ok(start>=0&&end>start)
const rubber=runInNewContext(source.slice(start,end)+'\nrubber',{rubberVertex:null,rubberFragment:null})
let rows
const gl={
  disable(){},enable(){},blendFunc(){},depthMask(){},
  drawArraysInstanced(mode,first,count,instances){
    assert.equal(first,0)
    assert.equal(instances,4)
    rows=count/2
  }
}
const f=Math.fround
function rowTime(time,row){
  const tick=Math.floor(f(f(time)*24))
  return f(f(time)-f((tick+1-row)/24))
}

// At fixed tick the shader time increases with the clock. Test each tick
// boundary on both sides, including JS and float32 rounding disagreements.
let minimum=Infinity
for(let tick=0;tick<=360;tick++){
  for(const delta of [-1e-6,-1e-8,0,1e-8,1e-6,1/48]){
    const shotTime=tick/24+delta
    if(shotTime<0||shotTime>15)continue
    rows=0
    rubber.draw(gl,false,0,{}, {directed:true,shotTime})
    const original=Math.min(207,Math.floor(24*shotTime))+2
    assert.equal(rows,Math.min(original,150))
    if(rows===original)continue
    const closing=rowTime(shotTime,rows-1)
    assert.ok(closing>f(6.1))
    minimum=Math.min(minimum,closing)
    for(let row=rows;row<original;row++)assert.ok(rowTime(shotTime,row)>=closing)
  }
}
assert.ok(Number.isFinite(minimum))
console.log('Minimum sampled closing time in seconds',minimum)
