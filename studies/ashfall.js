import {createMelt} from './ashfall/melt.js?v=64566'
import {prepareAir} from './ashfall/air.js?v=2701011417'
import {beginMeshes} from './ashfall/mesh-jobs.js?v=27010211'
import {stageSpace} from './ashfall/stage-space.js?v=27010211'
import {runtime} from './ashfall/runtime.js?v=27010161'
import {createPerformer} from './ashfall/performer.js?v=2701011417'
import {createValley} from './ashfall/valley.js?v=2701011417'
import {createHatch} from './ashfall/hatch.js?v=27010211'
import {createVent} from './ashfall/vent.js?v=27010139'
import {createMeteor} from './ashfall/meteor.js?v=27010161'

export async function createAshfall(gl,field,options){
 const api=runtime(gl,field)
 // The loader observes context loss locally. Check the field once at the join.
 const tracking=fetch(new URL('./ashfall/pose.json?v=1',import.meta.url)).then(r=>r.json())
 const meshes=beginMeshes(gl,field)
 const coarse=matchMedia('(pointer:coarse)').matches||/iPhone|iPad|iPod/.test(navigator.userAgent)||
   (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
 // Issue the longest links first so driver work can overlap the rest
 // of the shot, including decoding the meshes and volume textures.
 const [hatch,air,resolve,valley,vent,performer,meteor]=await Promise.all([
   createHatch(api,meshes),prepareAir(api,field,coarse),createResolve(api,field,coarse),
   createValley(api,field,meshes.ground),createVent(api),createPerformer(api,tracking),createMeteor(api,field,meshes.request('turbulence'))
 ]).finally(meshes.stop)
 const poses=await tracking
 if(!gl.isTexture(field))throw Error('Context changed while loading Ashfall')
 const melt=createMelt(api,field)
 // Give the opening cue the link interval only once the shot has all
 // its visual assets. Rendering never waits for the packet.
 options?.onAssetsReady?.()
 await api.finishLinks()
 return function render(t,x,y,pass,energy,controls){
   const {shot=-1,pitch=0,yaw=0,amount=.65,steering=.5,split=.5,tap}=controls
   // A free-view launch retimes the entire take. The cone can be outside
   // the opening close-up. Let the recoil and final bow finish in sync.
   const manual=shot<0&&tap&&tap.time<=t
   const tick=manual?Math.floor((t-tap.time)*24+1e-6):0
   const frame=shot>=0?Math.min(360,Math.floor(shot*24+1e-6)):
     manual?(111+tick)%361:Math.floor(t*24+1e-6)%361
   const tapAge=manual&&tick<103?tick/24:100
   const cameraFrame=controls.cameraFrame??frame
   const dolly=Math.max(0,Math.min(1,(cameraFrame-36)/86))
   const pivot=1.59+2.32*dolly*dolly*(3-2*dolly)
   const s={frame,cameraFrame,pass,energy,tapAge,flow:amount,wind:steering,split,pivot,
     yaw,pitch:Math.min(1.12,Math.max(-.86,pitch))}
   if(shot>=0&&tap?.scour){
     s.stroke=tap
     s.gustClock=tap.age
   }
   stageSpace(s,poses[frame])
   air.begin(s,performer,valley.survey)
   api.begin(s)
   valley(s)
   vent(s)
   performer(s)
   hatch(s,true,performer)
   melt(s)
   meteor(s)
   hatch.spray(s)
   air.draw(s)
   gl.bindVertexArray(null)
   gl.activeTexture(gl.TEXTURE0)
   gl.disable(gl.DEPTH_TEST)
   air.flakes(s)
   resolve(s,air)
 }
}

// Resolve subpixel highlights in the final view only. Each exposure
// reads its own colour buffer, never the preceding frame or camera.
function createResolve(api,field,coarse){
 const {gl,program,bind}=api
 const p=program(`
void main(){
 vec2 a=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
 gl_Position=vec4(a*2.-1.,0.,1.);
}`,`
uniform highp sampler2D image,mist,fines,chips;
uniform highp sampler2D depth;
// Measure hot material along the rising column in screen space. The
// depth buffer rejects the near set and lets a nearer ridge occlude
// the column. Work in reference pixels to keep its scale on phones.
float sceneDepth(vec2 uv){
 return .03/max(.0002,1.0002-texture(depth,uv).r);
}
float riverHeat(vec2 uv,vec2 scale,float surface,float sway){
 float plume=0.;
 for(int i=0;i<7;i++){
   float h=4.+float(i)*float(i)*2.3;
   vec2 source=uv+scale*vec2(sway*h*.19,-h);
   if(source.y<0.)break;
   vec3 lava=texture(image,source).rgb;
   float hot=smoothstep(.56,.88,lava.r)*smoothstep(.34,.62,lava.r-lava.b);
   if(hot<=0.)continue;
   float z=sceneDepth(source);
   float behind=smoothstep(.65,1.08,surface/z);
   float basin=smoothstep(4.4,6.5,z)*(1.-smoothstep(21.,34.,z));
   plume=max(plume,hot*behind*basin*(1.-h/125.));
 }
 return plume*smoothstep(4.5,7.1,surface);
}
vec3 veil(vec2 uv,vec3 color){
 float z=.03/max(.0002,1.0002-texelFetch(depth,ivec2(gl_FragCoord.xy),0).r);
 float guide=z/(z+4.);
 // Recover the lower-resolution line integral along the nearest
 // depth-matched ray. Preserve the dark helmet and narrow lab edges.
 vec2 dims=vec2(textureSize(mist,0));
 vec2 t=uv*dims-.5;
 vec3 total=vec3(0.);
 float weight=0.;
 // A soft 4 by 4 kernel integrates the interleaved
 // samples without history. Keep far rays off the foreground set.
 for(int i=0;i<16;i++){
   vec2 cell=floor(t)+vec2(i%4-1,i/4-1);
   ivec2 tap=ivec2(clamp(cell,vec2(0.),dims-1.));
   vec4 c=texelFetch(mist,tap,0);
   vec2 d=abs(cell-t);
   vec2 tail=2.-d;
   vec2 k=smoothstep(vec2(0.),vec2(1.94),tail)*.5;
   float gap=guide-c.b;
   float w=k.x*k.y/(1.+4096.*gap*gap);
   total+=c.rga*w;
   weight+=w;
 }
 vec3 integral=total/max(.08,weight);
 // Ash absorbs the skyline long before the local sill and gloves.
 // Emission is more penetrating than reflected light, but still fades.
 // The surface alpha carries the remaining background contribution
 // under gas and smoke. Do not bury a nearby smoke curl under the
 // entire optical depth of the sky behind it.
 float gas=1.-texelFetch(image,ivec2(gl_FragCoord.xy),0).a;
 integral*=1.-.23*gas*smoothstep(3.,13.,z);
 // Cold soot absorbs skylight on the shadow side of each billow.
 // Preserve a warmer rim wherever the ash actually intercepts the sun.
 float bank=smoothstep(6.,16.,z);
 vec3 umbra=mix(vec3(.046,.039,.037),vec3(.053,.043,.042),bank);
 vec3 scatter=umbra*integral.x+vec3(1.04,.496,.202)*integral.y;
 scatter+=vec3(.535,.716,.95)*integral.z;
 float fire=smoothstep(.64,.98,color.r)*smoothstep(.23,.53,color.g);
 float white=smoothstep(.59,.97,color.g);
 float luminous=.94*max(fire,white)*(1.-.97*smoothstep(.78,.989,integral.x));
 // Over-range red radiance survives a longer path than the
 // green and blue return from a cool surface in the same haze.
 float molten=smoothstep(.61,.97,color.r)*smoothstep(.38,.72,color.r-color.b);
 molten*=smoothstep(3.8,6.,z)*(1.-smoothstep(12.,22.,z));
 // Bright sky seen through the high plume can have the same RGB
 // as an ember. Keep that sky behind the advancing ash bank.
 luminous*=1.-.74*bank*smoothstep(.16,.43,color.g-color.b)*(1.-smoothstep(.5,.84,color.g));
 float through=1.-integral.x;
 vec3 bed=color*through+scatter;
 // Recover the over-range core of the eruption after tone mapping.
 // A blown-out ember still reads through a much longer path than
 // an iron-red glow on cooler clinker.
 float core=smoothstep(.76,.965,color.r);
 // Suppress the broad sky and retain local scattering around white
 // hot material. A long sight line through the plume stays dim.
 core*=1.-.63*smoothstep(18.,32.,z)*(1.-gas)*(1.-smoothstep(.68,.87,color.g));
 vec3 hot=color*mix(through,1.,.99*core)+scatter*(1.-core);
 bed=mix(bed,max(bed,hot),luminous);
 bed+=max(color-bed,vec3(0.))*molten*vec3(.24,.094,.025)*(1.-smoothstep(.88,1.,integral.x));
 // Keep the ridges of distant smoke in silhouette. Preserve the
 // sharp edges of luminous metal above the shoulder of the curve.
 float local=1.-smoothstep(4.,7.,z);
 bed+=vec3(.038,.113,.029)*fire*local*(1.-bed)*(.74+.32*energy);
 if(view()==0){
   // Darken the toe without clipping the cool underside of the cloud.
   float mid=dot(bed,vec3(.302,.60,.098));
   float toe=1.-smoothstep(.056,.23,mid);
   vec3 tint=mix(vec3(1.01,.98,.94),vec3(1.035,.97,.89),bank);
   vec3 deep=bed*tint*(1.-.34*toe);
   float shoulder=smoothstep(.207,.41,mid)*(1.-smoothstep(.416,.632,mid));
   deep+=vec3(.109,.054,.026)*shoulder;
   // Burnished haze picks up the glow around the river. Suppress the
   // cool skylight under strongly backlit ledges.
   float warm=smoothstep(.32,.67,bed.r)*smoothstep(.06,.27,bed.r-bed.b);
   deep+=vec3(.071,.022,.009)*warm*(1.-bank);
   bed=mix(deep,bed,max(luminous,smoothstep(.49,.83,bed.r)));
   // Separate the unlit basalt and suit from the incandescent field.
   // Preserve the toe and lift the warm shoulder without bleaching soot.
   float density=smoothstep(.018,.155,mid)*(1.-smoothstep(.22,.53,mid));
   bed*=1.-density*mix(.18,.065,bank);
   float shoulderLight=smoothstep(.54,.98,bed.r)*smoothstep(.18,.51,bed.g);
   bed+=vec3(.19,.14,.095)*shoulderLight*(1.-bed);

 }
 float lod=max(0.,log2(float(textureSize(fines,0).y)/704.)+.4);
 // Resolve the shutter along the local carrier, including reversals in
 // the lee of the suit. RG stores projected motion, BA stores light and
 // binary hits. The same shutter weights apply to every exposure.
 vec4 motion=textureLod(fines,uv,lod+2.9);
 vec2 trail=(motion.rg-.5*motion.a)/max(.028,motion.a)*vec2(25./1280.,25./704.);
 vec2 motes=vec2(0.);
 for(int i=0;i<9;i++){
   motes+=textureLod(fines,uv+trail*((float(i)-4.)/9.),lod+.94).ba/9.;
 }
 bed=bed*(1.-motes.y)+vec3(1.,.802,.68)*motes.x;
 vec2 pixelStep=1./vec2(textureSize(chips,0));
 // Resolve across the streak instead of making offset copies
 // of the grain on a small drawing buffer.
 vec4 flakes=texture(chips,uv)*.36;
 for(int i=0;i<4;i++){
   vec2 offset=(vec2(i&1,i>>1)-.5)*pixelStep*1.59;
   flakes+=texture(chips,uv+offset)*.16;
 }
 return bed*(1.-flakes.a)+flakes.rgb;
}
uniform sampler3D air;
out vec4 pixel;
float luma(vec3 c){return dot(c,vec3(.36,.54,.10));}
void main(){
 vec2 stepUV=1./resolution, uv=gl_FragCoord.xy*stepUV;
 vec3 center=texture(image,uv).rgb;
 if(pass==2){pixel=vec4(veil(uv,center),1.);return;}
 if(view()!=0 || (pass==3 && gl_FragCoord.x<split*resolution.x+2.5)){pixel=vec4(center,1.);return;}
 vec2 halfPixel=stepUV*mix(.49,.81,smoothstep(310.,704.,resolution.y));
 vec3 a=texture(image,uv-halfPixel).rgb;
 vec3 b=texture(image,uv+vec2(halfPixel.x,-halfPixel.y)).rgb;
 vec3 c=texture(image,uv+vec2(-halfPixel.x,halfPixel.y)).rgb;
 vec3 d=texture(image,uv+halfPixel).rgb;
 vec4 l=vec4(luma(a),luma(b),luma(c),luma(d));
 float mid=luma(center);
 float lo=min(mid,min(min(l.x,l.y),min(l.z,l.w)));
 float hi=max(mid,max(max(l.x,l.y),max(l.z,l.w)));
 float edge=smoothstep(.019,.132,hi-lo);
 vec3 soft=.25*(a+b+c+d);
 vec3 outColor=mix(center,soft,.092+.371*edge);
 if(edge>0.){
   vec2 axis=vec2((l.x+l.y)-(l.z+l.w),(l.y+l.w)-(l.x+l.z));
   axis*=stepUV*1.21*inversesqrt(.0004+dot(axis,axis));
   vec3 along=.5*(texture(image,uv+axis).rgb+texture(image,uv-axis).rgb);
   float keep=1.-smoothstep(.02,.1,max(lo-luma(along),luma(along)-hi));
   outColor=mix(outColor,along,.36*edge*keep);
 }
 // Scatter light locally from the brightest sources without a
 // history buffer. Keep fine engraving between the edges.
 vec2 reach=vec2(2.4,1.28)*stepUV;
 vec3 spill=.25*(texture(image,uv+reach).rgb+texture(image,uv-reach).rgb+
    texture(image,uv+vec2(1.28,-2.4)*stepUV).rgb+texture(image,uv-vec2(1.28,-2.4)*stepUV).rgb);
 float glare=smoothstep(.49,.92,spill.r)*smoothstep(.236,.54,spill.g);
 // Tight local contrast at the scale of plate detail, without
 // outlining silhouettes against the vent.
 vec3 detail=outColor-spill;
 float diffuse=1.-smoothstep(.49,.84,outColor.r);
 outColor+=mix(detail*(.029-.102*edge),clamp(detail,-.064,.064)*(.34-.24*edge),diffuse);
 outColor+=vec3(.111,.044,.012)*glare*(1.-outColor);
 // Rising air bends the image a few pixels above hot surfaces.
 // Use the current exposure to locate the heat so the effect
 // follows the channels, ejecta and reflected light during orbit.
 vec2 scale=stepUV*(resolution.y/704.);
 vec3 below=texture(image,uv-vec2(0.,9.)*scale).rgb;
 float heat=smoothstep(.16,.49,below.r-below.b)*smoothstep(.25,.65,below.r);
 float glow=smoothstep(.08,.39,spill.r-spill.b)*smoothstep(.15,.55,spill.r);
 float strength=max(heat,.72*glow)*(.56+.44*energy);
 // Two differently scaled currents deform the moving boundary.
 // All motion is sampled at the shot time, including after a seek.
 vec3 drift=vec3(uv*vec2(62.,31.),5.)+frame*vec3(.018*wind,-.14,.026);
 float curl=texture(air,drift/64.).r-.5;
 float ripple=texture(air,(drift*2.6+vec3(13.*curl,0.,8.))/64.).r-.5;
 vec2 bend=vec2(4.8*curl+2.8*ripple,2.1*ripple-1.3*curl);
 float fade=pass==3?smoothstep(2.5,6.,gl_FragCoord.x-split*resolution.x):1.;
 // Broad convection rolls carry a finer, faster ripple. The
 // tall cells rise through the view and bend the banks above them.
 vec2 target=uv+scale*bend*strength*fade;
 float plume=0.;
 float surface=sceneDepth(uv);
 if(surface>4.5){
   vec3 lift=vec3((uv-.5)/scale*vec2(.051,.028),6.)+frame*vec3(.06*wind,-.21,.044);
   float roll=texture(air,lift/64.).r-.5;
   plume=riverHeat(uv,scale,surface,roll+wind*.34);
   // The hot source is below the refracting column. Its own surface
   // gets only the short near-field ripple, not the full sky deflection.
   plume*=1.-.91*smoothstep(.31,.66,center.r-center.b);
   if(plume>0.){
     float flicker=texture(air,(lift*2.4+vec3(roll*2.,0.,6.))/64.).r-.5;
     vec2 convection=vec2(21.*roll+12.*flicker,8.*flicker-5.*roll);
     vec2 bent=target+scale*fade*plume*convection;
     if(sceneDepth(bent)>4.5 && (pass!=3 || bent.x>split+stepUV.x))target=bent;
     else plume=0.;
   }
 }
 vec3 refracted=texture(image,target).rgb;
 float hotEdge=smoothstep(.055,.39,center.r-center.b);
 float mixAir=fade*max(strength*(.33+.48*hotEdge),plume);
 outColor=mix(outColor,refracted,mixAir);
 // Light from the fountain diffuses through the surrounding ash.
 // Limit the halo to distant rays, behind the suit and the projectile.
 float erupt=step(111.,frame)*(1.-smoothstep(173.,215.,frame))+step(331.,frame);
 if(surface>48. && erupt>0.){
   vec3 scatter=vec3(0.);
   for(int i=0;i<8;i++){
     float phi=float(i)*2.4;
     vec2 radius=vec2(cos(phi),sin(phi))*sqrt(float(i)+.5)*6.;
     vec3 neighbor=texture(image,uv+scale*radius).rgb;
     scatter+=neighbor*smoothstep(.36,.78,neighbor.g)*smoothstep(.38,.73,neighbor.r-neighbor.b);
   }
   outColor+=vec3(.42,.145,.027)*scatter*.125*erupt*(1.-outColor);
 }
 // Soot passing over the hot air picks up warm light from below.
 float smoke=smoothstep(.02,.38,curl+.27*ripple);
 outColor+=vec3(.117,.055,.026)*smoke*heat*(1.-glare)*fade;
 // Expose the shaded lab side as the lens moves out of the
 // close-up. Keep the bright core and black point anchored.
 float level=luma(outColor);
 float close=1.-smoothstep(7.,100.,frame);
 float shadows=smoothstep(.01,.078,level)*(1.-smoothstep(.10,.295,level));
 float shoulder=smoothstep(.18,.43,level)*(1.-smoothstep(.45,.78,level));
 outColor+=shadows*(vec3(.013,.007,.001)+close*vec3(.015,.005,.001));
 outColor-=shoulder*vec3(.041,.025,.012);
 outColor+=vec3(.022,.01,.002)*close*smoothstep(.17,.29,level)*(1.-smoothstep(.51,.76,level));
 pixel=vec4(veil(uv,outColor),1.);
}`)
 // The atmosphere shares the scene's color and real perspective
 // depth. Reuse both attachments instead of copying the canvas.
 let noise,scatter,distance,grains,ambient
 api.afterLinks(()=>{
   noise=gl.getUniformLocation(p,'air')
   scatter=gl.getUniformLocation(p,'mist')
   ambient=gl.getUniformLocation(p,'fines')
   grains=gl.getUniformLocation(p,'chips')
   distance=gl.getUniformLocation(p,'depth')
 })
 return (s,air)=>{
   if(!s.surface)return
   bind(p,s)
   gl.activeTexture(gl.TEXTURE2)
   gl.bindTexture(gl.TEXTURE_3D,field)
   gl.uniform1i(noise,2)
   gl.activeTexture(gl.TEXTURE1)
   gl.bindTexture(gl.TEXTURE_2D,air.mist)
   gl.uniform1i(scatter,1)
   gl.activeTexture(gl.TEXTURE5)
   gl.bindTexture(gl.TEXTURE_2D,air.chips)
   gl.uniform1i(grains,5)
   gl.activeTexture(gl.TEXTURE6)
   gl.bindTexture(gl.TEXTURE_2D,air.fines)
   gl.uniform1i(ambient,6)
   gl.activeTexture(gl.TEXTURE3)
   gl.bindTexture(gl.TEXTURE_2D,air.depth)
   gl.uniform1i(distance,3)
   gl.activeTexture(gl.TEXTURE0)
   gl.bindTexture(gl.TEXTURE_2D,air.color)
   gl.drawArrays(gl.TRIANGLES,0,3)
   for(const unit of [gl.TEXTURE6,gl.TEXTURE5,gl.TEXTURE3,gl.TEXTURE1,gl.TEXTURE0]){
     gl.activeTexture(unit)
     gl.bindTexture(gl.TEXTURE_2D,null)
   }
 }
}
