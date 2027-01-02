import { createCapturedFilm } from '../capture/film.js?v=27010101'
import { woodlandWeather } from '../capture/woodland-weather.js'
import { barkLight, followFruit, rainImpact } from '../../principles/forest-delivery.mjs?v=178929337977801'

// Rain reaches the exposed front of the log. Raycast the sculpted surface once
// after the capture loader has reshaped the silhouette and seated the moss.
function logRain(T, scene, log) {
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0))
  const positions = [
    [-1.62, -4.18], [-1.25, -3.96], [-.89, -4.1], [-.6, -3.94],
    [.46, -4.08], [.92, -4.04], [1.22, -4.27], [1.67, -3.98]
  ]
  const sites = positions.map(([x, z]) => {
    ray.ray.origin.set(x, 1.65, z)
    const hit = ray.intersectObject(log)[0]
    if (!hit) throw Error('Rain missed the forest log')
    return { point: hit.point, normal: hit.face.normal.clone() }
  })
  const film = log.material
  const base = film.onBeforeCompile
  const cacheKey = film.customProgramCacheKey()
  const patches = sites.map(() => new T.Vector4())
  const gain = sites.map(() => 0)
  const sun = new T.Vector3()
  film.customProgramCacheKey = () => cacheKey + '-rain'
  film.onBeforeCompile = (shader, renderer) => {
    base(shader, renderer)
    shader.uniforms.wetBark = { value: patches }
    shader.uniforms.wetGain = { value: gain }
    shader.uniforms.wetSun = { value: sun }
    shader.fragmentShader = `
      uniform vec4 wetBark[${sites.length}];
      uniform float wetGain[${sites.length}];
      uniform vec3 wetSun;
    ` + shader.fragmentShader.replace('#include <opaque_fragment>', `
      // The wet edge follows the bark's own position and viewing direction.
      if (grovePoint.z > -4.55 && abs(grovePoint.x) < 1.9) {
        float damp = 0.;
        float glint = 0.;
        for (int k = 0; k < ${sites.length}; k++) {
          vec4 wet = wetBark[k];
          vec2 delta = (grovePoint.xz - wet.xy) / max(wet.z, .001);
          float coverage = 1. - smoothstep(.23, 1., dot(delta, delta));
          damp = max(damp, coverage * wet.w);
          glint = max(glint, coverage * wetGain[k]);
        }
        vec3 eye = normalize(cameraPosition - grovePoint);
        vec3 halfRay = normalize(eye + wetSun);
        vec3 ridge = inverseTransformDirection(normal, viewMatrix);
        float reflection = pow(max(0., dot(ridge, halfRay)), 12.);
        outgoingLight *= 1. - .24 * damp;
        outgoingLight += vec3(.38, .61, .88) * glint * (.24 + .76 * reflection);
      }
      #include <opaque_fragment>
    `)
  }
  const geometry = new T.SphereGeometry(1, 6, 4)
  const paint = new T.MeshPhysicalMaterial({
    color: 0x93bfea, roughness: .19, transparent: true, depthWrite: false
  })
  const mist = new T.InstancedMesh(geometry, paint, sites.length * 4)
  mist.name = 'Rain on the log'
  mist.frustumCulled = false
  mist.visible = false
  scene.add(mist)
  const drop = new T.Object3D()
  const up = new T.Vector3(0, 1, 0)
  return {
    update({ shot, localTime, pass, light = 0 }, amount) {
      mist.visible = shot === 1 && amount > 0 && (pass === 'final' || pass === 'effects')
      if (shot !== 1) return
      sun.set(-.33, .59, .74).normalize().applyAxisAngle(up, light)
      paint.emissive.setHex(pass === 'effects' ? 0x90cbff : 0x1d3f62)
      paint.opacity = Math.min(1, amount) * (pass === 'effects' ? .94 : .76)
      let count = 0
      sites.forEach(({ point, normal }, index) => {
        const hit = rainImpact(localTime, index, amount, point)
        patches[index].set(point.x, point.z, hit.radius, hit.wetness)
        gain[index] = barkLight(hit.wetness, normal.dot(sun))
        if (!mist.visible) return
        if (hit.falling) {
          drop.position.set(hit.x, hit.y, hit.z)
          drop.rotation.z = -.048
          drop.scale.set(.005, .012 + .039 * Math.min(1, hit.y - point.y), .005)
          drop.updateMatrix()
          mist.setMatrixAt(count++, drop.matrix)
        } else if (hit.spray > 0) {
          for (let n = 0; n < 4; n++) {
            const azimuth = index * 2.4 + n * Math.PI / 2
            const distance = hit.age * (.34 + .09 * n)
            const size = .006 * Math.sqrt(hit.spray)
            drop.position.set(point.x + Math.cos(azimuth) * distance,
              point.y + hit.bounce, point.z + Math.sin(azimuth) * distance)
            drop.rotation.z = 0
            drop.scale.set(size, size * 1.3, size)
            drop.updateMatrix()
            mist.setMatrixAt(count++, drop.matrix)
          }
        }
      })
      mist.count = count
      mist.instanceMatrix.needsUpdate = true
    },
    dispose() {
      scene.remove(mist)
      mist.dispose()
      geometry.dispose()
      paint.dispose()
    }
  }
}

