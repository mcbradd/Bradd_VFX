import {orreryState,orbit,dialWear} from './principles/orrery.mjs?v=237378971950110'
import {createSpace,createProgramBatch} from './space.js?v=12'
import {makeGlass} from './orrery-glass.js?v=176414137911705'
import {instrument,shadow,prepare} from './orrery-instrument.js?v=60499897532223'
import {room,corona} from './orrery-observatory.js?v=46459346247372'

const vertex = `#version 300 es
out vec2 uv;
void main(){
  uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(uv*2.-1.,0.,1.);
}`
const header = `#version 300 es
precision highp float;
uniform sampler2D image,nearGlow,farGlow,background;
uniform vec2 aperture;
uniform float weight,frame;
in vec2 uv;
out vec4 color;
`

// The float path carries scene radiance all the way through lens diffusion.
// Keep the shared gallery film curve only for normalized eight-bit targets.
const accumulate = `
void main(){
  // The entire free camera volume is inside the hall. Everything in the
  // foreground layer is in front of it. Coverage goes in alpha. Additive
  // sparks and light use zero alpha so the room still shows through them.
  vec4 fg=texture(image,uv);
  vec3 sampleColor=fg.rgb;
  if(fg.a<.5){
    float blur=textureLod(background,uv,0.).a*16.;
    vec2 off=aperture*blur/vec2(textureSize(background,0));
    sampleColor+=textureLod(background,uv+off,log2(max(1.,blur))).rgb;
  }
  color=vec4(encode(incident(sampleColor))*weight,1.);
}`
const bloom = `
void main(){
  // Keep the diffusion radius in proportion to the frame at lower resolutions.
  vec2 stepUV=clamp(frame/1080.,.46,1.35)/vec2(textureSize(image,0));
  vec3 sum=vec3(0.);
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    vec3 s=decode(texture(image,uv+stepUV*vec2(x,y)).rgb);
    // A single soft knee retains the hue of a coloured emitter.
    float peak=max(max(s.r,s.g),s.b);
    sum+=s*smoothstep(weight*.45,weight*1.8+.0001,peak);
  }
  color=vec4(encode(sum/9.),1.);
}`
const finish = `
float density(vec3 c){
  float y=dot(c,vec3(.2126,.7152,.0722));
  return y/(.18+y);
}
// A final short reconstruction along high-contrast edges. Estimate orientation
// in compressed luma so a hot glint cannot drag colour across a silhouette.
vec3 reconstruct(){
  vec2 px=1./vec2(textureSize(image,0));
  vec3 c=decode(texture(image,uv).rgb);
  vec3 tl=decode(texture(image,uv+px*vec2(-.5,-.5)).rgb);
  vec3 tr=decode(texture(image,uv+px*vec2( .5,-.5)).rgb);
  vec3 bl=decode(texture(image,uv+px*vec2(-.5, .5)).rgb);
  vec3 br=decode(texture(image,uv+px*vec2( .5, .5)).rgb);
  float a=density(tl),b=density(tr),d=density(bl),e=density(br);
  // A small tent footprint also catches isolated subpixel reflections
  // that have no dominant direction and would otherwise sparkle.
  c=mix(c,.25*(tl+tr+bl+br),.38);
  vec2 tangent=vec2(a+b-d-e,b+e-a-d);
  float strength=length(tangent);
  if(strength<.12)return c;
  vec2 v=px*tangent*(.65/strength);
  vec3 along=.5*(decode(texture(image,uv-v).rgb)+decode(texture(image,uv+v).rgb));
  float preserve=1.-smoothstep(.22,.55,abs(density(along)-density(c)));
  return mix(c,along,.55*preserve*smoothstep(.12,.58,strength));
}
void main(){
  vec3 base=reconstruct();
  vec3 tight=decode(texture(nearGlow,uv).rgb);
  vec3 wide=decode(texture(farGlow,uv).rgb);
#ifdef RADIANCE
  vec3 scatter=.045*tight+.055*wide*vec3(1.,.81,.63);
  vec3 light=.95*base+scatter;
  // Slight cyan skylight in the toe, neutral specular whites. Compress
  // chroma as the negative approaches saturation rather than clipping red.
  float y=dot(light,vec3(.2126,.7152,.0722));
  light*=mix(vec3(.94,1.015,1.09),vec3(1.04,.995,.956),smoothstep(.01,.32,y));
  light=mix(light,vec3(y),.055+.085*smoothstep(.5,3.,y));
  vec3 mapped=(light*(2.51*light+.03))/(light*(2.43*light+.59)+.14);
  vec3 value=pow(min(mapped,vec3(1.)),vec3(.476));
  value=max(vec3(0.),value*1.02-vec3(.021,.018,.012));
#else
  vec3 haze=.105*tight+.19*wide;
  vec3 value=sqrt(base+haze*vec3(1.,.86,.73)*(1.-base));
  // A cool toe against a honey-coloured shoulder.
  value=max(vec3(0.),value*vec3(1.055,1.038,1.025)-vec3(.032,.022,.012));
#endif
  vec2 point=uv-.5;
  value*=1.-.54*dot(point,point);
  vec2 seed=gl_FragCoord.xy+frame*vec2(2.,7.);
  float grain=fract(52.982*fract(dot(seed,vec2(.06711056,.00583715))))-.5;
  color=vec4(value+grain*.007,1.);
}`

