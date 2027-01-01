export function randomSequence(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// Periodic, trilinear noise. The three channels carry independent scales.
export function noiseVolume() {
  const random = randomSequence(73);
  const data = new Uint8Array(64**3*4);
  for (let channel=0; channel<3; channel++) {
    const volume = new Float32Array(64**3);
    // Interpolate X, Y and Z in that order. Accumulate into the
    // original float32 volume between octaves so the upload stays exact.
    for (let n=4; n<=64; n*=2) {
      const weight = (.57**Math.log2(n/4)) * .46;
      if (n===64) {
        // Samples lie exactly on the final lattice. Consume the same
        // random numbers, including the lattice's float32 rounding.
        for (let i=0; i<volume.length; i++) volume[i]+=weight*Math.fround(random());
        continue;
      }
      const lattice = new Float32Array(n**3);
      for (let i=0; i<lattice.length; i++) lattice[i]=random();
      const step = 64/n;
      const mix = (a,b,t) => a+(b-a)*t;
      let index=0;
      for (let z=0; z<64; z++) for (let y=0; y<64; y++) {
        const v=Math.floor(y/step), w=Math.floor(z/step);
        const b=y%step/step, c=z%step/step;
        const p=n*(v+n*w), q=n*((v+1)%n+n*w);
        const r=n*(v+n*((w+1)%n)), s=n*((v+1)%n+n*((w+1)%n));
        for (let u=0; u<n; u++) {
          // Consecutive samples share all eight corners.
          const next=(u+1)%n;
          const p0=lattice[p+u], p1=lattice[p+next];
          const q0=lattice[q+u], q1=lattice[q+next];
          const r0=lattice[r+u], r1=lattice[r+next];
          const s0=lattice[s+u], s1=lattice[s+next];
          for (let x=0; x<step; x++) {
            const a=x/step;
            const near=mix(mix(p0,p1,a),mix(q0,q1,a),b);
            const far=mix(mix(r0,r1,a),mix(s0,s1,a),b);
            volume[index++]+=weight*mix(near,far,c);
          }
        }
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
