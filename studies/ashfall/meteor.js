import {createColumn} from './column.js?v=64554';
import {rind,clastVertex,clastSurface} from './clast.js?v=64516';
import { flightPoint, impactPoint, panePoint, radius as rockRadius, gravity } from './flight-world.js?v=64508';
import {position, strike} from './spall.js?v=64565';

const vertex = `
${rind}
layout(location=0) in vec3 sphere;
layout(location=1) in vec4 location;
layout(location=2) in vec4 shape;
layout(location=3) in vec4 tint;
uniform sampler3D turbulence;
uniform vec4 clast;
uniform float time;
uniform vec2 direction;
out vec3 local, world, surface, velocity;
flat out vec4 material;
flat out float wakeAge;

mat3 turn(vec3 axis, float angle) {
  float c = cos(angle), s = sin(angle);
  return mat3(c) + (1.-c)*outerProduct(axis,axis) +
    s*mat3(0.,axis.z,-axis.y,-axis.z,0.,axis.x,axis.y,-axis.x,0.);
}
void main() {
  material = tint;
  // The smoke instance stores its age in the unused angle component.
  wakeAge = tint.w == 5. ? shape.w : 0.;
  local = sphere;
  float type = tint.w;
  vec3 p = sphere;
  mat3 rotation=turn(normalize(vec3(.5,1.,-.7)),shape.w);
  surface = sphere;
  velocity = transpose(rotation)*vec3(direction,0.);
  if(type < 1.5) {
    vec3 detail = textureLod(turbulence, surface*.7, 0.).rgb;
    p *= .99 + .08*(detail.r-.5) + .04*(detail.g-.5);
    p *= shape.xyz;
    if(type < .5) {
      // A round core under a fractured, ablated outer shell.
      vec3 chips=textureLod(turbulence,sphere*1.47,0.).rgb;
      float seam=textureLod(turbulence,sphere*.247,0.).a;
      p *= 1.+.16*(chips.r-.5)+.068*(chips.b-.5)-.032*exp(-seam*9.);
      p += .023*(chips-.5);
      p = rotation*p;
      local = rotation*sphere;
      ${clastVertex}
    }
    if(type > .5) p = turn(vec3(0.,0.,1.),shape.w)*p;
  } else {
    p *= shape.xyz;
    if(type>5.5 && type<6.5) {
      // Align the flame with the three-dimensional wake. Both transverse
      // radii are equal so the choice of basis cannot roll the envelope.
      vec3 along=normalize(location.xyz-clast.xyz);
      vec3 across=normalize(cross(along,vec3(0.,0.,1.)));
      mat3 basis=mat3(along,across,cross(along,across));
      velocity=along;
      p=basis*p;
      local=basis*sphere;
    } else if(type<3.5) {
      mat3 turnInPlane=turn(vec3(0.,0.,1.),shape.w);
      p=turnInPlane*p;
      local=turnInPlane*sphere;
    }
  }
  world = location.xyz + location.w*p;
  float born=type==5.?time-wakeAge:time;
  gl_Position = project(anchor+approachPoint(world-anchor,born));
}
`;

