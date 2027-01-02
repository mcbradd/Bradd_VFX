import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'

const scene = name => readFileSync(new URL('../../studies/'+name+'.js',import.meta.url),'utf8')

test('Flux skips shadows only where the diagonal contact multiplier is zero',()=>{
    const source=scene('flux')
    assert.match(source,/float contact = smoothstep\(\.57,\.95,coverage\*\.25\);\s*if\(contact>0\.\)/)
    assert.match(source,/shadow \*= contact;/)
    for(let i=0;i<=4000;i++){
        const t=Math.max(0,Math.min(1,(i/4000-.57)/.38))
        const contact=t*t*(3-2*t)
        for(const radial of [0,.13,.92,1]){
            assert.equal(contact>0?radial*contact:0,radial*contact)
        }
    }
})

test('Flux allocates glow levels only when needed and resizes on return',async()=>{
    const source=scene('flux').replace(/^import .+$/m,`
        const createProgramBatch=gl=>({add:()=>({p:{},u:{}}),finish:async()=>{gl.linked=true}})
    `).replace(/from '(.\/principles\/flux\.mjs[^']*)'/,(_,path)=>
        "from '"+new URL('../../studies/'+path,import.meta.url).href+"'")
    const {createFlux}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'))
    for(const hdr of [false,true]){
        const sizes=[]
        const gl=new Proxy({
            drawingBufferWidth:801,drawingBufferHeight:451,
            linked:false,
            getExtension(name){
                assert.equal(name,'EXT_color_buffer_float')
                assert.equal(this.linked,true)
                return hdr
            },
            texImage2D(target,level,format,width,height){
                assert.equal(format,hdr?'RGBA16F':'RGBA8')
                sizes.push([width,height])
            }
        },{get:(obj,key)=>obj[key]??(/^[A-Z]/.test(key)?key:()=>{})})
        const draw=await createFlux(gl)
        const render=(pass,split=.5)=>draw(0,0,0,pass,.65,0,0,.5,split)
        render(1)
        render(4)
        render(3,1)
        assert.deepEqual(sizes,[[801,451]])
        render(0)
        render(2)
        assert.deepEqual(sizes,[[801,451],[400,225],[200,112],[100,56],[50,28],[25,14]])
        gl.drawingBufferWidth=31
        gl.drawingBufferHeight=17
        render(4)
        assert.equal(sizes.length,7)
        render(3,0)
        assert.deepEqual(sizes.slice(6),[[31,17],[15,8],[7,4],[3,2],[1,1],[1,1]])
        draw.dispose()
    }
})

test('Monolith rain strips preserve the original oriented triangles and cells',()=>{
    const source=scene('monolith')
    assert.match(source,/int i=gl_InstanceID;/)
    assert.match(source,/uv=vec2\(gl_VertexID<2\?1\.:-1\.,float\(gl_VertexID%2\)\)/)
    assert.match(source,/gl.drawArraysInstanced\(gl.TRIANGLE_STRIP,0,4,41\*41\)/)
    for(let i=0;i<41*41;i++){
        const legacy=Array.from({length:6},(_,k)=>[
            Math.floor((i*6+k)/6),[1,2,4].includes(k)?1:-1,[2,4,5].includes(k)?1:0
        ])
        const strip=[0,1,2,2,1,3].map(k=>[i,k<2?1:-1,k%2])
        assert.deepEqual(strip,[legacy[1],legacy[2],legacy[0],...legacy.slice(3)])
    }
})