const grid=[[-.375,-.125],[.125,-.375],[-.125,.375],[.375,.125]]
const pair=[[-.25,-.25],[.25,.25]]
// Stratified subpixel positions for the film. Shuffle aperture and shutter
// independently of pixel position so a moving edge cannot follow the grid.
const master=Array.from({length:16},(_,i)=>[((i*5)%16+.5)/16-.5,((i*3)%16+.5)/16-.5])
const pupil=Array.from({length:16},(_,i)=>{
  const a=i*2.39996323,r=Math.sqrt(((i*7)%16+.5)/16)
  return [r*Math.cos(a),r*Math.sin(a)]
})
const wrap=t=>((t%15)+15)%15

function camera(t,aspect,directed,yaw,pitch,compact,inspect){
  const phase=t*Math.PI*2/15
  const push=Math.sin(phase/2)**2
  const distance=4.5-2.95*push
  const radius=directed?distance:4.6-.55*push
  // Match the elevation of the line of transit in the shared optics.
  const elevation=.026487*push+.23*Math.sin(phase)
  const lower=Math.asin(-1.25/radius)
  const tilt=Math.max(lower,Math.min(1.18,elevation+pitch))-elevation
  if(directed){
    const approach=push*push
    const lens=.75-.37*push+.675*approach
    const returnArc=Math.max(0,-Math.sin(phase))**2
    return {yaw:yaw+.096*(1-push)+.23*returnArc,pitch:tilt,framing:[0,(-.019+.017*returnArc)*(1-push),lens,1]}
  }
  const portrait=Math.max(0,Math.min(1,(1.44-aspect)/.58))
  // Reserve room for the header and controls on short, embedded canvases.
  const x=(inspect?0:.14)*(1-portrait)
  const y=.029+compact*.005+portrait*(.178-.046*compact)
  const fit=Math.min(1,aspect*1.12)
  const vertical=.713-.14*compact
  const span=Math.min(vertical+portrait*((inspect?.421:.38)-vertical),aspect*.908)
  const scale=span*radius/(2.81*(1386/768)*fit*(1+.09*push*push))
  return {yaw,pitch:tilt,framing:[x,y-38/768*(1-push),scale,radius/distance]}
}

