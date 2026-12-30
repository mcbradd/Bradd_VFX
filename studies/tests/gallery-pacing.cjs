const fs=require('node:fs')
const path=require('node:path')
const assert=require('node:assert/strict')
const vm=require('node:vm')
const src=fs.readFileSync(path.join(__dirname,'../site.js'),'utf8')
const create=vm.runInNewContext('('+src.slice(src.indexOf('function createPacer'),src.indexOf('const pacer=createPacer'))+')')
function simulate(hz,interval=i=>1000/hz){
  const pacer=create()
  let t=1, last=0, frames=0, down=0, up=0
  for(let i=0;t<10000;i++,t+=interval(i)){
    if(!pacer.accept(t))continue
    frames++
    const result=last&&pacer.sample(t-last)
    if(result?.slow&&!down)down=t
    if(result?.recover&&!up)up=t
    last=t
  }
  console.log({hz,frames,down,up})
  return {frames,down,up}
}
for(const hz of [60,75,90,100,120,144,165,240]){
  const {frames,down,up}=simulate(hz)
  assert(Math.abs(frames-600)<=1)
  assert.equal(down,0)
  assert(up>2000)
}
for(const result of [simulate(30),simulate('mixed',i=>i%2?1000/60:1000/30)]){
  assert(result.down>0&&result.down<2000)
  assert.equal(result.up,0)
}
const pacer=create()
for(let i=0;i<31;i++)pacer.sample(33)
pacer.reset()
assert(pacer.accept(100000))
assert(!pacer.accept(100008))
assert.equal(pacer.sample(17),undefined)
