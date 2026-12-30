import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const root=new URL('../../',import.meta.url)
const read=file=>readFileSync(new URL(file,root),'utf8')
const landing=read('index.html')
const home=read('home.js')
const gallery=read('studies/index.html')
const site=read('studies/site.js')
const stage=read('studies/stage.js')
const scene=read('studies/redline.js')
function edition(source,filename){
 const escaped=filename.replaceAll('.','[.]')
 const urls=Array.from(source.matchAll(new RegExp('(?:^|[/\x22\x27])('+escaped+'\\?v=\\d+)(?=[\x22\x27])','g')),m=>m[1])
 assert(urls.length,'Missing versioned '+filename)
 assert.equal(new Set(urls).size,1,'Mixed revisions for '+filename)
 return urls[0]
}
const stages=[home,landing,site,gallery].map(s=>edition(s,'stage.js'))
assert.equal(new Set(stages).size,1)
const entries=[stage,landing,gallery].map(s=>edition(s,'redline.js'))
assert.equal(new Set(entries).size,1)
const expected=edition(scene,'redline-car.js')
const inline=gallery.match(/const sceneModules=(\{[^\n]+\})/)
assert(inline,'Missing generated scene dependency list')
const modules=JSON.parse(inline[1]).redline
assert(modules)
assert.equal(modules[0],entries[0])
assert.deepEqual(modules.filter(x=>x.startsWith('redline-car.js?')),[expected])
const homeVersion=edition(landing,'home.js')
assert(landing.includes('rel="modulepreload" href="'+homeVersion+'"'))
assert(landing.includes('src="'+homeVersion+'"'))
assert(landing.includes('rel="modulepreload" href="studies/'+stages[0]+'"'))
assert(landing.includes('rel="modulepreload" href="studies/'+entries[0]+'"'))
console.log('Verified homepage and gallery module editions',homeVersion,stages[0],entries[0],expected)
