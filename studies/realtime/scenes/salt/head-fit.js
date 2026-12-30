// Shared between the player and the independent visor clearance test.
export function fitHead(T,skull,scale,hair){
  // Fit the eye line inside the pressure ring, with the skull turned within the coif.
  skull.scale.setScalar(scale*1.17)
  skull.rotation.set(-.034,.252,-.015,'YXZ')
  const eyeLine=new T.Vector3(.010,.145,.207)
  skull.position.addScaledVector(new T.Vector3(.013,.134,.183),scale)
    .sub(eyeLine.applyEuler(skull.rotation).multiplyScalar(skull.scale.x))
  // Compress tied hair into the liner while leaving the bare head asset intact.
  for(let i=0;i<hair.count;i++){
    const y=hair.getY(i),z=hair.getZ(i)
    const tied=T.MathUtils.smoothstep(y,.166,.285)*(1-T.MathUtils.smoothstep(z,.055,.162))
    hair.setXYZ(i,hair.getX(i),y-.026*tied,z+.092*tied)
  }
  hair.needsUpdate=true
}
