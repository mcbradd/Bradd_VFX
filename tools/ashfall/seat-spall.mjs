// Rebuild the contact heights in spall.js from the same apron geometry
// used by the clearance tests. Use --write to refresh both tables.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {impactPoint,gravity} from '../../studies/ashfall/flight-world.js'
import {pieces,position,orientation,seats} from '../../studies/ashfall/spall.js'
import {terrainY} from './apron.mjs'

const contacts=[]
function support(id,f,spacing=.009){
  const part=pieces()[id],turn=orientation(part,f)
  const [x,,z]=position(impactPoint,gravity,id,f)
  const extent=(a,b)=>Math.hypot(...a.map((v,k)=>v-b[k]))
  let h=Infinity
  for(const {corners} of part.tris){
    const [a,b,c]=corners.map(turn)
    const n=Math.max(1,Math.ceil(Math.max(extent(a,b),extent(b,c),extent(a,c))/spacing))
    for(let i=0;i<=n;i++)for(let j=0;j<=n-i;j++){
      const q=k=>a[k]+(b[k]-a[k])*i/n+(c[k]-a[k])*j/n
      if(q(1)<-.012)continue
      const u=x+q(0),v=z+q(2),floor=terrainY(u,v)
      const y=floor-q(1)
      if(y<h){
        h=y
        if(f===part.hit)contacts[id]=[u,floor,v].map(t=>+t.toFixed(6))
      }
    }
  }
  assert.ok(Number.isFinite(h))
  return +h.toFixed(6)
}

const sample=pieces().map(({hit},id)=>Array.from({length:6},(_,k)=>support(id,hit+k)))
if(process.argv.includes('--write')){
  const file=new URL('../../studies/ashfall/spall.js',import.meta.url)
  const source=readFileSync(file,'utf8')
  const start=source.indexOf('export const seats='),end=source.indexOf('export function position')
  assert.ok(start>0&&end>start)
  const table=(name,rows)=>'export const '+name+'=[\n'+rows.map(row=>'  '+JSON.stringify(row)).join(',\n')+'\n]\n'
  const output=table('seats',sample)+'// First contact between each shard and the terrain, in lab metres.\n'+table('contacts',contacts)
  writeFileSync(file,source.slice(0,start)+output+source.slice(end))
  console.log(output)
}else{
  const baked=await import('../../studies/ashfall/spall.js')
  assert.deepEqual(contacts,baked.contacts)
  assert.deepEqual(seats,sample)
  console.log('Verified',sample.length,'shard contacts with five frames of skid each')
}
