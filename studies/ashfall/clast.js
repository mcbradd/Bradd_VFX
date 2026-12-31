import { impactPoint, panePoint, radius } from './flight-world.js?v=64508';

const planeNormal = panePoint.map((v,i)=>(impactPoint[i]-v)/radius);
const vector = values => 'vec3('+values.join(',')+')';

// The mesh lives in units of the intact core radius. Keep the collision
// path fixed and squeeze the material relative to the contact surfaces.
export const rind = `
  // The coherent outer melt erodes on descent. The last of it
  // collapses against the pane in the two frames before fracture.
  float moltenRind(float f) {
    return 1.-.37*smoothstep(165.,179.,f)-.63*smoothstep(179.,181.,f);
  }
`;

export const clastVertex = `
      vec3 paneNormal = normalize(${vector(planeNormal)});
      float rind = moltenRind(time);
      vec3 lumps = textureLod(turbulence,sphere*.56,0.).rgb-.5;
      p *= (1.+(.20+.19*(1.-smoothstep(112.,129.,time)))*rind)*(1.+.37*(.29*lumps.r+.16*lumps.b)+.08*rind*chips.r);
      p += rotation*lumps*.035;
      // Only the liquid rind deforms. Its normal motion stops at
      // contact. It spreads along the glass and cannot spring back.
      if(time>=181.){
        float crush=.79+.21*smoothstep(181.,182.,time);
        float age=clamp((time-181.)/5.,0.,1.);
        vec3 drift=(location.xyz-anchor-${vector(impactPoint)})/location.w;
        vec3 tangent=p-paneNormal*dot(p,paneNormal);
        float rim=smoothstep(.1,.94,length(tangent));
        float tongues=textureLod(turbulence,local*1.19,0.).g-.5;
        tangent*=1.+crush*(.37+rim*(.21+1.34*tongues))+.23*age;
        tangent+=vec3(-.31,.16,-.951)*crush*(.21+.13*rim);
        tangent.y+=age*(.22+.31*age);
        float depth=(1.+dot(local,paneNormal))*(.96-.71*crush);
        depth*=1.-.34*crush*rim;
        depth=(depth+.13*crush*rim*lumps.g)*(1.-.91*age);
        p=tangent+paneNormal*(max(.004,depth)-1.)-drift;
      }
      if(time < 181.) {
        float gap = dot(location.xyz-anchor-${vector(panePoint)},paneNormal);
        p += paneNormal*max(0.,-.003-gap/location.w-dot(p,paneNormal));
      }

`;

export const clastSurface = `
      // The dark plates part under pressure. Advection in the rock's
      // own space exposes fresh melt without sliding over the silhouette.
      float strike = smoothstep(180.,182.,time);
      float pooling=smoothstep(181.,186.,time);
      float cooling = 0.;
      if(time>182.){
        float clearance=(time-182.)*.264;
        vec3 paneNormal=normalize(${vector(planeNormal)});
        float edge=length(local-paneNormal*dot(local,paneNormal));
        if(edge<clearance+.42*grain.b+.23*warp.r)discard;
      }
      float contactHeat = smoothstep(180.,182.,time)*exp(-.21*abs(time-182.));
      vec3 plateNormal = normalize(cross(px,py));
      vec3 gravityFlow = vec3(0.,1.,0.);
      vec3 along = gravityFlow - plateNormal*dot(plateNormal,gravityFlow);
      float run = max(0.,time-181.);
      vec3 liquid = cell - vec3(.014,.053,.008)*min(run,58.);
      liquid += .24*warp + .09*strike*along;
      vec3 swirls = texture(turbulence,liquid*.52).rgb;
      float channel = cracks(cell*.82+.19*(swirls-.5));
      float current = texture(turbulence,liquid*.96).g;
      float bank = .007+.025*grain.r+.048*strike+.028*pooling;
      float rivulet = cracks(cell*1.52+.33*swirls);
      float opened = 1.-smoothstep(.012,.039,rivulet);
      float seamHeat = 1.-smoothstep(bank*.43,bank+.048,channel);
      float pool = smoothstep(.74,.94,swirls.r+.14*grain.b+.14*current);
      float breach = smoothstep(.44,.81,grain.r+.19*warp.b+.26*current);
      float bright = max(seamHeat*(.17+.83*breach),pool*.86);
      bright = max(bright,opened*strike*(.32+.68*breach)*.87);
      bright *= .49+.54*strike+.43*contactHeat;
      bright *= (.75+.48*current)*(1.-.83*cooling);
      float sides = .43+.57*smoothstep(-.59,.65,dot(plateNormal,vec3(.73,.28,-.45)));
      float fresh = max(.67*strike,sides);
      float crust = smoothstep(.16,.58,bright);
      float split = smoothstep(183.,185.,time);
      float channelHeat = max(seamHeat,opened)*smoothstep(.34,.77,breach);
      float brightSeam = channelHeat*(.59+.57*current)*split;
      bright += .38*brightSeam;
      vec3 lava = mix(vec3(.23,.014,.004),vec3(.96,.089,.012),smoothstep(.03,.51,bright));
      lava = mix(lava,vec3(1.,.49,.055),smoothstep(.52,1.15,bright));
      lava = mix(lava,vec3(1.,.91,.5),smoothstep(1.07,1.55,bright));
      // Dark crust against the incandescent launch jet. The backlight
      // picks out cracks as the softer rind boils away.
      float backlit=1.-smoothstep(116.,145.,time);
      c *= (1.-.35*strike)*(1.-.48*backlit);
      c = mix(c,lava,crust*fresh*(.58+.42*strike));
      c = mix(c,vec3(1.,.75,.19),smoothstep(.38,1.01,brightSeam));
      c += vec3(.33,.043,.009)*exp(-channel*7.)*(.21+.79*strike)*(1.-cooling);
      // A second, recessed lip follows the native fracture field.
      // Thermal cracks widen at junctions but break at the cold islands.
      // The shutter integrates the hot plates in the rotating rock frame.
      float activeHeat = smoothstep(111.,121.,time)*(1.-smoothstep(176.,181.,time));
      float fault = min(channel+.027,fissure+.014*warp.r);
      float rimHeat = smoothstep(.32,.74,.48*grain.g+.38*swirls.r+.21*current+.13*warp.r);
      float widthHot = .028+.061*rimHeat+.09*scale;
      float splitEdge = 1.-smoothstep(.022,widthHot+.051,fault);
      float coreHeat = (1.-smoothstep(.017,widthHot,fault))*rimHeat;
      float seam = splitEdge*(.34+.66*rimHeat);
      float rindHeat = activeHeat*(1.03-.46*speed)*(.54+.46*breach);
      c *= 1.-activeHeat*.35*(1.-seam)*(1.-crest);
      c += rindHeat*(vec3(1.32,.057,.019)*seam+vec3(.89,.24,.069)*coreHeat);
      c += vec3(.47,.047,.012)*rindHeat*exp(-8.5*fault);
      float gloss = pow(max(0.,dot(plateNormal,normalize(eye+sun))),16.);
      c += vec3(.49,.21,.09)*gloss*(.24+.76*swirls.g)*(.4+.6*strike);
      c += vec3(.34,.063,.009)*contactHeat*pow(1.-max(0.,dot(eye,plateNormal)),2.);
`;
