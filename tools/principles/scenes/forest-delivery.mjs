import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import * as T from '../../../studies/realtime/vendor/three.module.js'
import { createCapturedFilm } from '../../../studies/realtime/capture/film.js?v=27010101'
import { createFilm } from '../../../studies/realtime/scenes/forest-delivery.js'
import { barkLight, rainImpact } from '../../../studies/principles/forest-delivery.mjs'

// Exercise the live rig and the actual sculpted mesh on the CPU. Only the
// image loader is replaced. The capture and renderer use the same Three.js.
async function loadFilms() {
  const original = { Image: globalThis.Image, fetch: globalThis.fetch, load: T.TextureLoader.prototype.loadAsync }
  const context = {
    THREE: T,
    assetURL: path => new URL('../../../studies/realtime/' + path, import.meta.url).href
  }
  globalThis.Image = class {
    naturalWidth = 512
    naturalHeight = 512
    async decode() {}
  }
  globalThis.fetch = async url => new Response(await readFile(new URL(url)))
  T.TextureLoader.prototype.loadAsync = async () => new T.Texture(new Image())
  try {
    const film = await createFilm(context)
    const base = await createCapturedFilm(context, 'forest-delivery', [20, 90, 180])
    return { film, base }
  } finally {
    if (original.Image === undefined) delete globalThis.Image
    else globalThis.Image = original.Image
    globalThis.fetch = original.fetch
    T.TextureLoader.prototype.loadAsync = original.load
  }
}

function contact(film, base) {
  const inspect = (scene, name) => scene.getObjectByName(name)
  const pair = (scene, name) => scene.children.find(o => o.isGroup && o.visible)
    .children.filter(child => child.name === name)
  let rootError = 0, lengthError = 0, reach = 0, releaseError = 0
  for (const frame of [160, 180, 209, 220, 225, 237, 209, 209]) {
    const pose = { frame, shot: 2, pass: 'final', intensity: 1 }
    film.update(pose)
    base.update(pose)
    const eyes = pair(film.scene, 'Snail eye')
    const stalks = pair(film.scene, 'Snail feeler')
    const initial = pair(base.scene, 'Snail eye')
    const originalStalks = pair(base.scene, 'Snail feeler')
    const fruit = inspect(film.scene, 'near-berry flesh').parent
    const originalFruit = inspect(base.scene, 'near-berry flesh').parent
    assert.deepEqual(fruit.position.toArray(), originalFruit.position.toArray())
    assert.equal(eyes.length, 2)
    eyes.forEach((eye, i) => {
      const source = initial[i].position
      const root = originalStalks[i].position.clone().multiplyScalar(2).sub(source)
      const movedRoot = stalks[i].position.clone().multiplyScalar(2).sub(eye.position)
      rootError = Math.max(rootError, movedRoot.distanceTo(root))
      lengthError = Math.max(lengthError, Math.abs(eye.position.distanceTo(root) - source.distanceTo(root)))
      const delta = eye.position.distanceTo(source)
      if (frame === 209) {
        reach = Math.max(reach, delta)
        assert.ok(eye.position.distanceTo(fruit.position) < source.distanceTo(fruit.position))
      }
      if (frame === 237) releaseError = Math.max(releaseError, delta)
    })
  }
  return { root_error: rootError, length_error: lengthError, tip_reach: reach, release_error: releaseError }
}

function rain(film) {
  const update = (time, intensity = 1, pass = 'final') =>
    film.update({ frame: 80 + time * 16, shot: 1, intensity, pass })
  update(1.01)
  const group = film.scene.children.find(o => o.isGroup && o.visible)
  const log = group.getObjectByName('moss-covered-log')
  const rain = film.scene.getObjectByName('Rain on the log')
  const shader = {
    uniforms: {},
    vertexShader: T.ShaderLib.physical.vertexShader,
    fragmentShader: T.ShaderLib.physical.fragmentShader
  }
  log.material.onBeforeCompile(shader)
  assert.match(shader.fragmentShader, /outgoingLight \*= 1\. - \.24 \* damp/)
  assert.match(shader.fragmentShader, /wetGain\[k\]/)
  const patches = shader.uniforms.wetBark.value
  const gains = shader.uniforms.wetGain.value
  const sun = shader.uniforms.wetSun.value
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0))
  const first = patches[0]
  ray.ray.origin.set(first.x, 1.65, first.y)
  const surface = ray.intersectObject(log)[0]
  const hit = rainImpact(1.01, 0, 1, surface.point)
  const landingError = new T.Vector3(hit.x, hit.y, hit.z).distanceTo(surface.point)
  const capture = () => Array.from(rain.instanceMatrix.array.slice(0, rain.count * 16))
  update(1.11)
  const spray = capture()
  const peak = spray[13] - surface.point.y
  update(1.41)
  const wetness = first.w
  const facing = gains[0]
  assert.ok(Math.abs(facing - barkLight(wetness, surface.face.normal.dot(sun))) < 1e-8)
  const radii = patches.map(p => p.z)
  update(1.11, 0)
  const silent = rain.visible ? rain.count : 0
  const dry = first.w
  const dryGain = gains[0]
  update(3.9, 2)
  update(1.11)
  assert.equal(rain.visible, true)
  assert.deepEqual(capture(), spray)
  update(1.41)
  const repeats = patches.map((p, i) => Math.abs(p.z - radii[i]))
  update(1.11, 1, 'clay')
  assert.equal(rain.visible, false)
  update(1.11, 1, 'effects')
  assert.equal(rain.visible, true)
  const after = rainImpact(1.24, 0, 1, surface.point)
  return {
    water: { landing_error: landingError, residual_wetness: wetness, dry_wetness: dry },
    lighting: { facing_gain: facing, turned_gain: barkLight(wetness, .15), dry_gain: dryGain },
    effects: { spray_peak: peak, spray_end: after.bounce + after.spray,
      seek_error: Math.max(...capture().map((v, i) => Math.abs(v - spray[i]))), silent_spray: silent },
    detail: { radius_spread: Math.max(...radii) - Math.min(...radii), radius_repeat_error: Math.max(...repeats) }
  }
}

export async function measure() {
  const { film, base } = await loadFilms()
  try {
    return { ...rain(film), contact: contact(film, base) }
  } finally {
    film.dispose()
    base.dispose()
  }
}
