// Short, fast tongues of powder shear off the broad front. Use the
// same trajectories for extinction and grit, in lab metres (+Y down).
// u is distance upstream from the jamb. The two streams pass on
// opposite sides of the moving chest, then turn at the pressure wall.
export const breakers=`
struct Jet {
 vec3 hit;
 vec2 axis;
 vec2 body;
 float time;
 float speed;
 float lift;
 float strength;
};
Jet breaker(float strike){
 Jet j;
 bool first=strike<100.,scout=strike==276.;
 j.time=(frame-strike)/24.;
 j.speed=first?2.24:scout?2.67:3.08;
 j.lift=first?.31:scout?.19:.42;
 j.strength=first?1.08:scout?1.09:1.28;
 j.axis=normalize(mix(vec2(1.,.39),normalWind(),.42));
 j.hit=pane;
 j.hit.xz+=.142*face+(first?.36:scout?.38:.32)*rail;
 j.hit.y=first?-1.41:scout?-1.31:-1.06;
 vec3 chest=texelFetch(sources,ivec2(int(frame),7),0).xyz;
 vec2 d=chest.xz-j.hit.xz;
 j.body=vec2(max(.52,dot(d,j.axis)),dot(d,across(j.axis)));
 return j;
}
// Return transverse and vertical displacement. The near branch ducks
// under the elbow, the far one peels over the life support pack.
vec2 bypass(Jet j,float u,float flank){
 float x=u-j.body.x;
 float wrap=exp(-2.85*x*x);
 float approach=smoothstep(.0,j.body.x,u);
 float offset=j.body.y*approach+flank*(.43*wrap+.11)*smoothstep(.0,.46,u);
 float wave=.066*sin(4.1*x+4.7*j.time+flank);
 float rise=j.lift*(.54+.46*flank)+.126*sin(3.4*x+.86+1.7*j.time);
 return vec2(offset,(wave-rise)*smoothstep(.0,.54,u)-.067*flank*wrap);
}
// After impact a rolling eddy rises from the reveal. The lip moves
// away from the wall while the underside falls back on itself.
vec3 rebound(float age,float up,float radius){
 float a=age*5.5;
 float r=radius*(1.-.56*smoothstep(1.6,5.2,a));
 return vec3(radius-r*cos(a),-up*(r*sin(a)+.81*age),-.48*age);
}
`

// Density in the same coordinates as the grains. The two halves of
// the split have distinct travel times. The wake is cut out in front.js.
export const powder=`
vec2 breakerMass(Jet j,vec3 p){
 if(j.time< -1.42||j.time>1.53)return vec2(0.);
 vec3 d=p-j.hit;
 float u=dot(d.xz,j.axis);
 float crosswind=dot(d.xz,across(j.axis));
 float travel=j.time+u/j.speed;
 float stream=0.,spray=0.;
 if(u>-.18&&u<3.7&&abs(crosswind)<1.8&&abs(travel)<.74){
   for(int i=0;i<2;i++){
     float flank=float(i*2-1);
     vec2 r=vec2(crosswind,d.y)-bypass(j,u,flank);
     float clock=travel-.084*flank;
     vec3 uvw=vec3(clock*1.06,r.x,r.y);
     float wisp=cells(uvw*vec3(.4,.35,.63)+.052*u);
     float grain=cells(uvw.yzx*vec3(.81,1.5,.82)+wisp*.23);
     r.y+=.22*(wisp-.47)+.14*(grain-.47);
     float density=smoothstep(.26,.72,.62*wisp+.38*grain);
     float width=.062+.097*density+.051*abs(clock);
     float core=exp(-sq(r.x/.18)-sq(r.y/width));
     float dust=cells(uvw.zyx*vec3(3.2,2.1,1.05)+grain*.29);
     core*=.16+1.8*smoothstep(.29,.71,dust+.26*(grain-.5));
     float head=exp(-sq(clock/.29))+.44*exp(-sq((clock-.34)/.16));
     stream+=core*head*(.58+2.4*density)*smoothstep(-.16,.13,u)*(i==0?1.12:.83);
   }
 }
 float x=dot(d.xz,face),z=dot(d.xz,rail);
 if(j.time>-.35&&x>-.14&&x<1.35&&abs(z)<1.39&&abs(d.y)<1.57){
   // Wind strikes the metal, splits up and down the frame and
   // curls back over the incoming flow. Erode the outside edge
   // more strongly than the dense, compressed root of the jet.
   float up=d.y<0.?1.:-1.;
   float radius=up>0.?.32:.23;
   float h=abs(d.y);
   float age=clamp(j.time,0.,1.);
   vec3 warp=vec3(x,-h+.81*age,z+.48*j.time);
   float fold=cells(.57*warp+.21);
   float grain=cells(1.42*warp.yzx+.26*fold);
   float clump=smoothstep(.24,.69,.65*fold+.35*grain);
   float curl=.24*(fold-.48)+.14*(grain-.48);
   float thick=.084+.127*clump+.046*age;
   // Integrate neighbouring emission times around the bend. No
   // angle branch cut or annular cross-section at the vortex centre.
   for(int i=0;i<9;i++){
     float a=float(i)*.112;
     vec3 q=rebound(a,up,radius);
     vec3 r=vec3(x,d.y,z)-q;
     r.xy+=curl*vec2(.87,up);
     float start=j.time-a;
     float head=exp(-sq(start/.195))+.32*exp(-sq((start-.32)/.123));
     float radial=dot(r.xy,r.xy)/sq(thick)+sq(r.z/(.212+.16*a));
     spray+=head*exp(-radial)*(1.-smoothstep(.43,1.,a));
   }
   spray*=smoothstep(-.35,-.05,j.time)*(.43+1.72*clump)*(up>0.?1.:.61);
 }
 return (smoothstep(-1.42,-1.17,j.time)*(1.-smoothstep(1.05,1.53,j.time)))*j.strength*vec2(2.33*stream,2.62*spray);
}
`