function watchDelivery(T, root) {
  const fruit = root.getObjectByName('near-berry flesh').parent
  const actors = name => root.children.filter(child => child.name === name)
  const stalks = actors('Snail feeler')
  const pupils = actors('Snail pupil')
  const eyes = actors('Snail eye')
  const up = new T.Vector3(0, 1, 0)
  const direction = new T.Vector3()
  const pupilAim = new T.Vector3()
  const forward = new T.Vector3(0, 0, 1)
  let previous
  return frame => {
    // Captured poses are cached by frame. A second pass must use the same
    // result without accumulating the bend on the already deformed mesh.
    if (frame === previous) return
    previous = frame
    eyes.forEach((eye, i) => {
      const stalk = stalks[i]
      const pupil = pupils[i]
      const root = stalk.position.clone().multiplyScalar(2).sub(eye.position)
      const pose = followFruit(frame, root.toArray(), eye.position.toArray(), fruit.position.toArray())
      if (!pose.look) return
      pupilAim.subVectors(pupil.position, eye.position)
      eye.position.fromArray(pose.end)
      stalk.position.fromArray(pose.center)
      stalk.quaternion.setFromUnitVectors(up, direction.subVectors(eye.position, root).normalize())
      // Keep the pupil on the globe while it follows the descending fruit.
      direction.subVectors(fruit.position, eye.position).normalize()
      direction.multiply(eye.scale).multiplyScalar(.94)
      pupilAim.lerp(direction, .35 * pose.look)
      pupil.position.copy(eye.position).add(pupilAim)
      pupil.quaternion.setFromUnitVectors(forward, pupilAim.normalize())
    })
  }
}

export async function createFilm(context) {
  const film = await createCapturedFilm(context, 'forest-delivery', [20, 90, 180])
  const { THREE: T } = context
  const weather = woodlandWeather(T, film.scene)
  const shots = film.scene.children.filter(child => child.isGroup)
  const rain = logRain(T, film.scene, shots[1].getObjectByName('moss-covered-log'))
  const gaze = watchDelivery(T, shots[2])
  return {
    ...film,
    handlesIntensity: true,
    update(pose) {
      const frame = pose.presentationFrame ?? pose.frame
      const sample = { ...pose, frame, localTime: (frame - pose.shot * 80) / 16 }
      const amount = Math.max(0, Math.min(2, pose.intensity ?? 1))
      film.update(sample)
      weather.update(sample, amount)
      rain.update(sample, amount)
      if (pose.shot === 2) gaze(frame)
    },
    dispose() { rain.dispose(); weather.dispose(); film.dispose() }
  }
}
