import lighthouse from 'lighthouse'
import {launch} from 'chrome-launcher'
import fs from 'node:fs'
import {root,routes,profiles} from './matrix.mjs'
const [dir,...filter]=process.argv.slice(2)
fs.mkdirSync(dir,{recursive:true})
const base=process.env.BASE||root
const meta=dir+'/run.txt'
const config=JSON.stringify({base,revision:process.env.REVISION||'unspecified',profiles,routes})
if(fs.existsSync(meta)?fs.readFileSync(meta,'utf8')!==config:fs.readdirSync(dir).some(p=>p.endsWith('.json')))
 throw Error('Use a fresh output directory for this configuration')
fs.writeFileSync(meta,config)
const matches=new Set()
function validate(report,url){
 if(report.runtimeError||!Number.isFinite(report.categories.performance.score)||
    report.finalDisplayedUrl!==url||report.requestedUrl!==url||
    ['first-contentful-paint','largest-contentful-paint','total-blocking-time','total-byte-weight'].some(a=>!Number.isFinite(report.audits[a]?.numericValue))){
  console.error('Incomplete Lighthouse report',url,report.runtimeError?.code)
  process.exitCode=1
 }
}
for(const [name,path] of Object.entries(routes))for(const [device,settings] of Object.entries(profiles)){
 const id=name+'-'+device, file=dir+'/'+id
 if(filter.length&&!filter.includes(id)&&!filter.includes(name)&&!filter.includes(device))continue
 for(const pick of filter)if([id,name,device].includes(pick))matches.add(pick)
 if(fs.existsSync(file+'.json')&&fs.existsSync(file+'.html')){
   validate(JSON.parse(fs.readFileSync(file+'.json','utf8')),base+path)
   continue
 }
 if(fs.existsSync(dir+'/stop'))process.exit(2)
 const c=await launch({chromeFlags:['--headless=new','--no-first-run','--mute-audio','--enable-gpu'],chromePath:process.env.CHROME_PATH})
 try{
 const {lhr:l,report}=await lighthouse(base+path,{port:c.port,output:'html',onlyCategories:['performance'],logLevel:'error'}, {extends:'lighthouse:default',settings:{...settings,throttlingMethod:'simulate'}})
 fs.writeFileSync(file+'.html',report)
 fs.writeFileSync(file+'.json',JSON.stringify(l))
 validate(l,base+path)
 console.log(new Date().toISOString(),id,l.finalDisplayedUrl,l.runtimeError?.code||'audit',l.categories.performance.score,...['first-contentful-paint','largest-contentful-paint','total-blocking-time','total-byte-weight'].map(a=>Math.round(l.audits[a]?.numericValue)))
 }catch(e){console.error(id,e);process.exitCode=1}finally{await c.kill()}
}
if(filter.some(pick=>!matches.has(pick)))throw Error('Unknown filter')