const fragment = `
${rind}
uniform sampler3D turbulence;
uniform float time;
uniform vec2 direction;
uniform vec4 clast;
uniform vec3 shutterStep;
in vec3 local, world, surface, velocity;
flat in vec4 material;
flat in float wakeAge;
out vec4 pixel;

// The alpha channel stores the distance to the nearest fracture.
// Sample it in the rotating shell's frame, including during exposure.
float cracks(vec3 p) {
  return textureLod(turbulence,p/6.,0.).a;
}
void main() {
  int layer = view();
  float type = material.w;
  vec3 normal = normalize(local);
  if(type<.5) {
    vec3 facet=normalize(cross(dFdx(world),dFdy(world)));
    normal=normalize(mix(normal,facet,.43));
  }
  vec3 sun = normalize(vec3(.85,-.43,.12));
  float light = max(dot(normal,sun),0.);
  if(layer==1 || layer==4) {
    if(type>1.5) discard;
    if(type<.5 && material.z!=0.)discard;
    if(layer==4) {
      vec2 coords = vec2(atan(local.y,local.x),asin(clamp(local.z,-1.,1.)))*5.09;
      vec2 grid = abs(fract(coords+.5)-.5)/max(fwidth(coords),vec2(.001));
      if(min(grid.x,grid.y)>1.) discard;
      pixel = vec4(.95,.58,.29,1.);
    } else pixel = vec4(vec3(.38,.36,.34)+.32*light,1.);
    return;
  }
  if(type < 1.5) {
    vec3 c = material.rgb;
    if(type < .5) {
      vec3 grain = texture(turbulence,surface*.66).rgb;
      vec3 detail = texture(turbulence,surface*1.86).rgb;
      vec3 warp = texture(turbulence,surface*.38).rgb-.5;
      vec3 cell=surface*1.48 + .61*warp + .32*(grain-.5);
      float fissure = cracks(cell);
      float hairline = cracks(cell*2.17+grain);
      float scale = max(length(dFdx(surface)),length(dFdy(surface)));
      float pores = texture(turbulence,surface*5.43).r;
      float relief = detail.r*.074 + detail.g*.027 + pores*.012 - .026*exp(-fissure*9.);
      vec3 px=dFdx(world), py=dFdy(world);
      vec3 slope = cross(py,normal)*dFdx(relief)+cross(normal,px)*dFdy(relief);
      float area = max(abs(dot(normal,cross(px,py))),1e-8);
      normal=normalize(normal-slope*(clast.w*.36/area));
      light=max(dot(normal,sun),0.);
      float width=.012+.037*grain.r+.13*scale;
      float line=exp(-max(0.,fissure-.039)/width);
      float heat=smoothstep(.54,.70,grain.g+.29*(detail.r-.5)+.23*warp.b);
      heat*=smoothstep(.33,.61,detail.b+.12*grain.r);
      float cool=smoothstep(124.,174.,time);
      vec3 eye=normalize(focus+distanceToTarget*vec3(sin(yaw)*cos(pitch),-sin(pitch),-cos(yaw)*cos(pitch))-world);
      float edge=pow(1.-max(0.,dot(eye,normal)),3.);
      float crest=smoothstep(.46,.97,dot(direction,mix(normal.xy,local.xy,.81)));
      float wrap=pow(max(0.,1.-dot(eye,normal)),1.25);
      float burst=(1.-smoothstep(180.,184.,time))*smoothstep(111.,118.,time);
      float contact=crest*burst;
      float grit=texture(turbulence,surface*3.18).b;
      float hot=max(line*heat,pow(max(detail.g,0.),9.)*heat);
      float corrosion=smoothstep(.79,.93,grain.r+.27*detail.g);
      float cracksHot=max(hot,.82*line*corrosion);
      cracksHot+=.55*exp(-hairline*22.)*smoothstep(.58,.78,detail.r+warp.g*.47);
      cracksHot+=.14*exp(-fissure*8.)*smoothstep(.41,.6,grain.g);
      // During descent, integrate the luminous fissures over a short
      // exposure on the spinning rock, in its own material space.
      float speed=smoothstep(160.,178.,time)*(1.-smoothstep(180.,181.,time));
      if(speed>.01) {
        float trail=0.;
        for(int i=-2;i<=2;i++) {
          vec3 q=surface+velocity*(float(i)*.079*speed);
          vec3 g=textureLod(turbulence,q*.66,0.).rgb;
          vec3 w=textureLod(turbulence,q*.38,0.).rgb-.5;
          float gap=cracks(q*1.48+.61*w+.32*(g-.5));
          trail+=exp(-max(0.,gap-.044)/.038)*smoothstep(.49,.69,g.g+.21*w.b);
        }
        cracksHot=mix(cracksHot,trail*.32,speed*.77);
      }
      // The lee face retains a glowing network of exposed veins. The
      // leading face is insulated by a cooler, thicker crust.
      float lee=smoothstep(-.33,.72,dot(normal,vec3(.94,-.24,-.31)));
      float heatMask=mix(1.,.08+lee,smoothstep(174.,185.,time));
      float molten=cracksHot*(.94+.21*contact)*(.45+energy)*heatMask;
      float exposed=smoothstep(.35,.71,detail.b+.31*(grit-.5));
      molten+=.29*exp(-max(0.,fissure-.05)/.025)*exposed*heatMask*(1.-speed);
      molten*=1.-.59*smoothstep(218.,249.,time);
      c=mix(vec3(.128,.019,.009),vec3(.045,.031,.027),cool);
      c*=.56+.71*grain.b+.32*(detail.r-.5);
      c+=vec3(.081,.056,.041)*light*(.32+grain.g);
      c*=.84+.31*pores+.23*(detail.r-.5);
      float glint=pow(max(0.,dot(normal,normalize(sun+eye))),18.);
      c+=vec3(.54,.33,.22)*glint*(.24+.76*grit)*smoothstep(.37,.72,pores);
      c+=vec3(.095,.017,.003)*exp(-fissure*7.)*(.21+heat)*heatMask;
      c+=vec3(.28,.14,.087)*pow(max(0.,dot(normal,vec3(.21,-.49,.84))),6.)*burst*(.36+grit);
      float impact=smoothstep(181.,184.,time)*(1.-smoothstep(185.,200.,time));
      c+=vec3(.23,.057,.011)*impact*light*lee;
      float chips=exp(-.23*abs(time-203.));
      c+=vec3(1.,.196,.025)*chips*(.10+molten)*(.41+.97*smoothstep(-.5,.72,normal.y));
      c+=vec3(.27,.077,.021)*pow(lee,4.)*edge*(.27+.73*grit)*smoothstep(181.,185.,time);
      c+=vec3(.25,.13,.07)*pow(max(0.,dot(normal,normalize(vec3(-.28,-.95,-.18)))),4.)*(.58+pores)*(.28+.37*speed);
      c+=vec3(.22,.13,.11)*edge*(.25+.4*grit);
      c+=vec3(1.24,.052,.014)*molten+vec3(.27,.46,.112)*molten*molten;
      c+=vec3(.013,.005,.002)*line*(.5+grain.g);
      c+=vec3(.4,.063,.008)*contact*(.43+.65*grain.b);
      c+=vec3(.45,.15,.027)*contact*edge;
      c+=vec3(.09,.016,.005)*burst*(1.-cool)*grain.r;
      c+=vec3(.072,.055,.052)*pow(grit,4.);

      vec3 band=surface-velocity*.95*dot(surface,velocity);
      float streak=texture(turbulence,band*4.8).b;
      c+=vec3(.076,.061,.054)*smoothstep(.44,.74,streak)*speed;
      float ignition=1.-smoothstep(112.,122.,time);
      float afterglow=smoothstep(148.,162.,time)*(1.-smoothstep(165.,175.,time));
      float flash=smoothstep(178.,181.,time)*(1.-smoothstep(181.,195.,time));
      c+=vec3(.165,.026,.001)*ignition;
      c+=vec3(.036,.007,.001)*(1.-smoothstep(134.,145.,time));
      c+=vec3(.012,.004,.001)*afterglow;
      c+=vec3(.009,.004,.003)*smoothstep(164.,178.,time);
      c+=vec3(.039,.021,.015)*flash*(.53+detail.b);
      c+=vec3(.49,.13,.012)*pow(crest,1.75)*burst;
      float ablation=smoothstep(.63,.97,dot(direction,local.xy)+.14*(grit-.5));
      c+=vec3(.78,.060,.024)*ablation*burst*(.52+streak);
      c+=vec3(.67,.117,.034)*speed*smoothstep(.66,.87,streak)*smoothstep(.05,.71,crest);
      c+=vec3(.42,.14,.018)*crest*(.24+.98*streak)*speed;
      float rush=smoothstep(177.,180.,time)*(1.-smoothstep(180.,181.,time));
      c+=vec3(.61,.221,.016)*rush*smoothstep(.35,.96,dot(direction,local.xy));
      c+=vec3(.36,.072,.017)*wrap*crest*(1.-smoothstep(183.,206.,time));
      c*=1.-.29*smoothstep(178.,180.,time)*(1.-smoothstep(180.,183.,time))*(1.-crest);
      ${clastSurface}
      if(layer==2)c=max(c-vec3(.06),vec3(0.));
    } else c *= .48+.7*light;
    float coverage=1.;
    if(type<.5 && material.y>0.) {
      // The shutter samples share the existing depth buffer. For source-over
      // blending, divide each sample by the weight left after later samples.
      // Intersect the camera ray with the moving sphere to estimate how many
      // of those samples actually cover this pixel at the silhouette.
      vec3 ray=normalize(cameraPoint(world));
      vec3 p=turnCamera(world-clast.xyz-material.z*shutterStep);
      vec3 v=turnCamera(shutterStep);
      p-=dot(p,ray)*ray;
      v-=dot(v,ray)*ray;
      float a=max(dot(v,v),1.e-10), b=dot(p,v);
      float cover=clast.w*(1.+.20*moltenRind(time));
      float exitTime=(b+sqrt(max(0.,b*b+a*(cover*cover-dot(p,p)))))/a;
      float remaining=clamp(exitTime,0.,material.x);
      coverage=1./(material.y-remaining);
    }
    pixel = vec4(c,coverage);
    return;
  }
  if(type<3.5) {
    // Sliding glints on the spray. Each sliver is a short exposure
    // aligned with its own ballistic tangent.
    float shine=smoothstep(.02,.84,abs(normalize(turnCamera(normal)).z));
    pixel=vec4(mix(vec3(.99,.82,.69),vec3(1.,.68,.18),material.b)*material.g,material.r*shine);
    return;
  }
  if(type>6.5) {
    // Warm dust shed by the wedge. The individual puffs overlap, so
    // integrate their optical density and feather the edge of each chord.
    vec3 eye=focus+distanceToTarget*vec3(sin(yaw)*cos(pitch),-sin(pitch),-cos(yaw)*cos(pitch));
    float chord=abs(dot(normal,normalize(eye-world)));
    float age=material.g;
    vec3 uvw=(world-anchor)*3.6+vec3(-.007*time,.014*time,.009*time);
    vec3 curl=texture(turbulence,uvw).rgb-.5;
    float wisp=texture(turbulence,uvw*2.65+curl*.54).g-.5;
    float noise=.62*curl.r+.38*wisp;
    float path=smoothstep(.12,1.,chord+noise*(.68+age)) * chord;
    float density=material.r*path*max(.05,.8+2.6*noise);
    vec3 ash=mix(vec3(.83,.618,.441),vec3(.91,.81,.69),age);
    ash+=vec3(.76,.26,.056)*material.b;
    pixel=vec4(ash*(1.+.55*curl.b),1.-exp(-density));
    return;
  }
  if(type>4.5) {
    // Turbulence follows the ejected parcels in stage space.
    vec3 coord=(world-anchor)*2.4+vec3(.06*wind,.015*time*flow,0.);
    vec3 coarse=texture(turbulence,coord*.48).rgb;
    vec3 fine=texture(turbulence,coord*2.6).rgb;
    float detail=.65*coarse.r+.35*fine.g;
    vec3 eye=focus+distanceToTarget*vec3(sin(yaw)*cos(pitch),-sin(pitch),-cos(yaw)*cos(pitch));
    float edge=abs(dot(normal,normalize(eye-world)));
    float density=smoothstep(.01,.86,edge+2.9*(detail-.5));
    float plume=smoothstep(.18,.7,detail+.13*edge);
    float glow=material.g*(.65+.47*detail+.32*fine.r);
    // Light the shared sides of the smoke column. Lighting the edge
    // of each individual parcel makes bright hoops across the wake.
    vec2 across=vec2(-sin(material.b),cos(material.b));
    float flank=dot(normal.xy,across);
    float rimLight=pow(abs(flank),2.28)*(.87+.08*flank+.15*normal.x);
    rimLight+=.42*pow(1.-edge,2.3);
    vec3 ash=vec3(.040,.019,.009)+vec3(.074,.030,.019)*plume;
    ash+=vec3(.61,.34,.23)*rimLight*(.21+1.12*detail);
    float atVent=smoothstep(6.,9.,world.z-anchor.z);
    ash+=vec3(.29,.078,.005)*atVent*(1.-smoothstep(144.,172.,time));
    float updraft=(1.-smoothstep(151.,170.,time));
    ash+=vec3(.113,.058,.029)*updraft;
    ash+=vec3(.32,.115,.026)*updraft*(1.-smoothstep(122.,130.,time));
    ash+=vec3(.16,.08,.042)*smoothstep(1.,7.,world.z-anchor.z)*smoothstep(145.,174.,time);
    ash+=vec3(.085,.041,.021)*smoothstep(3.,7.,world.z-anchor.z)*smoothstep(153.,183.,time);
    ash*=1.-.24*smoothstep(177.,188.,time)*(1.-atVent);
    vec3 flame=mix(vec3(.23,.038,.007),vec3(.99,.28,.028),smoothstep(.12,.82,glow));
    float tail=length(world-clast.xyz)/clast.w;
    flame*=mix(1.,.64,smoothstep(1.4,2.8,tail));
    flame+=vec3(.13,.17,.025)*smoothstep(.72,1.21,glow);
    // Fade with the chord through each parcel so the overlapping shells
    // do not leave a series of hard, circular rims on the trail.
    float alpha=material.r*density*(.46+.87*detail)*smoothstep(.14,.79,edge);
    // Sheared pockets of hot gas stretch along the wake. The
    // incandescent streaks end before the turbulent smoke takes over.
    float launch=1.-smoothstep(117.,125.,time);
    if(glow>.05) {
      vec3 jet=world-clast.xyz;
      vec3 axis=vec3(direction,0.);
      vec3 stream=jet-axis*dot(jet,axis);
      vec3 strands=textureLod(turbulence,stream*16.+jet*1.4+vec3(.0,.0,-time*.082),0.).rgb;
      float shear=smoothstep(.49,.82,strands.b+.24*(fine.g-.5));
      float burn=smoothstep(.09,.83,glow)*(1.-smoothstep(1.8,4.,tail));
      flame+=vec3(.61,.021,.049)*burn*shear;
      flame+=vec3(.27,.017,.046)*burn*smoothstep(.4,.77,detail);
      alpha*=.97+.06*strands.r;
    }
    ash=mix(ash,vec3(1.,.39,.047)*(.91+.29*detail),launch);
    // Fade the plume through the clast surface rather than leaving
    // a hard intersection when the long-axis plume grazes its rim.
    alpha*=smoothstep(.98,1.27,tail);
    // After the exhaust cools, shear the smoke into translucent curls.
    // All three noise coordinates travel with the moving volume.
    if(wakeAge>3.) {
      float aged=smoothstep(3.,9.,wakeAge)*smoothstep(2.15,3.8,tail)*smoothstep(121.,130.,time);
      vec3 swirl=texture(turbulence,local*.41+.58*coarse+.18*fine+
        vec3(.013*wakeAge*flow,-.006*wakeAge,.09*material.b)).rgb;
      vec3 ridges=textureLod(turbulence,coord*1.1+swirl*.34,0.).rgb;
      float folds=(swirl.g-.5)*1.54+(fine.b-.5)*.83+(ridges.g-.5)*1.33;
      float soot=smoothstep(.19,.75,detail+.24*folds);
      float scroll=flank+.19*folds;
      float crescent=smoothstep(.42,.96,abs(scroll));
      float foldLight=smoothstep(.22,.79,.44*coarse.g+.56*swirl.b+.25*folds);
      // The low sun catches the upper outward face of a roll,
      // leaving the dense smoke behind the projectile in shadow.
      float distant=smoothstep(.75,5.65,world.z-anchor.z);
      float sunward=smoothstep(-.32,.71,dot(normal,sun)+.21*folds);
      vec3 body=ash*(.3+.31*soot+.19*foldLight);
      body*=1.-.5*updraft*smoothstep(.1,.85,scroll);
      body*=mix(mix(.66,1.56,distant),1.01,updraft);
      body+=vec3(.56,.31,.18)*sunward*(.48+1.07*foldLight)*(.22+1.005*updraft+.432*distant);
      body+=vec3(.23,.126,.069)*crescent*(.4+foldLight)*(.56+.42*scroll);
      body+=vec3(.18,.107,.063)*pow(1.-edge,2.)*(.41+soot);
      // Cooling ash on the distant arc loses its furnace bounce first.
      body*=1.-.19*distant*smoothstep(27.,56.,wakeAge);
      // A thick soot core shields its lee face from scattered sunlight.
      float shelter=smoothstep(.11,.84,edge+.33*folds);
      body*=mix(.78,.21,shelter)*(.89+.15*sunward);
      body+=vec3(.11,.047,.019)*crescent*sunward*foldLight;
      ash=mix(ash,body,aged);
      float broken=smoothstep(.09,.87,edge+folds*.25+2.09*(detail-.5));
      alpha=mix(alpha,material.r*broken*(.41+.98*detail)*smoothstep(.12,.76,edge)*1.34,aged);
    }
    float warmth=1.-smoothstep(117.,122.,time);
    float foot=smoothstep(1.35,2.26,tail);
    ash+=vec3(.37,.28,.16)*warmth*foot;
    flame+=vec3(.42,.51,.32)*warmth*foot;
    float nearVent=smoothstep(6.8,9.8,world.z-anchor.z);
    float inlet=nearVent*(1.-smoothstep(122.,138.,time));
    ash+=vec3(.34,.15,.052)*inlet;
    float stream=smoothstep(119.,126.,time)*(1.-smoothstep(134.,148.,time));
    flame+=vec3(.25,.092,.017)*stream*(1.-smoothstep(2.4,4.1,tail));
    // The outer rolls lose heat as they move across the cone.
    float sootAge=smoothstep(148.,173.,time);
    ash*=1.-.082*sootAge;
    // At contact, the stream shears through the impact point. Fade
    // the luminous core radially to avoid a discrete glowing sphere.
    float detach=smoothstep(180.,182.,time);
    float fire=smoothstep(.04,.59,glow)*(1.-detach);
    pixel=vec4(mix(ash,flame,fire),alpha);
    if(type>5.5) {
      // The white-hot gas is confined to the first pocket of the wake.
      float radius=length(world-clast.xyz)/(clast.w*(1.+.39*(1.-smoothstep(156.,174.,time))));
      // Strands stretch away from the contact band. Low frequencies
      // break the perimeter, finer streaks carry hot gas into the smoke.
      vec3 axis=normalize(velocity);
      vec3 jet=(world-clast.xyz)/clast.w;
      float depth=dot(jet,axis);
      vec3 stream=jet-axis*depth;
      vec3 windUV=stream*.83+axis*(.14*depth-.073*time);
      vec3 warp=texture(turbulence,windUV*.73+axis*time*.026).rgb-.5;
      vec3 strands=texture(turbulence,windUV+warp*.37).rgb-.5;
      float comb=texture(turbulence,windUV*2.93+warp*.51+strands*.27).r-.5;
      float flamelet=1.68*strands.g+2.14*warp.r+.74*comb;
      float folded=edge+.109*exp(-pow(abs(time-151.)*.083,2.))+.19*flamelet+.36*(detail-.5);
      float burn=smoothstep(.14,.91,folded)*smoothstep(.03,.61,edge);
      // The open flanks cool as the gases mix. Keep the bright attachment
      // continuous where the gas rolls off the trailing side of the rock.
      float radial=length(stream);
      float core=smoothstep(.22,.91,folded-.21*(radius-1.25)-.14*(radial-.72));
      float contact=smoothstep(146.,158.,time)*(1.-smoothstep(168.,177.,time));
      float throat=(1.-smoothstep(.56,1.55,radial))*(1.-smoothstep(1.15,2.3,depth));
      core=mix(core,1.,throat*contact);
      burn*=mix(1.,smoothstep(-.15,.51,depth),contact);
      vec3 tip=mix(vec3(1.,.147,.006),vec3(1.,.647+.02*smoothstep(160.,176.,time),.065),core);
      tip+=vec3(.27,.235,.148)*smoothstep(.58,1.,core);
      float stretch=smoothstep(.96,2.33,radius);
      tip=mix(tip,vec3(1.,.27,.021),.19*stretch);
      float fade=1.-smoothstep(1.5,2.73,radius);
      float launchFade=(1.-smoothstep(120.,132.,time))*smoothstep(1.27,2.16,radius);
      pixel=vec4(tip,burn*material.r*mix(.64,1.,fade)*(1.-.26*launchFade));
    }
    return;
  }
  vec3 noise = texture(turbulence,(world-anchor)*1.58+vec3(.18,time*.005,time*.003)).rgb;
  // The clast and the torn frame clip these expanding, depth-tested
  // ellipsoids. Warm crushed glass settles through the darker soot.
  vec3 coarse=texture(turbulence,(world-anchor)*2.9-vec3(.026,.011,-.01)*(time-181.)).rgb;
  float clouds=dot(coarse,vec3(.56,.28,.16));
  vec3 eye=focus+distanceToTarget*vec3(sin(yaw)*cos(pitch),-sin(pitch),-cos(yaw)*cos(pitch));
  float path=clamp(abs(dot(normal,normalize(eye-world)))+.26*(clouds-.5)+.18*(noise.b-.5),0.,1.);
  float thickness=smoothstep(.36,1.,path)*mix(.58,1.31,clouds);
  float clearance=length(world-clast.xyz)/clast.w;
  float transmittance=exp(-material.r*thickness*smoothstep(.99,1.34,clearance));
  vec3 soot=vec3(.031,.016,.011)+noise.r*vec3(.044,.023,.016);
  vec3 fines=vec3(.84,.61,.45)*(.69+.43*coarse.b+.15*noise.g);
  // Light the briefly exposed dust from the still incandescent rock.
  float scatter=(exp(-.17*max(0.,time-181.))+.86*exp(-.181*abs(time-204.)))*exp(-.89*max(0.,clearance-1.));
  vec3 dust=mix(soot,fines,material.g);
  dust+=vec3(.46,.19,.048)*scatter*(.36+clouds);
  pixel=vec4(dust,1.-transmittance);
  return;
}
`;