export async function createOrrery(gl,field){
  const batch=createProgramBatch(gl)
  const float=gl.getExtension('EXT_color_buffer_float')
  const depth=gl.createRenderbuffer()
  function target(divisor,format){
    return {divisor,format,texture:gl.createTexture(),fbo:gl.createFramebuffer()}
  }
  const format=float?gl.RGBA16F:gl.RGBA8
  const sample=target(1,format)
  const exposure=target(1,format)
  const near=target(2,format),middle=target(4,format),far=target(8,format)
  // Cache the static room and light-space visibility at shutter open.
  // Only the mechanism, plasma and airborne particles need subframes.
  const hall=target(1,format)

  const map=target(1,gl.DEPTH_COMPONENT24)
  const mobile=/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)
  const side=mobile?768:1536
  const clear=new Float32Array(4)
  let jitter,lens,first,glass,oversample
  let state
  function lights(u){
    if(u.satelliteCenter)gl.uniform3fv(u.satelliteCenter,state.center)
    if(u.orbitStart)gl.uniform3fv(u.orbitStart,orbit.start)
    if(u.orbitTangent)gl.uniform3fv(u.orbitTangent,orbit.tangent)
    if(u.windowSlope)gl.uniform2fv(u.windowSlope,state.slope)
    if(u.solarPulse)gl.uniform1f(u.solarPulse,state.flare)
    if(u.sparkPulse)gl.uniform1f(u.sparkPulse,state.sparks)
    if(u.pressureWave)gl.uniform2fv(u.pressureWave,state.wave)
    if(u['wearProfile[0]'])gl.uniform1fv(u['wearProfile[0]'],dialWear)
    if(u.glass){
      gl.activeTexture(gl.TEXTURE4)
      gl.bindTexture(gl.TEXTURE_2D,glass)
      gl.uniform1i(u.glass,4)
    }
    if(u.eclipseMap){
      gl.activeTexture(gl.TEXTURE5)
      gl.bindTexture(gl.TEXTURE_2D,map.texture)
      gl.uniform1i(u.eclipseMap,5)
    }
  }
  const layers=[{
    ...shadow,
    draw(gl,small,pass,u){
      if(!first||pass===1||pass===4)return
      gl.bindFramebuffer(gl.FRAMEBUFFER,map.fbo)
      gl.viewport(0,0,side,side)
      gl.clear(gl.DEPTH_BUFFER_BIT)
      gl.enable(gl.POLYGON_OFFSET_FILL)
      gl.polygonOffset(2,3)
      lights(u)
      shadow.draw(gl,small,pass,u)
      gl.disable(gl.POLYGON_OFFSET_FILL)
    }
  },{
    ...room[0],
    draw(gl,small,pass,u){
      const {w,h}=hall
      if(oversample)gl.uniform2f(u.resolution,w,h)
      if(first){
        gl.bindFramebuffer(gl.FRAMEBUFFER,hall.fbo)
        gl.viewport(0,0,w,h)
        lights(u)
        room[0].draw(gl,small,pass,u)
        gl.activeTexture(gl.TEXTURE6)
        gl.bindTexture(gl.TEXTURE_2D,hall.texture)
        gl.generateMipmap(gl.TEXTURE_2D)
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER,sample.fbo)
      if(oversample)gl.viewport(0,0,w,h)
      gl.clearBufferfv(gl.COLOR,0,clear)
      gl.clear(gl.DEPTH_BUFFER_BIT)
    }
  },...[...instrument,...corona].map(layer=>({
    ...layer,
    draw(gl,small,pass,u){
      if(oversample&&u.resolution)gl.uniform2f(u.resolution,sample.w,sample.h)
      if(u.lensSample)gl.uniform2fv(u.lensSample,lens)
      if(u.filmOffset)gl.uniform2fv(u.filmOffset,jitter)
      lights(u)
      layer.draw(gl,small,pass,u)
    }
  }))]
  if(float){
    // Override the common display transform inside this scene only.
    for(const layer of layers)layer.fragment=`
      vec3 radiance(vec3 c){return max(c,vec3(0.));}
      #define film radiance
    `+layer.fragment
  }
  const render=createSpace(gl,field,layers,batch)
  // Eight-bit targets need display-space storage to preserve dark tones.
  const storage=float?`
    #define RADIANCE
    vec3 incident(vec3 c){return min(c,vec3(16.));}
    vec3 encode(vec3 linear){return linear;}
    vec3 decode(vec3 linear){return linear;}
  `:`
    vec3 incident(vec3 c){return c*c;}
    vec3 encode(vec3 linear){return sqrt(linear);}
    vec3 decode(vec3 display){return display*display;}
  `
  const resolve=batch.add(vertex,header+storage+accumulate)
  const blur=batch.add(vertex,header+storage+bloom)
  const present=batch.add(vertex,header+storage+finish)
  const linked=batch.finish()
  // Overlap the one-time lathe and glazing work with shader linking.
  prepare(gl)
  glass=makeGlass(gl)
  gl.bindTexture(gl.TEXTURE_2D,map.texture)
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,side,side)
  for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL)
  gl.bindFramebuffer(gl.FRAMEBUFFER,map.fbo)
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,map.texture,0)
  gl.drawBuffers([gl.NONE])
  gl.readBuffer(gl.NONE)
  gl.bindFramebuffer(gl.FRAMEBUFFER,null)
  await linked

  function resize(w,h){
    gl.activeTexture(gl.TEXTURE0)
    for(const output of [hall,sample,exposure,near,middle,far]){
      const {divisor,texture,fbo}=output
      output.w=Math.ceil(w/divisor)
      output.h=Math.ceil(h/divisor)
      gl.bindTexture(gl.TEXTURE_2D,texture)
      gl.texImage2D(gl.TEXTURE_2D,0,output.format,output.w,output.h,0,gl.RGBA,
        output.format===gl.RGBA8?gl.UNSIGNED_BYTE:gl.HALF_FLOAT,null)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,output===hall?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
      gl.bindFramebuffer(gl.FRAMEBUFFER,fbo)
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0)
    }
    gl.bindRenderbuffer(gl.RENDERBUFFER,depth)
    gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h)
    gl.bindFramebuffer(gl.FRAMEBUFFER,sample.fbo)
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth)
    gl.bindRenderbuffer(gl.RENDERBUFFER,null)
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
  }

  function post({p,u},dest,source,weight=0){
    gl.bindFramebuffer(gl.FRAMEBUFFER,dest?.fbo??null)
    gl.viewport(0,0,dest?.w??gl.drawingBufferWidth,dest?.h??gl.drawingBufferHeight)
    gl.useProgram(p)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D,source.texture)
    gl.uniform1i(u.image,0)
    if(u.frame&&dest)gl.uniform1f(u.frame,sample.h)
    if(u.background){
      gl.uniform1i(u.background,6)
      gl.uniform2fv(u.aperture,jitter)
    }
    if(u.weight)gl.uniform1f(u.weight,weight)
    gl.drawArrays(gl.TRIANGLES,0,3)
  }

  return (time,x,y,pass,energy,controls)=>{
    const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight
    const {shot=-1,yaw=0,pitch=0,split=.5,tap}=controls
    const directed=shot>=0
    const height=gl.canvas.clientHeight
    const compact=height?Math.max(0,Math.min(1,(760-height)/190)):0
    const t=wrap(directed?shot:time)
    const {width=w,height:fullHeight=h}=controls.quality??{}
    // On small desktop views the thin inlay can vanish between pixel centres.
    // Trade two geometry submissions for a 2x2 spatial resolve. Never enlarge
    // an adaptively reduced drawing buffer, a phone or a large viewport.
    oversample=!mobile&&width===w&&fullHeight===h&&w*h<=590000&&Math.max(w,h)<=2048
    const factor=oversample?2:1
    if(sample.w!==w*factor||sample.h!==h*factor)resize(w*factor,h*factor)
    const offsets=controls.master&&float?master:oversample||mobile||width*fullHeight>2500000?pair:grid
    const count=offsets.length
    const edge=Math.max(0,Math.min(w,Math.ceil(split*w-.5)))

    function expose(mode,start,end){
      if(start===end)return
      for(let i=0;i<count;i++){
        first=i===0
        const delta=((i+.5)/count-.5)*.42/24
        const seconds=wrap(t+delta)
        const age=tap?time-tap.time+delta:10
        state=orreryState(seconds,controls.steering??.5,age)
        const view=camera(seconds,w/h,directed,yaw,pitch,compact,controls.inspect)
        jitter=offsets[i]
        // Bound defocus at interactive sample counts. Two taps cannot
        // resolve a broad circle of confusion without a doubled edge.
        lens=count===16?pupil[i]:count===4?grid[(i+1)%4]:[0,0]
        render(seconds,x,y,mode,energy,{
          ...controls,...view,tap:tap&&{...tap,time:seconds-age}
        })
        if(i){
          gl.enable(gl.BLEND)
          gl.blendFunc(gl.ONE,gl.ONE)
        }
        post(resolve,exposure,sample,1/count)
      }
      gl.disable(gl.BLEND)
      post(blur,near,exposure,.49)
      post(blur,middle,near)
      post(blur,far,middle)
      gl.useProgram(present.p)
      const {u}=present
      gl.uniform1f(u.frame,t*24)
      gl.activeTexture(gl.TEXTURE1)
      gl.bindTexture(gl.TEXTURE_2D,middle.texture)
      gl.uniform1i(u.nearGlow,1)
      gl.activeTexture(gl.TEXTURE2)
      gl.bindTexture(gl.TEXTURE_2D,far.texture)
      gl.uniform1i(u.farGlow,2)
      // Filter each complete image before clipping the comparison at the divider.
      if(pass===3){
        gl.enable(gl.SCISSOR_TEST)
        gl.scissor(start,0,end-start,h)
      }
      post(present,null,exposure)
      gl.disable(gl.SCISSOR_TEST)
    }
    if(pass===3){
      expose(1,0,edge)
      expose(0,edge,w)
    }else expose(pass,0,w)
  }
}
