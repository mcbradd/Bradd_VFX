// One process per shot isolates test doubles, loader caches and random seeds.
import {pathToFileURL} from 'node:url'
import {writeFileSync} from 'node:fs'
const [source,output] = process.argv.slice(2)
const {measure}=await import(pathToFileURL(source))
const values=await measure()
writeFileSync(output,JSON.stringify(values, (key,value)=>{
  if (typeof value!=='object' && !Number.isFinite(value)) throw Error('Non-finite measurement: '+key)
  return value
}))