function sphereMesh(divisions) {
  const points = [];
  const ring = (i,j) => {
    const a = i*Math.PI/divisions, b = j*Math.PI/divisions;
    return [Math.sin(a)*Math.cos(b), Math.sin(a)*Math.sin(b), Math.cos(a)];
  };
  for (let i=0; i<divisions; i++) for (let j=0; j<2*divisions; j++) {
    const a=ring(i,j), b=ring(i+1,j), c=ring(i+1,j+1), d=ring(i,j+1);
    points.push(...a,...b,...c,...a,...c,...d);
  }
  return new Float32Array(points);
}

function randomSequence(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// Periodic, trilinear noise. The three channels carry independent scales.
function noiseVolume() {
  const random = randomSequence(73);
  const data = new Uint8Array(64**3*4);
  for (let channel=0; channel<3; channel++) {
    const volume = new Float32Array(64**3);
    for (let n=4; n<=64; n*=2) {
      const lattice = Float32Array.from({length:n**3},random);
      const weight = (.57**Math.log2(n/4)) * .46;
      const sample = (x,y,z) => lattice[(x%n)+n*((y%n)+n*(z%n))];
      const step = 64/n;
      const mix = (a,b,t) => a+(b-a)*t;
      for (let z=0; z<64; z++) for (let y=0; y<64; y++) for (let x=0; x<64; x++) {
        const u = Math.floor(x/step), v = Math.floor(y/step), w = Math.floor(z/step);
        const a = x%step/step, b = y%step/step, c = z%step/step;
        const plane = k => mix(mix(sample(u,v,k),sample(u+1,v,k),a),
          mix(sample(u,v+1,k),sample(u+1,v+1,k),a),b);
        volume[x+64*(y+64*z)] += weight*mix(plane(w),plane(w+1),c);
      }
    }
    for (let i=0; i<volume.length; i++) data[4*i+channel] = Math.round(255*volume[i]);
  }
  // Periodic Voronoi cells. Update only the voxels in reach of each
  // seed and store the gap between the two closest squared distances.
  const closest=new Float32Array(64**3).fill(256);
  const second=new Float32Array(64**3).fill(256);
  const cells=6;
  const step=64/cells;
  for(let z=0;z<cells;z++) for(let y=0;y<cells;y++) for(let x=0;x<cells;x++) {
    const cx=(x+.14+.72*random())*step-.5;
    const cy=(y+.14+.72*random())*step-.5;
    const cz=(z+.14+.72*random())*step-.5;
    for(let k=Math.ceil(cz-16);k<=cz+16;k++) {
      const dz=(k-cz)**2;
      for(let j=Math.ceil(cy-16);j<=cy+16;j++) {
        const dy=dz+(j-cy)**2;
        if(dy>256)continue;
        for(let i=Math.ceil(cx-16);i<=cx+16;i++) {
          const d=dy+(i-cx)**2;
          if(d>256)continue;
          const index=(i&63)+64*((j&63)+64*(k&63));
          if(d<closest[index]){
            second[index]=closest[index];
            closest[index]=d;
          } else if(d<second[index])second[index]=d;
        }
      }
    }
  }
  for(let i=0;i<closest.length;i++) {
    data[4*i+3]=Math.round(255*Math.min(1,(second[i]-closest[i])/(step*step)));
  }
  return data;
}

function mantleRadius(f) {
  if (f<127) return .232;
  if (f<147) return .232-.032*(f-127)/20;
  if (f<160) return .2-.01*(f-147)/13;
  if (f<175) return .19-.016*(f-160)/15;
  return .174-.011*Math.min(1,(f-175)/6);
}

// Crosswind and settling in lab metres along the expanding arc. The five
// (x,y) displacements are at 0, 1/4, 1/2, 3/4 and 7/8 of emission time.
// The last span stays attached to the hot rock until the glass is hit.
const driftKeys = [
  [111, 0,0,      0,0,       0,0,       0,0,       0,0],
  [121, .09,.25, .09,.11,  .05,.02,   .03,-.01,  .02,0],
  [128, .18,.18, .20,.01,  .23,-.05,  .15,-.05,  .08,-.03],
  [135, .19,.22, .26,-.09, .32,-.09,  .22,-.07,  .10,-.03],
  [145, .22,.28, .48,.18,  .50,.02,   .25,-.02,  .10,.02],
  [155, .11,.43, .54,.28,  .45,.17,   .09,.10,   .04,.07],
  [161, .08,.58, .52,.50,  .51,.32,   .15,.14,   .06,.08],
  [166, .05,.62, .56,.75,  .52,.59,   .24,.20,   .03,.11],
  [170, .03,.69, .60,.91,  .53,.65,   .23,.16,   0,.07],
  [174,-.05,.76, .57,1.03, .46,.75,   .22,.23,  -.04,.16],
  [178,-.12,.79, .50,1.20, .37,.96,   .04,.35,  -.05,.34],
  [181,-.18,.73, .47,1.25, .38,1.01,  .02,.39,   .03,.33],
  [195, 0,.62,   .58,1.09, .45,.83,   0,.22,    -.03,.13]
];
function wakeDrift(f) {
  let i=1;
  while(i<driftKeys.length-1 && driftKeys[i][0]<f)i++;
  const a=driftKeys[i-1], b=driftKeys[i], u=Math.min(1,(f-a[0])/(b[0]-a[0]));
  const keys=a.map((v,j)=>v+u*(b[j]-v));
  const lift=Math.max(0,f-181);
  keys.push(-.004*lift,-.016*lift);
  return (p,born)=>{
    // Wind and buoyancy act after emission. Advect the hot core
    // and its loose outer wisps together in lab coordinates.
    const age=Math.max(0,f-born-3);
    const drag=1-Math.exp(-age*.11);
    const roll=.34*born+.041*age;
    const mix=drag*age;
    p[0]+=mix*(-.018+.012*Math.sin(roll)+.006*Math.cos(roll*1.73));
    p[1]-=mix*(.021+.009*Math.cos(roll*.76)+.005*Math.sin(roll*1.62));
    p[2]+=mix*(-.009+.011*Math.cos(roll+.38));
    const t=(born-111)/Math.max(1,Math.min(f,181)-111);
    const q=t<.75?4*t:3+8*(t-.75);
    const j=Math.min(4,Math.floor(q)), w=q-j;
    for(let k=0;k<2;k++){
      const value=n=>keys[1+k+2*Math.max(0,Math.min(5,n))];
      const x=value(j), y=value(j+1);
      p[k]+=(1-.76*drag)*(x+(y-x)*w*w*(3-2*w)+.5*w*(1-w)*((1-w)*(y-value(j-1))-w*(value(j+2)-x)));
    }
  };
}

// Relative radius of the incandescent pocket as it contracts, flares
// on descent and disperses on contact. Keys are at 24 Hz.
const nozzle = [
  [111,1.000],[120,0.948],[121,1.094],[122,1.383],[123,1.396],[124,1.287],
  [125,1.151],[126,1.130],[127,1.267],[128,1.264],[129,1.260],[130,1.250],
  [131,1.195],[132,1.282],[133,1.252],[134,1.204],[135,1.190],[136,1.168],
  [137,1.122],[138,1.031],[139,1.066],[140,1.204],[141,1.330],[142,1.190],
  [143,1.299],[144,1.371],[145,1.373],[146,1.345],[147,1.306],[148,1.240],
  [149,1.302],[150,1.384],[151,1.423],[152,1.275],[153,1.231],[154,1.329],
  [155,1.360],[156,1.564],[157,1.990],[158,2.016],[159,1.995],[160,1.760],
  [161,1.707],[162,1.869],[163,2.220],[164,2.579],[165,2.044],[166,2.488],
  [167,2.067],[168,2.024],[169,1.991],[170,1.789],[171,1.511],[172,1.270],
  [173,1.420],[174,1.691],[175,1.641],[176,1.606],[177,1.682],[178,1.535],
  [179,0.891],[180,0.470]
];
function worldTrail(f,s,geometry,volumes) {
  const random=randomSequence(733);
  const charge=.55+.7*s.energy;

  const drift=wakeDrift(f);
  const clamp=x=>Math.min(1,Math.max(0,x));
  // Each parcel is emitted once, then rises and spreads after release.
  for(let i=0;i<=210;i++) {
    const born=111+i/3;
    if(born>f) break;
    const age=f-born;
    const point=flightPoint(s.anchor,born);
    if(age<.85) continue;
    drift(point,born);
    // The first hot column rises nearly straight through the vent,
    // before the prevailing wind catches its upper flank.
    const launch=1-clamp((f-130)/9);
    point[0]-=.032*launch*clamp(age/4);
    const spread=.021+.014*age;
    point[0]+=(s.wind-.5)*.009*age+spread*(random()-.5);
    point[1]-=spread*(random()-.5);
    point[2]+=spread*(random()-.5);
    const eddy=clamp((age-3)/11);
    const swell=1+eddy*(.09*Math.sin(born*1.14)+.09*Math.sin(born*.59)+.44*(random()-.5));
    const roll=clamp((age-6)/8)*clamp((f-121)/8);
    const phase=born*1.14+.079*age*s.flow;
    const curl=.22*Math.sin(phase)+.11*Math.cos(phase*.63);
    const size=(mantleRadius(born)*.86+.00345*age)*swell*(1+roll*(curl*.65-.058-.25*clamp((age-38)/16)));
    const rim=clamp((born-112)/5.5);
    const angle=1.26-2.06*clamp((born-122)/55);
    const heat=Math.max(0,.76-age/8.7)*charge*clamp((184-f)/4)*(1-.27*clamp((f-172)/8));
    // Each billow keeps its phase at emission. Cross-stream drift and
    // depth displacement then rotate it around the local flight tangent.
    const radial=roll*(.056+.013*age);
    const offset=radial*(Math.sin(phase*.87)+.48*Math.cos(phase*.43));
    point[0]-=offset*Math.sin(angle);
    point[1]+=offset*Math.cos(angle);
    point[2]+=radial*Math.cos(phase*.87);
    const tail=Math.max(0,age-5);
    // Torn gaps travel with their parcels. Younger soot at the pane
    // dissipates last, even after the source stops emitting.
    const life=12+3*Math.sin(.73*born)+2*Math.cos(1.61*born);
    const dilution=clamp(tail/life);
    const thinning=Math.exp(-.094*tail)*(1-dilution*dilution*(3-2*dilution));
    point[0]+=roll*tail*(s.wind-.5)*.018;
    point[1]-=roll*tail*.006;
    const ink=rim*(.61+.19*random())*(1-.88*eddy)*thinning;
    if(ink>.0006)volumes.push([...point,size*(1+.012*tail),1,1.06,1,age,ink,heat,angle,5]);
  }
  // The trailing fire breaks up against the glass. Only the last
  // parcels of exhaust remain luminous after the reversal.
  if(f<=180) {
    const radius=mantleRadius(f);
    const strength=Math.min(1,(f-111)/3);
    // The bright nozzle follows the tangent of the flight. Its short
    // charged region contracts as the surface loses hot material.
    const launch=Math.max(0,1-(f-120)/21);
    const descent=Math.max(0,(f-155)/25);
    const center=flightPoint(s.anchor,f);
    const past=flightPoint(s.anchor,f-1);
    const dx=(past[0]-center[0])/radius;
    const dy=(past[1]-center[1])/radius;
    const dz=(past[2]-center[2])/radius;
    const pitch=.094*Math.sin(Math.PI*Math.min(1,Math.max(0,(f-136)/21)));
    const turn=clamp((f-162)/16);
    const thrust=Math.sin(Math.PI*Math.min(1,Math.max(0,(f-120)/29)));
    const stop=Math.max(0,(f-177)/3);
    const axis=[dx*1.31+.5-.19*launch-.21*descent+.082*thrust-.045*turn-.096*stop,
      dy*1.21+.04+.15*launch+.05*descent+pitch+.23*turn-.075*thrust-.03*stop,dz*1.26];
    const bell=(center,width)=>Math.exp(-(((f-center)/width)**2));
    axis[1]+=.037*bell(179,1.45);
    axis[1]-=.105*bell(164,8)+.11*bell(170,2)-.16*bell(176,3)-.025*bell(146,12)-.029*bell(164,5);
    const at=k=>center.map((v,i)=>v+axis[i]*radius*k);
    const hot=at(.70+.46*bell(163,10)+(.36+.38*bell(151,11))*(1-clamp((f-156)/17))-.15*turn-.092*stop+.079*launch);
    const haze=at(.91-.11*turn+.078*launch);
    volumes.push([...haze,radius*.96,1,1,.69,0,.46*strength,charge,0,5]);
    const spread=.534+.355*launch**2.4+.038*Math.sin(Math.PI*descent)-.047*turn;

    const k=Math.max(1,nozzle.findIndex(row=>row[0]>=f));
    const a=nozzle[k-1], b=nozzle[k];
    const shell=a[1]+(b[1]-a[1])*(f-a[0])/(b[0]-a[0]);
    // The final flare wraps around the rim just before contact.
    const flare=Math.min(.76,clamp((f-178)/1.4));
    const width=1.18+.19*flare-.23*launch;
    volumes.push([...hot,radius*spread*shell,1.52+.17*flare-.07*launch,width,width,0,strength*charge,0,0,6]);
  }
  // Fast droplets break free of the glowing lip. Their short streaks
  // fade as they leave the exhaust and cool into individual cinders.
  const spray=randomSequence(2048);
  for(let i=0;i<540;i++) {
    const born=112+i*.127;
    const age=f-born;
    const life=2.5+spray()*5;
    const phase=spray()*Math.PI*2;
    const offset=.61+.58*spray();
    const speed=.024+.13*spray();
    const size=.0013+.0023*spray();
    if(age<0||age>life)continue;
    const p=flightPoint(s.anchor,born);
    const q=flightPoint(s.anchor,born-1);
    const angle=Math.atan2(q[1]-p[1],q[0]-p[0]);
    const along=[Math.cos(angle),Math.sin(angle)];
    const r=mantleRadius(born);
    const width=Math.cos(phase)*(r*offset+.013*age);
    const dist=r*.91+speed*age;
    p[0]+=along[0]*dist-along[1]*width;
    p[1]+=along[1]*dist+along[0]*width+.5*gravity*(age/24)**2;
    p[2]+=Math.sin(phase)*r*offset+(q[2]-p[2])*.59*age;
    const brightness=charge*(1-age/life)*clamp((185-f)/4);
    volumes.push([...p,size,2.4+.11*speed/size,.81,1,angle,
      .78*brightness,1.15*brightness,.58,3]);
  }
  // Backlit spatter detaches from the rind and trails the rock.
  const sparks=randomSequence(903);
  for(let i=0;i<1050;i++) {
    const born=111+i*.067;
    const age=f-born;
    const life=4+14*sparks();
    const spread=.28+.037*age;
    const speed=[sparks()-.5,sparks()-.5,sparks()-.5];
    const size=.001+.0022*sparks();
    if(age<0||age>life) continue;
    const point=flightPoint(s.anchor,born);
    drift(point,born);
    for(let k=0;k<3;k++) point[k]+=speed[k]*spread;
    point[1]+=.0006*age*age;
    point[2]-=.11+.08*speed[0];
    const heat=(1-.72*age/life)*charge;
    const tangent=Math.atan2(speed[1]*.037+.0012*age,speed[0]*.037);
    geometry.push([...point,size,2.25,.74,1.1,tangent,heat,.53*heat,.11*heat,1]);
  }
}

// Sample the incoming wedge at subframe intervals. Stop emitting at
// contact. The suspended wake can then break up independently of the
// ricochet and remains identical on a seek or a change of viewing angle.
function cuffWake(f,anchor,volumes){
  if(f<=181 || f>=strike.frame+11)return;
  const seed=randomSequence(604);
  for(let k=0;k<=(strike.frame-181)*6;k++){
    const born=181+k/6;
    const age=f-born;
    const size=.86+.29*seed(),phase=seed()*6.283;
    if(age<0 || age>=11)continue;
    const t=age/11;
    const p=position(impactPoint,gravity,strike.id,born);
    const spread=.003+.026*t*t;
    const x=anchor[0]+p[0]+.011*t+spread*Math.cos(phase);
    const y=anchor[1]+p[1]-.052*t*t+spread*(Math.sin(phase)+.7*Math.sin(k*.39));
    const z=anchor[2]+p[2]+.025*t*Math.cos(.22*k);
    const radius=size*(.026+.045*t);
    const density=.8*(1-t*t)**2/(1+.81*t);
    volumes.push([x,y,z,radius,1.17,.96,1,0,density,t,Math.exp(-age*.96),7]);
  }
}

// Ember flecks torn off the leading edge and a short, directional spray
// at the cuff. Sample past positions so scrubbing leaves no stale trail.
function cuffSparks(f,anchor,geometry,volumes) {
  if(f<183||f>206)return;
  const seed=randomSequence(5616);
  const glow=(p,v,t,r,h)=>{
    const [x,y,z]=p.map((a,i)=>anchor[i]+a+v[i]*t+(i===1?.5*gravity*t*t:0));
    const vy=v[1]+gravity*t;
    const length=.008*Math.hypot(v[0],vy);
    const angle=Math.atan2(vy,v[0]);
    volumes.push([x,y,z,r,1+length/r,.8,1,angle,Math.min(1,h),h,.92,3]);
    if(h>.8)geometry.push([x,y,z,r*.76,1.4+length/r,.9,1,angle,h,.42*h*h,.08*h,1]);
  };
  for(let i=0;i<40;i++){
    const birth=182+seed()*(strike.frame-182),t=(f-birth)/24;
    const vel=[.35+seed()*.98,seed()*.78-.32,.44+seed()*.52];
    const size=.0015+seed()*.0032;
    if(t>=0&&t<.15)glow(position(impactPoint,gravity,strike.id,birth),vel,t,size,1.34*Math.exp(-13*t));
  }
  for(let i=0;i<56;i++){
    const t=(f-strike.frame+.72-1.64*seed()**3)/24;
    const v=[(seed()-.49)*4.46,.85-3.01*seed(),-.43-2.04*seed()];
    const size=.0027+seed()*.0048;
    const heat=(1.38+1.08*seed())*Math.exp(-6.7*t);
    if(t>=0&&heat>.1)glow(strike.contact,v,t,size,heat);
  }
}

function fillInstances(f, s) {
  const geometry = [], volumes = [];
  const charge = .55 + .7*s.energy;
  const random = randomSequence(351);
  const ball=flightPoint(s.anchor,f);
  const point=panePoint.map((v,i)=>s.anchor[i]+v);
  const turn=Math.min(f-111,70)*.072;
  // After contact this first entry supplies a light and smoke anchor.
  // The solid interior has already split into separate indexed cells.
  geometry.push([...ball,rockRadius,1,1,1,turn,0,0,0,0]);
  if(f<204) worldTrail(f,s,geometry,volumes);
  cuffSparks(f,s.anchor,geometry,volumes);
  cuffWake(f,s.anchor,volumes);
  // The biggest shard kicks sparks out of the clinker. Their
  // release points stay fixed as the shard skids. Streaks cover
  // one half shutter interval along the instantaneous velocity.
  if(f>=203 && f<246){
    const beat=203;
    const foot=flightPoint(s.anchor,beat);
    const seed=randomSequence(beat+711);
    const force=.86;
    for(let i=0;i<170*force;i++){
      const t=(f-beat+.36-2.4*seed()**2)/24;
      const a=seed()*Math.PI*2;
      const speed=force*(.27+1.36*seed());
      const vx=.23+speed*Math.cos(a),vz=speed*Math.sin(a);
      const vy=-force*(.24+1.16*seed());
      const height=.084+vy*t+.5*gravity*t*t;
      const size=.0014+.0025*seed();
      const heat=force*(1.1+.87*seed())*Math.exp(-3*t);
      if(t<0||height>.093||heat<.05)continue;
      const x=foot[0]+.082*Math.cos(a)+vx*t;
      const z=foot[2]+.082*Math.sin(a)+vz*t;
      const len=Math.hypot(vx,vy+gravity*t)*.0104;
      const direction=Math.atan2(vy+gravity*t,vx);
      volumes.push([x,foot[1]+height,z,size,1+len/size,.83,1,direction,
        Math.min(1,1.3*heat),heat,.95,3]);
      if(i%3===0)geometry.push([x,foot[1]+height,z,size*1.5,1.6,.92,1,direction,
        heat,.31*heat*heat,.046*heat,1]);
    }
    const age=(f-beat)/24;
    if(age<1.25)for(let i=0;i<14;i++){
      const a=seed()*Math.PI*2;
      const reach=.12+age*(.13+.38*seed());
      const size=.045+.15*age+.037*seed();
      const dust=force*Math.min(1,age*12)*Math.exp(-age*3.6);
      volumes.push([foot[0]+reach*Math.cos(a),foot[1]+.092-age*(.12+.19*seed()),
        foot[2]+reach*Math.sin(a),size,1.4,.84,1,0,dust*.61,.28,0,4]);
    }
  }
  // Fragments leave the impact face with independent velocities.
  for (let i=0; i<62; i++) {
    const age = f-181;
    const angle = random()*Math.PI*2;
    const speed = .006+random()*.038;
    const life = 5+random()*21;
    const size = .002+random()*.006;
    const dz = (random()-.8)*.056;
    const angleOffset = random()*6;
    if (age<0 || age>life) continue;
    const u = point[0]+Math.cos(angle)*(.163+speed*age)+(s.wind-.5)*age*.002;
    const v = point[1]+Math.sin(angle)*(.163+speed*age)+.5*gravity*(age/24)**2;
    const z = point[2]+dz*age;
    const ember = i%4===0;
    const glow=charge*(1-age/life);
    const color = ember ? [glow,.29*glow,.047] : [.19,.095,.061];
    geometry.push([u,v,z,size,1,.58,1.5,angleOffset+age*.23,...color,1]);
  }
  if (f>=181) {
    const age=f-181;
    if(age<21) {
      const dust=randomSequence(131);
      for(let i=0;i<1560;i++) {
        const phi=(dust()-.5)*4.25;
        const speed=.016+.095*dust()**2;
        const delay=4.8*dust()**2;
        const t=age-delay+1.1;
        const radial=.127+.038*dust()+t*speed;
        const depth=.018+.22*dust()+.04*t*dust();
        const life=5+dust()*16;
        const size=.0013+.0029*dust();
        const shine=.48+.61*dust();
        if(t<0 || t>life)continue;
        const vx=Math.cos(phi)*speed;
        const vy=Math.sin(phi)*speed+.005*t;
        const length=.0025+.091*Math.hypot(vx,vy);
        const alpha=(.35+.17*shine)*(1-t/life);
        volumes.push([point[0]+radial*Math.cos(phi)+(s.wind-.5)*.012*t,
          point[1]+radial*Math.sin(phi)+.0025*t*t,point[2]-depth,
          size,length/size,.64,1,Math.atan2(vy,vx),alpha,shine,0,3]);
      }
    }
    // Larger flakes of the rind tumble away from the contact patch.
    // Their hot faces die out while the dark chips keep falling.
    const slag=randomSequence(910);
    for(let i=0;i<27;i++) {
      const phi=slag()*Math.PI*2;
      const speed=.009+.048*slag();
      const size=.004+.009*slag()**2;
      const offset=slag()*6;
      const zSpeed=-.012-.029*slag();
      const burn=slag();
      const distance=.14+speed*age;
      const x=point[0]+distance*Math.cos(phi);
      const y=point[1]+distance*Math.sin(phi)+.5*gravity*(age/24)**2;
      if(y>s.anchor[1]-.005||age>42)continue;
      const heat=charge*burn*Math.exp(-.19*age);
      geometry.push([x,y,point[2]+age*zSpeed,size,1.4,.53,.81,offset+age*.37,
        .13+heat,.069+.28*heat,.042+.056*heat,1]);
    }
    const smooth=(lo,hi)=>{
      const t=Math.min(1,Math.max(0,(age-lo)/(hi-lo)));
      return t*t*(3-2*t);
    };
    // Pull dark material out of the recess into the rising, dispersing
    // column. Glass dust slides down the post and peels towards the lens.
    const drift=(s.wind-.5)*age*2.7;
    const cloud=(u,v,rx,ry,z,density,glass=0)=>{
      if(density>.003)volumes.push([point[0]+(u+drift-196.9)*.0021,
        point[1]+(v-489.5)*.0021,point[2]+z-2.44,.0021,rx,ry,Math.min(rx,ry)*.39,0,density,glass,0,4]);
    };
    const soot=smooth(-2,5)*(1-smooth(17,34));
    const powder=smooth(-3,3)*(1-smooth(11,34));
    const latch=414+50*Math.exp(-.165*age);
    cloud(204+2.22*age,latch-4,53+age*2.1,90+age*1.43,2.392,2.55*soot);
    cloud(248+2.65*age,latch-32-age*1.8,54+age*2.28,85+age*1.64,2.448,1.04*soot);
    cloud(235+age*4.7,latch+94+age*3.2,83+age*2.9,99+age*2.2,2.396,.56*powder,.94);
    cloud(190+age*2.15,latch+94+age*3.8,54+age*1.3,78+age,2.414,.31*powder,.87);
    cloud(185+age*4.7,latch-57-age*2.4,78+age*1.7,64+age*1.1,2.399,.29*powder,.67);
    cloud(191,latch,66,119,2.375,.12*(1-smooth(0,6)),.95);
  }
  const camera=[
    s.focus[0]+Math.sin(s.yaw)*Math.cos(s.pitch)*s.distance,
    s.focus[1]-Math.sin(s.pitch)*s.distance,
    s.focus[2]-Math.cos(s.yaw)*Math.cos(s.pitch)*s.distance
  ];
  const depthOf=p=>Math.hypot(p[0]-camera[0],p[1]-camera[1],p[2]-camera[2]);
  volumes.sort((a,b)=>(a[11]===6)-(b[11]===6)||depthOf(b)-depthOf(a));
  return {geometry,volumes,camera};
}

export async function createMeteor(api) {
  const { gl, program, bind } = api;
  const shader = program(vertex,fragment);
  let clock,direction,sampler,clast,shutterStep
  api.afterLinks(()=>{
    clock = gl.getUniformLocation(shader,'time');
    clast = gl.getUniformLocation(shader,'clast');
    shutterStep = gl.getUniformLocation(shader,'shutterStep');
    direction = gl.getUniformLocation(shader,'direction');
    sampler = gl.getUniformLocation(shader,'turbulence');
  })
  const mesh = sphereMesh(23);
  const puff = sphereMesh(8);
  const fleck = sphereMesh(4);
  const vertices = new Float32Array(mesh.length+puff.length+fleck.length);
  vertices.set(mesh);
  vertices.set(puff,mesh.length);
  vertices.set(fleck,mesh.length+puff.length);
  const originalVAO = gl.getParameter(gl.VERTEX_ARRAY_BINDING);
  const originalBuffer = gl.getParameter(gl.ARRAY_BUFFER_BINDING);
  const vao = gl.createVertexArray();
  const instances = gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
  gl.bindBuffer(gl.ARRAY_BUFFER,instances);
  for (let i=1; i<=3; i++) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i,4,gl.FLOAT,false,48,(i-1)*16);
    gl.vertexAttribDivisor(i,1);
  }
  gl.bindVertexArray(originalVAO);
  gl.bindBuffer(gl.ARRAY_BUFFER,originalBuffer);

  const previousTexture = gl.getParameter(gl.TEXTURE_BINDING_3D);
  const field = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_3D,field);
  gl.texImage3D(gl.TEXTURE_3D,0,gl.RGBA8,64,64,64,0,gl.RGBA,gl.UNSIGNED_BYTE,noiseVolume());
  gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.bindTexture(gl.TEXTURE_3D,previousTexture);

  const column=createColumn(api,field);
  function drawBatch(rows, shape) {
    if (!rows.length) return;
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(rows.flat()),gl.DYNAMIC_DRAW);
    const start=shape===mesh ? 0 : shape===puff ? mesh.length : mesh.length+puff.length;
    gl.drawArraysInstanced(gl.TRIANGLES,start/3,shape.length/3,rows.length);
  }

  return function draw(s) {
    const f = Math.round(s.tapAge<4.3 ? 111+s.tapAge*24 : s.frame);
    if (f<111) return;
    const {geometry,volumes,camera} = fillInstances(f,s);
    const before = gl.getParameter(gl.CURRENT_PROGRAM);
    const buffer = gl.getParameter(gl.ARRAY_BUFFER_BINDING);
    const array = gl.getParameter(gl.VERTEX_ARRAY_BINDING);
    const unit = gl.getParameter(gl.ACTIVE_TEXTURE);
    // runtime.begin establishes the shared depth, cull and blend defaults.
    bind(shader,s);
    gl.uniform1f(clock,f);
    gl.uniform4fv(clast,geometry[0].slice(0,4));
    const a=flightPoint(s.anchor,Math.min(f,180)), b=flightPoint(s.anchor,Math.min(f+1,181));
    const dx=a[0]-b[0], dy=a[1]-b[1];
    const angle=Math.atan2(dy,dx)+.37*Math.exp(-(((f-155)/19)**2))+.16*Math.min(1,Math.max(0,(f-163)/9));
    gl.uniform2f(direction,Math.cos(angle),Math.sin(angle));
    gl.activeTexture(gl.TEXTURE3);
    const texture = gl.getParameter(gl.TEXTURE_BINDING_3D);
    gl.bindTexture(gl.TEXTURE_3D,field);
    gl.uniform1i(sampler,3);
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,instances);
    gl.enable(gl.CULL_FACE);
    // Integrate the descending rock as the shutter closes from 90 to 60 degrees. The positions
    // and angular motion are in stage space, so foreshortening and occlusion
    // follow the same camera as the rest of the take. The impact is a single
    // hard contact and the inspection passes keep their exact geometry.
    // Preserve gas transmission in surface alpha for the ash resolve.
    const shutter=f>=160 && f<181 && (s.pass===0 || s.pass===3);
    let foreground=volumes;
    if(shutter) {
      const closing=Math.max(0,Math.min(1,(f-170)/8));
      const count=11, dt=(90-30*closing*closing*(3-2*closing))/(360*count);
      const past=flightPoint(s.anchor,f-1);
      const step=b.map((v,i)=>(v-past[i])*.5*dt);
      gl.uniform3fv(shutterStep,step);
      const samples=Array.from({length:count},(_,i)=>{
        const offset=i-(count-1)*.5;
        const center=a.map((v,j)=>v+offset*step[j]);
        return [...center,rockRadius,1,1,1,geometry[0][7]+.072*offset*dt,
          count-1-i,count,offset,0];
      });
      gl.depthMask(false);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE_MINUS_SRC_ALPHA);
      // Composite the receding gas behind the exposed silhouette before
      // accumulating the shell. A hard centre-depth cut clips the hot rim.
      const toEye=camera.map((v,i)=>v-a[i]);
      const behind=row=>row[11]>=5 && (row[0]-a[0])*toEye[0]+(row[1]-a[1])*toEye[1]+(row[2]-a[2])*toEye[2]<=0;
      drawBatch(volumes.filter(behind),puff);
      foreground=volumes.filter(row=>!behind(row));
      drawBatch(samples,mesh);
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      // Retain the in-focus shell depth for the wake and loose slag.
      gl.colorMask(false,false,false,false);
    }
    if(f<187)drawBatch([geometry[0]],mesh);
    if(shutter)gl.colorMask(true,true,true,true);
    drawBatch(geometry.slice(1),fleck);
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE_MINUS_SRC_ALPHA);
    drawBatch(foreground.filter(row=>row[11]!==3),puff);
    drawBatch(volumes.filter(row=>row[11]===3),fleck);
    gl.blendFunc(gl.ONE,gl.ZERO);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    if(f<295)column(s,wakeDrift(f));
    gl.activeTexture(gl.TEXTURE3);
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bindTexture(gl.TEXTURE_3D,texture);
    gl.activeTexture(unit);
    gl.useProgram(before);
  };
}
