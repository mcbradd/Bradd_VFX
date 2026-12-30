// Both the road and the airborne effects use the same lamp locations.
// Coordinates are in metres in the sprung frame at rest.
export const rainField=`
vec3 headGuide(float side,float u){
 // Sample the actual recessed LED centerline at six intervals.
 const vec3 guide[7]=vec3[7](
   vec3(.4647,.33575,2.368),vec3(.5578,.35895,2.3334),
   vec3(.6621,.4022,2.2879),vec3(.7775,.4264,2.2299),
   vec3(.8871,.4293,2.1674),vec3(.9709,.4536,2.1149),
   vec3(1.0172,.46565,2.084));
 int i=min(5,int(u*6.));
 return vec3(side,1.,1.)*mix(guide[i],guide[i+1],u*6.-float(i));
}
vec3 tailGuide(float side,float u){
 return vec3(side*mix(.533,.9635,u),.6655,mix(-2.145,-2.1275,u));
}
vec3 tailStripe(float side,float u,float row){
 vec3 guide=tailGuide(side,u);
 return guide+row*vec3(side*mix(-.021,.0015,u),.0255,mix(-.010,-.0155,u));
}
vec3 centerGuide(float u){return vec3(0.,mix(.1885,.3255,u),-2.22);}
// One strike per 22 cm cell on the apron.
const float cellSize=.22;
vec3 groundStrike(vec2 cell){
 float id=cell.x+64.+128.*(cell.y+64.);
 float key=id*17.+76.;
 float rate=.84+.38*hash(key+3.);
 float tick=time*rate+hash(key);
 // Change location once the last ripple has decayed and before the
 // incoming streak is near the surface.
 float birth=floor(tick+.72);
 vec2 jitter=vec2(hash(key+71.*birth+7.),hash(key+71.*birth+8.))-.5;
 return vec3((cell+.5+.39*jitter)*cellSize,(tick-birth)/rate);
}
float inBeam(vec3 p){
 vec3 q=worldToCar(p);
 vec3 source=headGuide(1.,.5);
 float d=max(0.,q.z-source.z);
 float x=abs(q.x)-source.x-.06*d;
 float y=q.y-source.y+.055*d;
 return smoothstep(.015,.22,d)*exp(-.19*d-sq(x/(.32+.22*d))-sq(y/(.082+.087*d)));
}
`

export const rainSurface=rainField+`
// Compact support keeps the entire ring within its cell. A second crest
// follows the initial impulse. Broaden distant crests over their footprint.
vec3 rainWave(vec3 p,float range){
 vec2 cell=floor(p.xz/cellSize);
 if(any(greaterThan(abs(cell+.5),vec2(64.)))||range>13.)return vec3(0.);
 vec3 strikeData=groundStrike(cell);
 float age=strikeData.z;
 if(age<0.||age>.224)return vec3(0.);
 vec3 local=worldToCar(vec3(strikeData.x,0.,strikeData.y));
 if(abs(local.x)<1.118&&local.z> -2.259&&local.z<2.533)return vec3(0.);
 vec2 v=p.xz-strikeData.xy;
 float dist=length(v);
 float width=.004+.58*range/(resolution.y*lens());
 float d=(dist-.254*age)/width;
 float fade=amount*(1.-smoothstep(.076,.224,age))*(1.-smoothstep(7.,13.,range));
 fade*=.004/width*(1.-smoothstep(.055,.066,dist));
 float crest=exp(-d*d),wake=exp(-sq(d+2.55));
 float slope=d*crest+.45*(d+2.55)*wake;
 return vec3(v/max(.001,dist)*slope,crest+.42*wake)*fade;
}
`
