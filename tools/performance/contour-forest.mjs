// CPU-only comparison with the audited release. Use the same vendor and
// assets in both passes. Stub raster inputs and never create a WebGL context.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import * as core from '../../studies/realtime/vendor/three.core.js'

const base = new URL('../../studies/realtime/', import.meta.url)
const revision = process.argv[2] || 'a2ef5b7'
const assetURL = path => new URL(path, base)
globalThis.fetch = async url => new Response(await readFile(new URL(url)))
globalThis.Image = class {
  naturalWidth = 512
  naturalHeight = 512
  async decode() {}
}
globalThis.document = {
  createElement() {
    return {getContext: () => ({
      drawImage() {},
      getImageData: () => ({width: 2, height: 2, data: new Uint8Array(16)})
    })}
  }
}
class TextureLoader {
  async loadAsync() {
    return new core.Texture({width: 1, height: 1})
  }
}
const THREE = {...core, TextureLoader}

async function original(path) {
  const source = execFileSync('git', ['show', revision + ':studies/realtime/' + path], {encoding: 'utf8'})
  const module = source.replace(/from '(\.\.?\/[^']+)'/g, (_, file) =>
    "from '" + new URL(file, assetURL(path)).href + "'")
  return 'data:text/javascript;base64,' + Buffer.from(module).toString('base64')
}

async function load(slug, child, previous) {
  const path = 'scenes/' + slug + '.js'
  if (!previous) return import(assetURL(path))
  const source = execFileSync('git', ['show', revision + ':studies/realtime/' + path], {encoding: 'utf8'})
  const oldChild = await original(child)
  const module = source.replace(/from '(\.\.?\/[^']+)'/g, (_, file) => {
    const url = new URL(file, assetURL(path))
    return "from '" + (url.pathname.endsWith(child) ? oldChild : url.href) + "'"
  })
  return import('data:text/javascript;base64,' + Buffer.from(module).toString('base64'))
}

async function run(slug, child, previous) {
  const module = await load(slug, child, previous)
  const renderer = {shadowMap: {}, render() {}}
  const start = performance.now()
  const film = await module.createFilm({THREE, renderer, assetURL})
  await film.ready
  const elapsed = performance.now() - start
  const hash = createHash('sha256')
  const hidden = []
  film.scene.traverse(object => {
    const geometry = object.geometry
    if (!geometry) return
    if (!object.visible && !geometry.attributes.normal) hidden.push(object.name)
    for (const [name, attribute] of Object.entries(geometry.attributes)) {
      if (name === 'normal' && !object.visible) continue
      hash.update(attribute.array)
    }
    if (geometry.index) hash.update(geometry.index.array)
  })
  const frameTimes = []
  for (const frame of [0, 39.5, 79, 80, 99.5, 120, 136, 159, 160, 183.5, 220, 239, 180, 88, 0]) {
    const view = {frame, shot: Math.floor(frame/80), pass: 'final'}
    const tick = performance.now()
    film.update(view)
    frameTimes.push(performance.now() - tick)
    film.scene.updateMatrixWorld(true)
    film.scene.traverseVisible(object => {
      hash.update(JSON.stringify(object.matrixWorld.elements))
      const geometry = object.geometry
      if (!geometry) return
      for (const attribute of Object.values(geometry.attributes)) {
        if (attribute.version) hash.update(attribute.array)
      }
      if (object.isSkinnedMesh) {
        const point = new THREE.Vector3()
        for (const i of [0, Math.floor(geometry.attributes.position.count / 2)]) {
          object.getVertexPosition(i, point)
          hash.update(JSON.stringify(point.toArray()))
        }
      }
    })
  }
  if (slug === 'contour' && !previous) {
    const sun = film.scene.children.find(object => object.isDirectionalLight)
    for (const [frame, pass, light, expected] of [
      [0,'clay',0,true], [20,'clay',0,false], [31,'clay',1,true],
      [40,'final',1,true], [41,'final',1,true], [80,'clay',1,true], [81,'clay',1,true]
    ]) {
      const view = {frame, shot: Math.floor(frame/80), pass, light}
      film.update(view)
      film.render(view)
      assert.equal(sun.shadow.needsUpdate, expected)
    }
  }
  film.dispose()
  console.log(slug, previous ? 'baseline' : 'candidate', 'CPU build ms', elapsed.toFixed(1),
    '15 updates ms', frameTimes.reduce((a,b) => a+b).toFixed(1))
  return {hash: hash.digest('hex'), hidden}
}

for (const [slug, child] of [['contour','scenes/contour/palm.js'], ['forest-delivery','capture/film.js']]) {
  const before = await run(slug, child, true)
  const after = await run(slug, child, false)
  assert.equal(after.hash, before.hash, slug + ' geometry or animation changed')
  if (slug === 'forest-delivery') {
    assert.deepEqual(after.hidden.sort(), [
      'berry','berry-calyx','ground-berry','ground-berry-calyx','near-berry','near-berry-calyx','snail'
    ])
  }
  console.log(slug, 'matched geometry and poses', after.hash)
}
