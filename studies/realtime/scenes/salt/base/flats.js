export {walker} from './surveyor.js?v=246582311208466'

export function dust(stage) {
  const {T,scene,retain}=stage
  const centers=[
    [410,461,79,46,40,.30],[426,418,76,29,23,.25],[458,401,77,24,22,.20],
    [465,461,73,49,32,.24],[661,412,75,41,50,.19],[697,459,67,60,32,.34],
    [838,467,63,56,49,.40],[867,472,62,80,46,.47],[920,492,61,90,59,.62],
    [975,501,55,91,58,.71],[1016,461,58,95,45,.46],[1054,396,68,69,57,.36],
    [1083,367,70,47,39,.24],[1122,400,72,49,39,.37],[1194,371,76,45,56,.27],
    [1216,332,79,42,36,.18],[1251,348,81,45,54,.24]]
  centers.push([1000,525,60,65,24,1.10],[1001,502,62,31,31,.58])
  centers.push([458,487,86,79,42,.48],[457,462,85,56,46,.36],[496,463,89,55,42,.39],
    [526,446,79,40,58,.36],[681,466,67,69,35,.43],[925,427,69,48,64,.32])
  const objects=[]
  for(const [i,[x,y,d,rx,ry,density]] of centers.entries()){
    const material=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.FrontSide,
      uniforms:{clock:{value:0},seed:{value:i*1.871},strength:{value:density},lamp:{value:0},mode:{value:0}},
      vertexShader:`varying vec3 p;varying vec3 eye;
        void main(){p=position;eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec3 p;varying vec3 eye;uniform float clock,seed,strength,lamp,mode;
        float hash(vec3 p){p=fract(p*.3183099+vec3(.12,.61,.84));p*=19.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
        float noise3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
        void main(){vec3 ray=normalize(p-eye);float path=max(0.,-2.*dot(p,ray));float a=0.;
          for(int j=0;j<10;j++){vec3 q=p+(float(j)+.5)*.1*path*ray;
            // Faster flow aloft shears the sand off the dune.
            float r=length(q);
            float shear=smoothstep(-.8,.85,q.y);
            vec3 s=q*vec3(1.9,2.65,2.)+vec3(seed-clock*(.18+.39*shear),-clock*.28,0.);
            s.x+=.24*sin(s.y*2.4+seed+clock*.34);
            s.y+=.25*cos(s.z*2.+seed)+.25*noise3(s*1.27);
            s+=.54*vec3(noise3(s*1.7+11.),noise3(s*1.8-3.),noise3(s*1.33))-.27;
            float h=noise3(s)*.59+.28*noise3(s*2.7)+.13*noise3(s*6.);
            a+=smoothstep(.415,.655,h)*(1.-smoothstep(.42,1.,r))*.145*path;}
          float base=(1.-smoothstep(-.66,.32,p.y))*smoothstep(.40,.96,strength);
          vec3 c=mix(vec3(.85,.58,.305),vec3(.68,.214,.038),base)*(.97+.07*cos(lamp+seed));if(mode==1.)c=vec3(.6);
          if(mode==3.)c=vec3(.79,.19,.04);
          gl_FragColor=vec4(c,clamp(a*strength*2.84,0.,.79));
          #include <colorspace_fragment>
        }`})
    const m=new T.Mesh(new T.SphereGeometry(1,22,16),material)
    m.renderOrder=100-d+i*.001
    m.position.set((x-640)*d/1030,2-(y-stage.surface.cy)*d/1030,-d);m.scale.set(rx*d/1030,ry*d/1030,rx*d/1030*.78)
    scene.add(m);retain(m.geometry,material);objects.push(m)
  }
  return pose=>{for(const [i,m] of objects.entries()){
    m.position.x=(centers[i][0]-640)*centers[i][2]/1030+pose.time*.31
    m.visible=pose.pass!=='mesh'&&pose.intensity>0
    const {uniforms:u}=m.material;u.strength.value=centers[i][5]*pose.intensity;u.clock.value=pose.time;u.lamp.value=pose.light
    u.mode.value=['final','clay','mesh','ids','effects'].indexOf(pose.pass)
  }}
}
