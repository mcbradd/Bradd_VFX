// One lead cartoon, used for the windows, the transmission mask and reflections.
// Coordinates in the drawing run from the pointed crown to the sill.
export function makeGlass(gl){
  const pane=document.createElement('canvas')
  pane.width=512
  pane.height=1024
  const c=pane.getContext('2d',{alpha:false})
  c.scale(2,2)
  const tau=Math.PI*2
  const lead='#020408',lapis='#143659',night='#091739',turquoise='#148eab'
  const ice='#98ebf6',amber='#ff9d34',ivory='#fff4c4',azure='#348bd3',wine='#922747'
  const wheel=[ice,azure,turquoise,lapis,ivory,amber,lapis,azure]
  function paint(fill,stroke=lead,width=2){
    if(fill){c.fillStyle=fill;c.fill()}
    c.strokeStyle=stroke
    c.lineWidth=width
    c.stroke()
  }
  function line(x,y,u,v,stroke=lead,width=2){
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);paint(null,stroke,width)
  }
  function disc(x,y,r,fill,stroke,width){
    c.beginPath();c.arc(x,y,r,0,tau);paint(fill,stroke,width)
  }
  function point(x,y,w,h,fill,stroke,width){
    c.beginPath()
    c.moveTo(x,y-h);c.lineTo(x+w,y);c.lineTo(x,y+h);c.lineTo(x-w,y);c.closePath()
    paint(fill,stroke,width)
  }
  function radial(n,fn){
    c.save()
    for(let i=0;i<n;i++){fn(i);c.rotate(tau/n)}
    c.restore()
  }
  function lancet(x,y,r,h){
    c.beginPath()
    c.moveTo(x-r,y+h)
    c.lineTo(x-r,y+1.51*r)
    c.quadraticCurveTo(x-r,y+.71*r,x,y)
    c.quadraticCurveTo(x+r,y+.71*r,x+r,y+1.51*r)
    c.lineTo(x+r,y+h)
    c.closePath()
  }
  function rose(x,y,r){
    c.save()
    c.translate(x,y)
    c.scale(r/100,r/100)
    disc(0,0,100,night,lead,5)
    disc(0,0,96,amber)
    disc(0,0,91,lapis)
    radial(48,i=>{
      line(0,90,0,98)
      point(0,84,4,7,wheel[(i%3)+2],lead,1)
    })
    disc(0,0,77,night,amber,1)
    radial(12,i=>{
      c.beginPath()
      c.moveTo(0,20)
      c.bezierCurveTo(-18,46,-20,59,0,78)
      c.bezierCurveTo(20,59,18,46,0,20)
      paint(i%2?turquoise:azure,lead,3)
      point(0,58,10,17,i%2?ice:ivory)
      disc(0,61,4,i%2?azure:amber,lead,1)
      disc(18,68,5,wine,amber,1.5)
      line(0,24,14,54,amber,1)
    })
    disc(0,0,46,night,lead,4)
    disc(0,0,43,lapis,ice,1)
    radial(16,i=>{
      const y=i%4===0?75:i%2?36:53
      c.beginPath();c.moveTo(-6,18);c.lineTo(0,y);c.lineTo(6,18)
      paint(i%2?amber:ivory,lead,1.6)
      line(0,18,0,y-5,amber,1)
    })
    disc(0,0,23,amber)
    disc(0,0,18,ivory)
    disc(0,0,12,ice)
    disc(0,0,8,ivory,amber,1)
    c.restore()
  }
  lancet(128,5,123,502)
  paint(lapis)
  c.clip()
  for(let i=0;i<8;i++){
    for(let j=0;j<14;j++)point(i*36,j*40,18,20,wheel[(i*5+j*3)%8])
  }
  lancet(128,12,117,489);paint(null,ivory,4)
  lancet(128,18,112,478);paint(null,lead,5)
  lancet(128,24,106,466);paint(null,amber,2)
  for(let i=-1;i<=1;i++){
    const x=128+69*i,y=213-30*Math.abs(i)
    lancet(x,y,34,275+30*Math.abs(i));paint(night,lead,6)
    lancet(x,y+6,30,266+30*Math.abs(i));paint(null,amber,2)
    c.save();c.clip()
    for(let j=0;j<=7;j++){
      const h=244+j*39
      for(const side of [-1,1]){
        point(x+side*23,h,17,24,wheel[(j+side+2)%4])
        disc(x+side*24,h,5,ice)
      }
      point(x,h-19,20,26,i?turquoise:amber)
      point(x,h-19,12,21,i?ice:ivory)
    }
    c.restore()
    const h=i?333:383
    point(x,h,30,88,lapis,lead,4)
    line(x,h-76,x,h+76,ivory,2)
    point(x,h,19,53,amber)
    rose(x,h,27)
    disc(x,463,11,night,amber,2)
    disc(x,463,5,ivory)
  }
  rose(128,150,93)
  rose(128,48,19)
  for(const x of [44,212])rose(x,222,16)
  const tex=gl.createTexture()
  gl.activeTexture(gl.TEXTURE4)
  gl.bindTexture(gl.TEXTURE_2D,tex)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.SRGB8_ALPHA8,gl.RGBA,gl.UNSIGNED_BYTE,pane)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.activeTexture(gl.TEXTURE0)
  return tex
}

// Orthographic sunlight. Project every receiver back to the same pane at z=-5.25.
export const lightSpace=`
vec2 slope(){
  return vec2(.57+.046*sin(phase())+.35*(steering-.5),-.37+.042*cos(phase()));
}
vec2 lightXY(vec3 p){return p.xy-p.z*slope();}
vec4 lightClip(vec3 p){return vec4(lightXY(p)/2.,p.z/2.,1.);}
vec2 paneUV(vec2 xy){return vec2(.5,.5)+vec2(1.,-1.)*(xy-vec2(0.,1.12))/vec2(2.24,4.48);}
vec2 sunlightUV(vec3 p){return paneUV(lightXY(p)-5.25*slope()+vec2(3.06,0.));}
`
export const lighting=lightSpace+`
uniform highp sampler2DShadow eclipseMap;
uniform highp sampler2D glass;
float transmission(vec3 p,float bias){
  vec3 q=.5+.5*lightClip(p).xyz;
  if(any(greaterThan(abs(q.xy-.5),vec2(.498)))||q.z<0.)return 1.;
  return texture(eclipseMap,vec3(q.xy,min(q.z-bias,.999)));
}
vec3 sunlight(vec3 p,float lod){
  vec2 uv=sunlightUV(p);
  vec3 pane=textureLod(glass,uv,lod).rgb;
  return pane*(1.-smoothstep(.47,.5,max(abs(uv.x-.5),abs(uv.y-.5))));
}
float flare(){return .62+.59*energy+.72*burst();}
`
