// Export the rig and authoring mesh once, outside the frame loop.
import {writeFileSync,readFileSync} from 'node:fs'
import {makeSuit,swatches} from '../../studies/ashfall/suit-mesh.js'
import {pose,names,rest} from '../../studies/ashfall/rig.js'
import {stageSpace} from '../../studies/ashfall/stage-space.js'
const path=process.argv[2]
if(!path)throw Error('Supply a temporary file prefix')
const tracks=JSON.parse(readFileSync(new URL('../../studies/ashfall/pose.json',import.meta.url)))
const frames=tracks.map((p,frame)=>{
  const s=stageSpace({frame,yaw:0,pitch:0,pivot:1.59},p)
  const {joints}=pose(s,p)
  return names.map(k=>[...joints[k].origin,...joints[k].axes.flat()])
})

writeFileSync(path+'.json',JSON.stringify({swatches,frames,rest,names}))
if(!process.argv.includes('--motion-only'))writeFileSync(path+'.raw',new Uint8Array(makeSuit().buffer))
