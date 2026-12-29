import * as THREE from 'three'

// Compose after each scene's own optics, reflection and display conversion.
// A scissor on the scene itself can crop off-screen reflection or blur passes.
export function compositor(renderer, slug, {width, height, frames, fps}) {
  const scene = new THREE.Scene()
  const camera = new THREE.Camera()
  const geometry = new THREE.PlaneGeometry(2, 2)
  const fade = new THREE.MeshBasicMaterial({
    color: 0, transparent: true, depthTest: false, depthWrite: false, toneMapped: false
  })
  const clay = new THREE.FramebufferTexture(width, height)
  // The opaque WebGL drawing buffer has no alpha channel to copy.
  clay.format = THREE.RGBFormat
  clay.internalFormat = 'RGB8'
  const wipe = new THREE.ShaderMaterial({
    uniforms: {clay: {value: clay}, beauty: {value: clay}, cached: {value: false}, boundary: {value: 0}},
    depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `
      uniform sampler2D clay, beauty;
      uniform bool cached;
      uniform float boundary;
      void main() {
        ivec2 pixel = ivec2(gl_FragCoord.xy);
        if (gl_FragCoord.x < boundary) gl_FragColor = texelFetch(clay, pixel, 0);
        else if (cached) gl_FragColor = texelFetch(beauty, pixel, 0);
        else discard;
      }`
  })
  const plane = new THREE.Mesh(geometry, fade)
  plane.frustumCulled = false
  scene.add(plane)

  function overlay(material) {
    plane.material = material
    const clear = renderer.autoClear
    renderer.autoClear = false
    try { renderer.render(scene, camera) }
    finally { renderer.autoClear = clear }
  }

  // The edit fades in display space, including on diagnostic captures.
  function finish(frame) {
    const level = slug === 'salt-circuit'
      ? Math.min(1, frame / (fps * .22), 18.55 - frame / fps)
      : Math.min(1, frame / 5, (frames - frame) / 14)
    if (level >= 1) return
    fade.opacity = 1 - Math.max(0, level)
    overlay(fade)
  }

  // One context and fixed projection size per compositor. The directed
  // camera and lens derive from the edit time plus the inspection orbit.
  let beauty, previous
  function releasePair() {
    previous = null
    wipe.uniforms.beauty.value = clay
    beauty?.dispose()
    beauty = null
  }

  return {
    draw(state, render, resuming = false) {
      const time = state.presentationFrame ?? state.frame
      const pausedSplit = state.pass === 'split' && state.playing === false && !resuming
      if (!pausedSplit && beauty) releasePair()
      if (state.pass !== 'split') {
        render(state.pass)
        finish(time)
        return false
      }
      const key = pausedSplit && [state.frame, time, !!state.continuous,
        state.yaw, state.pitch, state.light, state.intensity]
      const reused = !!previous && previous.every((value, i) => value === key[i])
      if (!reused) {
        previous = null
        render('clay')
        finish(time)
        renderer.copyFramebufferToTexture(clay)
        render('final')
        finish(time)
        if (pausedSplit) {
          if (!beauty) {
            beauty = new THREE.FramebufferTexture(width, height)
            beauty.format = THREE.RGBFormat
            beauty.internalFormat = 'RGB8'
            wipe.uniforms.beauty.value = beauty
          }
          renderer.copyFramebufferToTexture(beauty)
          previous = key
        }
      }
      wipe.uniforms.cached.value = pausedSplit
      wipe.uniforms.boundary.value = state.split * width
      overlay(wipe)
      return reused
    },
    dispose() {
      releasePair()
      clay.dispose()
      wipe.dispose()
      fade.dispose()
      geometry.dispose()
    }
  }
}
