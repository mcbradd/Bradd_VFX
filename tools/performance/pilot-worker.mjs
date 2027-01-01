// Compare all worker results to the exact synchronous pipeline using real plates.
// node tools/performance/pilot-worker.mjs <Pages root>
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
const site=new URL('studies/field/',process.argv[2]).href
const b=await chromium.launch({channel:'chrome',args:['--mute-audio']})
try{
  const p=await b.newPage({reducedMotion:'reduce'})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.goto(site)
  await p.waitForSelector('#seek[max="31"]:enabled')
  const result=await p.evaluate(async()=>{
    const script=document.querySelector('script[src*="pilot.js"]').src
    const tag=(await (await fetch(script)).text()).match(/motion\.js\?v=\d+/)[0]
    const {prepare}=await import('./'+tag)
    const images=await Promise.all(['opening','rest',1,2,3].map(async key=>{
      const image=new Image()
      image.src='pilot-'+key+'.webp'
      await image.decode()
      return image
    }))
    function source(n){
      const y=n===0?0:(n%8-(n<8?1:0))*352
      return {image:images[n===0?0:1+(n>>3)],y,crops:[[544,y],[688,y],[544,y+144],[688,y+144],[320,y+83]]}
    }
    function canvas(w,h){
      const c=document.createElement('canvas')
      c.width=w;c.height=h
      return c.getContext('2d',{willReadFrequently:true})
    }
    const a=canvas(544,352),b=canvas(144,144),c=canvas(544,352),d=canvas(144,144)
    const Native=Worker,received=new Map(),parents=new Set()
    let created=0,closed=0
    window.Worker=undefined
    const control=await prepare(source,a,b)
    if(control.prime)throw Error('Worker-free control still has a worker')
    window.Worker=class extends Native{
      constructor(...args){
        super(...args)
        created++
        parents.add(this)
        this.addEventListener('message',e=>{
          if(e.data.main)received.set(e.data.key,e.data.main)
        })
      }
      terminate(){parents.delete(this);closed++;super.terminate()}
    }
    const trial=await prepare(source,c,d)
    if(!trial.prime)throw Error('Worker unavailable')
    const write=c.putImageData.bind(c)
    let actual,checked=0
    c.putImageData=(image,...args)=>{actual=image;write(image,...args)}
    function check(x,y,w,h,n,mode){
      const one=new Uint32Array(x.getImageData(0,0,w,h).data.buffer)
      const two=new Uint32Array(y.getImageData(0,0,w,h).data.buffer)
      for(let k=0;k<one.length;k++)if(one[k]!==two[k])throw Error(['Mismatch',n,mode,w,k,one[k],two[k]].join(' '))
    }
    for(const mode of [2,1,4,0,3]){
      for(let n=0;n<32;n++){
        const key=mode*32+n
        trial.prime(n,mode)
        const stop=performance.now()+6000
        while(!received.has(key)&&performance.now()<stop)await new Promise(r=>setTimeout(r,4))
        if(!received.has(key))throw Error('Missing worker pose '+key)
        for(const split of [0,47,100]){
          control(n,mode,split)
          trial(n,mode,split)
          if(actual!==received.get(key))throw Error('Unexpected synchronous render '+key)
          check(a,c,544,352,n,mode)
          check(b,d,144,144,n,mode)
          checked++
        }
        received.delete(key)
      }
    }
    trial.stop()
    // A seek to a new mode with no ready buffer must never show the previous image.
    for(const n of [31,0,19,6,28]){
      trial.prime(n,2)
      control(n,2,80)
      trial(n,2,80)
      check(a,c,544,352,n,2)
      check(b,d,144,144,n,2)
    }
    await new Promise(resolve=>setTimeout(resolve,2800))
    return {checked,created,closed,workers:parents.size}
  })
  console.log(result,errors)
  assert.equal(result.checked,480)
  assert.equal(result.created,result.closed)
  assert.equal(result.workers,0)
  assert.deepEqual(errors,[])
}finally{await b.close()}
