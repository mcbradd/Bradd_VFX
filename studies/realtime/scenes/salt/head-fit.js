export function fitHead(T,hair){
  // Compress tied hair into the liner while leaving the bare head asset intact.
  for(let i=0;i<hair.count;i++){
    const y=hair.getY(i),z=hair.getZ(i)
    const tied=T.MathUtils.smoothstep(y,.166,.285)*(1-T.MathUtils.smoothstep(z,.055,.162))
    hair.setXYZ(i,hair.getX(i),y-.026*tied-.022*(1-T.MathUtils.smoothstep(y,.049,.135)),z+.092*tied-.023*(1-T.MathUtils.smoothstep(y,.042,.107))-.006*Math.exp(-((y-.1)**2/.001)))
  }
  hair.needsUpdate=true
}
