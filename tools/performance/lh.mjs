import lighthouse from 'lighthouse';
import {launch} from 'chrome-launcher';
import fs from 'node:fs';
const [dir='base',root='https://mcbradd.github.io/Bradd_VFX/']=process.argv.slice(2);
fs.mkdirSync(dir,{recursive:true});
for(const [name,path] of Object.entries({home:'',redline:'studies/?shot=redline',water:'studies/lab/?study=water',smoke:'studies/lab/?study=smoke',ashfall:'studies/?shot=ashfall',ashfallFree:'studies/#ashfall',walker:'studies/lab/?study=walker'})){
if(process.argv[4]&&!process.argv.slice(4).includes(name))continue;
const c=await launch({chromeFlags:['--headless=new','--no-first-run','--mute-audio'],chromePath:process.env.CHROME_PATH});
try{
const {lhr,report}=await lighthouse(root+path,{port:c.port,output:'html',onlyCategories:['performance'],logLevel:'error',preset:'desktop'},(await import('lighthouse/core/config/desktop-config.js')).default);
fs.writeFileSync(dir+'/'+name+'.html',report);fs.writeFileSync(dir+'/'+name+'.json',JSON.stringify(lhr));
if(lhr.runtimeError)process.exitCode=1;
console.log(name,lhr.finalDisplayedUrl,lhr.runtimeError,lhr.categories.performance.score,...['largest-contentful-paint','total-blocking-time','total-byte-weight','mainthread-work-breakdown'].map(a=>Math.round(lhr.audits[a]?.numericValue)));
}catch(e){console.error(e);process.exitCode=1}finally{await c.kill()}
}
