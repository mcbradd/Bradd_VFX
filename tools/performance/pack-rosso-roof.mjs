// Re-derive all ray winners from the exhaustive path, including misses and
// rejected hits. Run from a staged Pages checkout after a mesh or recipe edit.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

const sourceRoot=resolve(process.argv.find(x=>x.startsWith('--root='))?.slice(7)??fileURLToPath(new URL('../../',import.meta.url)))
const source=resolve(process.argv.find(x=>x.startsWith('--loader='))?.slice(9)??resolve(sourceRoot,'studies/redline-car.js'))
const mesh=readFileSync(resolve(sourceRoot,'studies/rosso.mesh'))
const sha=value=>createHash('sha256').update(value).digest('hex')
const original=readFileSync(source,'utf8')
const text=original.replaceAll('\r\n','\n')
const digest=text.match(/const meshDigest='([a-f0-9]{64})'/)?.[1]
assert.equal(sha(mesh),digest)
const start=text.indexOf('function writeVertex(')
const end=text.indexOf('import {redlineDynamics}')
const recipe=sha([digest,text.slice(text.indexOf('const {min,max'),text.indexOf('let geometry')),text.slice(start,end)].join('\n'))
const trace=text.slice(0,end)
 .replace('const hits=[]','const hits=[];const winners=[]')
 .replace('let best=-1,normal','let best=-1,normal,face=-1')
 .replace('best=y','best=y;face=k/3')
 .replace('if(best>.25','winners.push(face);if(best>.25')
 .replace('return hits','return {hits,winners}')
const run=await import('data:text/javascript;base64,'+Buffer.from(trace+'\nexport function inspect(value){geometry=value;return roofContacts(512)}').toString('base64'))
const nv=mesh.readUInt32LE(0),ni=mesh.readUInt32LE(4)
assert.equal(nv,212280)
assert.equal(ni,630204)
const data={indices:new Uint32Array(mesh.buffer,mesh.byteOffset+8,ni),packed:new Int16Array(mesh.buffer,mesh.byteOffset+8+4*ni,7*nv)}
const {hits,winners}=run.inspect(data)
assert.equal(hits.length,512)
assert.equal(winners.length,677)
assert.equal(winners.filter(v=>v===-1).length,106)
const table=Buffer.alloc(3*winners.length)
winners.forEach((face,i)=>table.writeUIntLE(face+1,i*3,3))
const fields={roofRecipe:recipe,roofDigest:sha(table),roofData:table.toString('base64')}
let updated=text
for(const [key,value] of Object.entries(fields)){
 const line=new RegExp("const "+key+"='[^']*'")
 if(line.test(updated))updated=updated.replace(line,"const "+key+"='"+value+"'")
}
if(process.argv.includes('--check')){
 assert(text.includes("const roofData='"),'Missing generated contact table')
 assert.equal(updated,text,'Stale Rosso contact recipe or table')
}else if(process.argv.includes('--write')){
 assert(text.includes("const roofData='"),'Missing generated contact table')
 writeFileSync(source,original.includes('\r\n')?updated.replaceAll('\n','\r\n'):updated)
}
if(process.argv.includes('--json'))console.log(JSON.stringify(fields))
else console.log('Verified',hits.length,'contacts',winners.length,'rays',table.length,'bytes',sha(table))
