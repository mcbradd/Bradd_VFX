/** Tracking lens for the rover. Reconstruct visible points from the dust
 * occlusion depth, then project wheel travel during the shutter interval.
 * Only the beauty pass receives lens filtering. */
export function trackingLens(T, renderer) {
  const size = renderer.getDrawingBufferSize(new T.Vector2())
  const image = new T.FramebufferTexture(size.x, size.y)
  image.format = T.RGBFormat
  image.internalFormat = 'RGB8'
  image.minFilter = image.magFilter = T.LinearFilter
  const scene = new T.Scene(), camera = new T.Camera()
  const geometry = new T.PlaneGeometry(2, 2)
  const matrices = () => Array.from({length:4}, () => new T.Matrix4())
  const uniforms = {
    image: {value: image}, depthMap: {value:null},
    filmToAxle: {value:matrices()}, axleToFilm: {value:matrices()},
    radius: {value:new T.Vector4()}, focus: {value:0},
    inverseLens: {value:new T.Matrix4()}, size: {value:size}
  }
  const material = new T.ShaderMaterial({
    uniforms, depthTest:false, depthWrite:false, toneMapped:false,
    vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`
      uniform sampler2D image,depthMap;
      uniform mat4 filmToAxle[4],axleToFilm[4],inverseLens;
      uniform vec4 radius;
      uniform vec2 size;
      uniform float focus;
      void main(){
        vec2 uv=gl_FragCoord.xy/size;
        vec4 clip=vec4(uv*2.-1.,texture2D(depthMap,uv).r*2.-1.,1.);
        vec4 eye=inverseLens*clip;
        float invDistance=-eye.w/eye.z;
        // Short optical footprint at focus with increasing defocus on the near salt.
        float spread=clamp(42.*abs(invDistance-focus)-.28,0.,2.1);
        vec2 x=vec2(1.+spread,0.)/size, y=vec2(0.,1.+spread)/size;
        vec3 base=texture2D(image,uv).rgb;
        vec3 taps=texture2D(image,uv+x).rgb+texture2D(image,uv-x).rgb+
                  texture2D(image,uv+y).rgb+texture2D(image,uv-y).rgb;
        vec3 result=mix(base,taps*.25,.44+.13*spread);
        for(int j=0;j<4;j++){
          vec4 local=filmToAxle[j]*clip;
          vec3 p=local.xyz/local.w;
          float r=length(p.yz);
          if(abs(p.x)>.25 || r>radius[j]+.028)continue;
          // 16 Hz source take, half-frame exposure. Tangent velocity is
          // perpendicular to the rolling radius in the steering frame.
          vec3 tangent=vec3(0.,-p.z,p.y)*(.5*1.59/16.)/radius[j];
          vec4 end=axleToFilm[j]*vec4(p+tangent,1.);
          vec2 streak=(end.xy/end.w-clip.xy)*.5;
          vec3 integrated=vec3(0.);
          for(int k=-4;k<=4;k++)
            integrated+=texture2D(image,uv+streak*(float(k)/9.)).rgb;
          result=mix(result,integrated/9.,.87*smoothstep(.06,.29,r));
          break;
        }
        // Single shot grade. Warm bounced light in the blacks, a gentler
        // shoulder on saturated orange and neutral highlights in salt spray.
        float toe=1.-smoothstep(.15,.41,max(result.g,result.r));
        float orange=smoothstep(.15,.39,result.r-result.g)*smoothstep(.45,.84,result.r);
        float salt=smoothstep(.76,.9,result.r)*smoothstep(.52,.77,result.g)
                  *(1.-smoothstep(.04,.19,result.g-result.b))*smoothstep(.025,.085,result.r-result.b);
        result+=toe*vec3(.037,.020,0.)+orange*vec3(.016,.053,.052)-salt*vec3(.057,.024,0.);
        gl_FragColor=vec4(result,1.);
      }`
  })
  const plane=new T.Mesh(geometry,material)
  plane.frustumCulled=false
  scene.add(plane)
  const project=new T.Matrix4(), pivot=new T.Vector3()
  return {
    expose({camera: eye,wheels,depthPass,orbitTarget}) {
      uniforms.depthMap.value=depthPass.depthTexture
      uniforms.inverseLens.value.copy(eye.projectionMatrixInverse)
      uniforms.focus.value=1/Math.max(.1,-pivot.copy(orbitTarget).applyMatrix4(eye.matrixWorldInverse).z)
      project.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse)
      for(const [i,{steer,radius}] of wheels.entries()){
        const matrix=uniforms.axleToFilm.value[i]
        matrix.multiplyMatrices(project,steer.matrixWorld)
        uniforms.filmToAxle.value[i].copy(matrix).invert()
        uniforms.radius.value.setComponent(i,radius)
      }
      renderer.copyFramebufferToTexture(image)
      renderer.render(scene,camera)
    },
    dispose(){
      image.dispose()
      material.dispose()
      geometry.dispose()
    }
  }
}
