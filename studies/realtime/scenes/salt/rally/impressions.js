import {pitch,sections} from './tread.js'

// Both cameras use the same contact angle. The pursuit half-turn reverses
// world travel, so convert to a forward-positive road axis before sampling.
export function trackField(T,data,far){
  const size=1024,values=new Float32Array(size*4)
  const L=data.base[6],road=data.road
  for(let i=0;i<size;i++){
    const z=(i/(size-1)-.5)*24
    for(const axle of [-1,1]){
      const travel=z-axle*L
      let j=1
      while(j<road.length-1&&road[j][2]<travel)j++
      const a=road[j-1],b=road[j]
      const t=Math.max(0,Math.min(1,(travel-a[2])/(b[2]-a[2])))
      const yaw=a[3]+t*(b[3]-a[3])
      const center=a[1]+t*(b[1]-a[1])+(travel-(a[2]+t*(b[2]-a[2])))*Math.sin(yaw)
      const offset=i*4+(axle<0?0:2)
      values[offset]=far?0:center+axle*L*Math.sin(yaw)
      values[offset+1]=far?0:yaw
    }
  }
  const map=new T.DataTexture(values,size,1,T.RGBAFormat,T.FloatType)
  map.needsUpdate=true
  return map
}

export function impressions(data){
  const W=data.base[7]-.164,L=data.base[6]
  const profile=sections.slice(1).map((b,i)=>{
    const a=sections[i]
    return `if(width>${a[0]}) phase=mix(${a[2]},${b[2]},clamp((width-${a[0]})/${b[0]-a[0]},0.,1.));`
  }).join('\n')
  return `
  uniform sampler2D axlePath;
  float imprint(vec2 g,vec3 local){
    vec2 road=mix(g,-g,chase);
    float coord=clamp(road.y/24.+.5,0.,1.)*1023.;
    float index=floor(coord);
    vec4 row=mix(texelFetch(axlePath,ivec2(int(index),0),0),
                 texelFetch(axlePath,ivec2(min(1023,int(index)+1),0),0),fract(coord));
    float mark=0.;
    for(int i=0;i<2;i++){
      float axle=i==0?-1.:1.;
      vec2 path=i==0?row.xy:row.zw;
      float x=road.x-path.x;
      float lateral=x-sign(x)*${W.toFixed(5)};
      float width=abs(lateral)/1.04;
      float radius=i==0?.677:.643;
      float phase=${sections[0][2]};
      ${profile}
      float travel=road.y-axle*${L.toFixed(5)}+x*sin(path.y);
      float angle=(travel/radius+phase-3.14159265)/${pitch.toFixed(9)};
      float tooth=abs(fract(angle+.5)-.5);
      float blur=clamp(fwidth(angle)*.5,.012,.25);
      float edge=1.-smoothstep(.195-blur,.195+blur,tooth);
      float strip=1.-smoothstep(.182,.216,width);
      float tread=edge*strip*(1.-smoothstep(.31,.78,blur*2.));
      float behind=1.-smoothstep(-.054,.035,local.z-axle*${L.toFixed(5)});
      mark=max(mark,behind*(.24*strip+.76*tread));
    }
    return mark;
  }`
}
