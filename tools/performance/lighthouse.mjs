import lighthouse from 'lighthouse'
import {launch} from 'chrome-launcher'
import fs from 'node:fs'
import {root,routes,profiles} from './matrix.mjs'
const [dir,...filter]=process.argv.slice(2)
fs.mkdirSync(dir,{recursive:true})
for(const [name,path] of Object.entries(routes))for(const [device,settings] of Object.entries(profiles)){
 const id=name+'-'+device, file=dir+'/'+id
 if(filter.length&&!filter.includes(id)&&!filter.includes(name)&&!filter.includes(device))continue
 if(fs.existsSync(file+'.json'))continue
 if(fs.existsSync(dir+'/stop'))break
 const c=await launch({chromeFlags:['--headless=new','--no-first-run','--mute-audio','--enable-gpu'],chromePath:process.env.CHROME_PATH})
 try{
 const {lhr:l,report}=await lighthouse(root+path,{port:c.port,output:'html',onlyCategories:['performance'],logLevel:'error'}, {extends:'lighthouse:default',settings:{...settings,throttlingMethod:'simulate'}})
 fs.writeFileSync(file+'.html',report)
 fs.writeFileSync(file+'.json',JSON.stringify(l))
 console.log(new Date().toISOString(),id,l.finalDisplayedUrl,l.runtimeError?.code||'audit',l.categories.performance.score,...['first-contentful-paint','largest-contentful-paint','total-blocking-time','total-byte-weight'].map(a=>Math.round(l.audits[a]?.numericValue)))
 }catch(e){console.error(id,e)}finally{await c.kill()}
}
