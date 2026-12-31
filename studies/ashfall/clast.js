import { impactPoint, panePoint, radius } from './flight-world.js?v=64504';

const planeNormal = panePoint.map((v,i)=>(impactPoint[i]-v)/radius);
const vector = values => 'vec3('+values.join(',')+')';

// The mesh lives in units of the intact core radius. Keep the collision
// path fixed and squeeze the material relative to the contact surfaces.
export const clastVertex = `
      vec3 paneNormal = normalize(${vector(planeNormal)});
      float rind = smoothstep(111.,119.,time)*(1.-smoothstep(156.,180.,time));
      float shed = smoothstep(181.,187.,time);
      float collapse = smoothstep(210.,226.,time);
      float secondHit = smoothstep(212.,214.,time);
      float firstHit = smoothstep(202.,203.,time)*(1.-smoothstep(203.,206.,time));
      float radius = 1.+.19*rind-.21*shed-.19*secondHit;
      vec3 lumps = textureLod(turbulence,sphere*.56,0.).rgb-.5;
      float soft = .37+.63*shed;
      p *= radius*(1.+soft*(.29*lumps.r+.16*lumps.b)+.08*rind*chips.r);
      p += rotation*lumps*(.035+.21*shed);
      // The lee side tears loose. Retain the resulting hollow as the
      // rest of the mass cools, with a wavering, softer lower edge.
      float tear = smoothstep(182.,186.,time);
      float hollow = smoothstep(.15,.86,dot(sphere,normalize(vec3(-.8,.65,.19))));
      float ripple = textureLod(turbulence,sphere*.97+vec3(.016*min(time,233.),.04,0.),0.).r-.5;
      p *= 1.+tear*(.31*lumps.r+.14*ripple-.34*hollow);
      p.y += tear*(.11*local.y+.12*lumps.g);

      // The contact face stays at the glass as the back of the rock
      // catches up. The tangent follows the incoming oblique strike.
      if(time >= 181. && time < 186.) {
        float press = 1.-smoothstep(182.,186.,time);
        float squash = .38+.62*smoothstep(181.,182.,time);
        float crush = press*squash;
        float travel = dot(location.xyz-anchor-${vector(impactPoint)},paneNormal)/location.w;
        float face = dot(local,paneNormal);
        vec3 tangent = p-paneNormal*dot(p,paneNormal);
        float rim = smoothstep(.1,.94,length(tangent));
        float tongues = textureLod(turbulence,local*1.19,0.).g-.5;
        float flare = 1.+crush*(.41+rim*(.22+1.07*tongues));
        tangent *= flare;
        tangent += vec3(-.31,.16,-.951)*crush*(.12+.13*rim);
        float depth = (1.+face)*(.97-.61*crush);
        depth *= 1.-.34*crush*rim;
        depth += .13*crush*rim*lumps.g;
        float offset = max(.004,depth)-1.-travel;
        float release = smoothstep(184.,186.,time);
        p = mix(tangent+paneNormal*offset,p,release);
      }
      if(time < 181.) {
        float gap = dot(location.xyz-anchor-${vector(panePoint)},paneNormal);
        p += paneNormal*max(0.,-.003-gap/location.w-dot(p,paneNormal));
      }

      // A low, broad foot replaces the rounded lower hemisphere. The
      // last bounce runs over a lip, then the mass flows around it.
      if(time >= 203.) {
        float settle = smoothstep(213.,233.,time);
        float flatten = .49*firstHit+.29*secondHit+.24*settle;
        float radiusXZ = 1.+.46*firstHit+.54*secondHit+.32*settle;
        float flowOut = smoothstep(-.6,.9,local.y);
        p.xz *= radiusXZ*(1.+flowOut*collapse*(.24+.37*lumps.g));
        p.y *= 1.-flatten;
        float support = 1.02-.1*secondHit;
        float foot = max(firstHit,secondHit);
        float sag = .15*flowOut*collapse*(1.+lumps.g);
        p.y += foot*(support-radius*(1.-flatten))+sag;
        p.y += foot*max(0.,local.y)*.17;
        p.y = min(p.y,1.05+.12*secondHit);
      }
`;

export const clastSurface = `
      // The dark plates part under pressure. Advection in the rock's
      // own space exposes fresh melt without sliding over the silhouette.
      float strike = smoothstep(181.,183.,time);
      float pooling = smoothstep(201.,218.,time);
      float cooling = smoothstep(224.,311.,time);
      float contactHeat = smoothstep(180.,182.,time)*exp(-.21*abs(time-182.))
                        +.83*exp(-.31*abs(time-203.))
                        +.59*exp(-.21*abs(time-213.));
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
      float split = smoothstep(183.,185.,time)*(1.-smoothstep(203.,218.,time));
      float channelHeat = max(seamHeat,opened)*smoothstep(.34,.77,breach);
      float brightSeam = channelHeat*(.59+.57*current)*split;
      bright += .38*brightSeam;
      vec3 lava = mix(vec3(.23,.014,.004),vec3(.96,.089,.012),smoothstep(.03,.51,bright));
      lava = mix(lava,vec3(1.,.49,.055),smoothstep(.52,1.15,bright));
      lava = mix(lava,vec3(1.,.91,.5),smoothstep(1.07,1.55,bright));
      c *= 1.-.35*strike;
      c = mix(c,lava,crust*fresh*(.58+.42*strike));
      c = mix(c,vec3(1.,.75,.19),smoothstep(.38,1.01,brightSeam));
      c += vec3(.33,.043,.009)*exp(-channel*7.)*(.21+.79*strike)*(1.-cooling);
      float gloss = pow(max(0.,dot(plateNormal,normalize(eye+sun))),16.);
      c += vec3(.49,.21,.09)*gloss*(.24+.76*swirls.g)*(.4+.6*strike);
      c += vec3(.34,.063,.009)*contactHeat*pow(1.-max(0.,dot(eye,plateNormal)),2.);
`;
