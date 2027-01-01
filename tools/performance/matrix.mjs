import {userAgents} from 'lighthouse/core/config/constants.js'
export const root='https://mcbradd.github.io/Bradd_VFX/'
export const routes={
 orreryFilm:'studies/?shot=orrery',redline:'studies/?shot=redline',water:'studies/lab/?study=water',smoke:'studies/lab/?study=smoke',ashfall:'studies/?shot=ashfall',walker:'studies/lab/?study=walker',undertow:'studies/?shot=undertow',
 ...Object.fromEntries(['flux','monolith','eclipse','bloom','orrery'].map(k=>[k,'studies/#'+k])),pilot:'studies/field/',
 ...Object.fromEntries(['fire','engine','silk','meadow','clock','arc'].map(k=>[k,'studies/lab/?study='+k])),
 ...Object.fromEntries(['still-water','last-orders','contour','forest-delivery','salt-circuit'].map(k=>[k,'studies/'+k+'/'])),
 ...Object.fromEntries(['redline','ashfall','undertow'].map(k=>[k+'Free','studies/#'+k]))
}
export const profiles=Object.fromEntries([
 ['mobile',390,844,3,4,150,1638.4,true],
 ['tablet',820,1180,2,3,80,5120,true],
 ['laptop',1366,768,1,2,40,10240,false],
 ['desktop',1920,1080,1,1,25,25600,false],
 ['workstation',3840,2160,1,1,10,102400,false]
].map(([name,width,height,deviceScaleFactor,cpuSlowdownMultiplier,rttMs,throughputKbps,mobile])=>[name,{
 formFactor:mobile?'mobile':'desktop',screenEmulation:{mobile,width,height,deviceScaleFactor,disabled:false},
 emulatedUserAgent:name==='tablet'?userAgents.mobile.replace('moto g power (2022)','Pixel Tablet').replace(' Mobile',''):userAgents[mobile?'mobile':'desktop'],
 throttling:{cpuSlowdownMultiplier,rttMs,throughputKbps,requestLatencyMs:rttMs*3.75,downloadThroughputKbps:throughputKbps*.9,uploadThroughputKbps:throughputKbps*.45}
}]))
