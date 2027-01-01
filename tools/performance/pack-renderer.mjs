// Regenerate with esbuild 0.25.12 available to Node (local install or NODE_PATH).
// Keep the canonical source and license beside the browser distribution.
import {createRequire} from 'node:module'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {strict as assert} from 'node:assert'
const esbuild=createRequire(import.meta.url)('esbuild')
assert.equal(esbuild.version,'0.25.12')
const root=new URL('../../studies/realtime/vendor/',import.meta.url)
const target=new URL('compact/',root)
const write=process.argv.includes('--write')
if(write)mkdirSync(target,{recursive:true})
for(const name of ['three.core.js','three.module.js']){
  const source=readFileSync(new URL(name,root),'utf8')
  const {code}=esbuild.transformSync(source,{minifyWhitespace:true,legalComments:'inline',charset:'utf8'})
  assert(code.includes('SPDX-License-Identifier: MIT'))
  const file=new URL(name,target)
  if(write)writeFileSync(file,code)
  assert(readFileSync(file,'utf8').replaceAll('\r\n','\n')===code,'Regenerate '+name)
  const original=await import(new URL(name,root)),packed=await import(file)
  assert.deepEqual(Object.keys(original),Object.keys(packed))
  assert.equal(packed.REVISION,'188')
  for(const key of Object.keys(original)){
    const a=original[key],b=packed[key]
    assert.equal(typeof a,typeof b,key)
    if(typeof a==='function')assert.equal(a.name,b.name,key)
    if(typeof a!=='object'&&typeof a!=='function')assert.equal(a,b,key)
  }
  if(packed.ShaderChunk)assert.deepEqual(packed.ShaderChunk,original.ShaderChunk)
  assert.equal(packed.Vector3,(await import(new URL('three.core.js',target))).Vector3)
  console.log(name,Object.keys(packed).length,'exports, gzip bytes',gzipSync(source).length,'->',gzipSync(code).length)
}
