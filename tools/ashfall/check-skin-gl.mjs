import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
const mapping={}
for(const file of ['suit.html','operator-buffer.js','performer.js','runtime.js']){
 const key='studies/ashfall/'+file
 mapping[key]=createHash('sha256').update(fs.readFileSync(new URL('../../'+key,import.meta.url))).digest('hex')
}


const root=new URL(process.argv[2])
assert.equal(root.hostname,'127.0.0.1')
assert.ok(root.pathname.endsWith('/'))
const check=async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']})
 try{
   const page=await browser.newPage({viewport:{width:1920,height:1080}})
   const folder=new URL('studies/ashfall/',root)
   const errors=[],responses=new Map()
   page.on('response',r=>{
     const url=new URL(r.url())
     const key=url.pathname.slice(root.pathname.length)
     if(mapping[key])responses.set(key,r)
   })
   page.on('pageerror',error=>errors.push(error.message))
   await page.goto(new URL('suit.html',folder).href)
   const result=await page.evaluate(async url=>{
     const check=(ok,message)=>{if(!ok)throw Error(message)}
     const get=name=>fetch(new URL(name,url)).then(r=>{check(r.ok,name);return r.arrayBuffer()})
     const [source,pose,raw]=await Promise.all([get('astronaut.glb?v=64501'),get('pose.json?v=1'),get('take.bin')])
     const docSize=new DataView(source).getUint32(12,true)
     const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(source,20,docSize)))
     const prim=doc.meshes[0].primitives[0]
     const poseBytes=doc.skins[0].joints.length*64
     function accessor(index){
       const view=doc.bufferViews[doc.accessors[index].bufferView]
       return new Uint8Array(source,28+docSize+(view.byteOffset||0),view.byteLength)
     }
     const bones=accessor(prim.attributes.JOINTS_0)
     const weights=accessor(prim.attributes.WEIGHTS_0)
     const corners=accessor(prim.indices)
     const indices=new Uint32Array(corners.buffer,corners.byteOffset,corners.length/4)
     const poses=JSON.parse(new TextDecoder().decode(pose))
     const {runtime}=await import(new URL('runtime.js?v=64503',url))
     const {tableBytes}=await import(new URL('operator-buffer.js?v=64501',url))
     const {createPerformer}=await import(new URL('performer.js?v=64503',url))
     const canvas=document.createElement('canvas')
     canvas.width=1920;canvas.height=1080
     const gl=canvas.getContext('webgl2',{antialias:true,alpha:true})
     check(gl,'WebGL2 unavailable')
     const compact=gl.getParameter(gl.MAX_UNIFORM_BLOCK_SIZE)>=tableBytes
     const api=runtime(gl,null,true)
     const sources=new Map()
     const program=api.program
     api.program=(vs,fs)=>{const p=program(vs,fs);sources.set(p,vs);return p}
     const original=gl.drawElements.bind(gl)
     const draws=[]
     gl.drawElements=(...args)=>{
       const program=gl.getParameter(gl.CURRENT_PROGRAM)
       const vao=gl.getParameter(gl.VERTEX_ARRAY_BINDING)
       const table=gl.getIndexedParameter(gl.UNIFORM_BUFFER_BINDING,1)
       const take=gl.getIndexedParameter(gl.UNIFORM_BUFFER_BINDING,0)
       check(!!table===compact&&take,'Missing or unexpected UBO')
       draws.push({program,vao,table,take,args})
       original(...args)
     }
     const draw=await createPerformer(api,poses,true)
     const s={frame:360,pass:0,energy:.65,split:.5,anchor:[0,0,0],boots:[0,0,0,0],inspect:1,
       yaw:0,pitch:0,pivot:0,wind:.5,flow:.65,tapAge:100,orbitBasis:[1,0,0,0,1,0,0,0,1],
       magnification:1,focus:draw.point(360,'hips',0,-.996,0),distance:2.4,lightAngle:0,helmetOnly:false}
     api.begin(s)
     draw(s)
     s.pass=4;draw(s)
     check(draws.length===3,'Unexpected draw schedule')
     check(draws[0].vao===draws[1].vao&&draws[2].vao!==draws[1].vao,'VAO mismatch')
     check(draws.every(d=>d.table===draws[0].table),'Table duplication')
     check(gl.getError()===gl.NO_ERROR,'Renderer GL error')
     function block(p,name,size,slot){
       const index=gl.getUniformBlockIndex(p,name)
       check(index!==gl.INVALID_INDEX,'Missing '+name)
       check(gl.getActiveUniformBlockParameter(p,index,gl.UNIFORM_BLOCK_DATA_SIZE)===size,'Wrong '+name+' size')
       gl.uniformBlockBinding(p,index,slot)
     }
     function compile(stage,source){
       const shader=gl.createShader(stage)
       gl.shaderSource(shader,source)
       gl.compileShader(shader)
       check(gl.getShaderParameter(shader,gl.COMPILE_STATUS),gl.getShaderInfoLog(shader))
       return shader
     }
     const reports=[]
     for(const [i,d] of draws.entries()){

       const src=sources.get(d.program)
       const begin=src.indexOf('layout(location=0) in vec3 position;')
       const end=src.indexOf('\n}',src.indexOf('mat4 boneMatrix(){',begin))+2
       check(begin>=0&&end>begin&&src.includes('SkinTables')===compact,'Wrong skin shader')
       const vs=compile(gl.VERTEX_SHADER,'#version 300 es\nprecision highp float;precision highp int;\n'+src.slice(begin,end)+
         '\nout vec4 probeBones;flat out uvec4 probeWeights;out vec4 probePose;\nvoid main(){mat4 skin=boneMatrix();probeBones=bones;probeWeights=floatBitsToUint(weight);probePose=skin*vec4(position,1.);gl_Position=vec4(0.);}')
       const fs=compile(gl.FRAGMENT_SHADER,'#version 300 es\nprecision highp float;out vec4 pixel;void main(){pixel=vec4(0.);}')
       const program=gl.createProgram()
       gl.attachShader(program,vs);gl.attachShader(program,fs)
       gl.transformFeedbackVaryings(program,['probeBones','probeWeights','probePose'],gl.INTERLEAVED_ATTRIBS)
       gl.linkProgram(program)
       check(gl.getProgramParameter(program,gl.LINK_STATUS),gl.getProgramInfoLog(program))
       block(program,'Take',poseBytes,0);if(compact)block(program,'SkinTables',tableBytes,1)
       gl.useProgram(program)
       gl.bindBufferBase(gl.UNIFORM_BUFFER,0,d.take)
       gl.bindBufferBase(gl.UNIFORM_BUFFER,1,d.table)
       gl.bindVertexArray(d.vao)
       check(gl.getVertexAttrib(4,gl.VERTEX_ATTRIB_ARRAY_INTEGER)===compact&&gl.getVertexAttrib(4,gl.VERTEX_ATTRIB_ARRAY_TYPE)===(compact?gl.UNSIGNED_SHORT:gl.UNSIGNED_BYTE),'Wrong joint attribute')
       const vbo=gl.getVertexAttrib(4,gl.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING)
       gl.bindBuffer(gl.ARRAY_BUFFER,vbo)
       const span=gl.getBufferParameter(gl.ARRAY_BUFFER,gl.BUFFER_SIZE)/4
       const map=new Uint32Array(indices.length)
       gl.getBufferSubData(gl.ELEMENT_ARRAY_BUFFER,0,map)
       const output=new Uint32Array(span*12)
       const feedback=gl.createTransformFeedback(),buffer=gl.createBuffer()
       gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,feedback)
       gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,buffer)
       gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER,output.byteLength,gl.STREAM_READ)
       gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,buffer)
       gl.enable(gl.RASTERIZER_DISCARD)
       gl.beginTransformFeedback(gl.POINTS)
       gl.drawArrays(gl.POINTS,0,span)
       gl.endTransformFeedback()
       gl.disable(gl.RASTERIZER_DISCARD)
       gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER,0,output)
       check(gl.getError()===gl.NO_ERROR,'Feedback GL error')
       const f=new Float32Array(output.buffer)
       const expectedWeights=new Uint32Array(weights.buffer,weights.byteOffset,weights.length/4)
       for(let corner=0;corner<indices.length;corner++){
         const point=indices[corner],slot=map[corner]
         if(i===2)check(slot%3===corner%3,'Wire corner')
         else check(slot===point,'Solid corner')
         for(let k=0;k<4;k++){
           if(f[slot*12+k]!==bones[point*4+k])throw Error('Bone mismatch '+corner)
           if(output[slot*12+4+k]!==expectedWeights[point*4+k])throw Error('Weight mismatch '+corner)
         }
       }
       const takeData=new Uint8Array(poseBytes)
       gl.bindBuffer(gl.UNIFORM_BUFFER,d.take)
       gl.getBufferSubData(gl.UNIFORM_BUFFER,0,takeData)
       const expectedTake=new Uint8Array(raw,360*poseBytes,poseBytes)
       check(takeData.every((v,j)=>v===expectedTake[j]),'Frame mismatch')
       reports.push({span,corners:indices.length,stage:i===0?'caster':i===1?'solid':'wire'})
       gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,null)
       gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK,null)
       gl.deleteTransformFeedback(feedback);gl.deleteBuffer(buffer)
       gl.deleteProgram(program);gl.deleteShader(vs);gl.deleteShader(fs)
     }
     return reports
   },folder.href)
   for(const key of ['studies/ashfall/suit.html','studies/ashfall/operator-buffer.js','studies/ashfall/performer.js','studies/ashfall/runtime.js']){
     const response=responses.get(key)
     assert.ok(response?.ok(),key)
     assert.equal(createHash('sha256').update(await response.body()).digest('hex'),mapping[key],key)
   }
   assert.deepEqual(errors,[])
   console.log(JSON.stringify(result))
 }finally{await browser.close()}
}
await check()
