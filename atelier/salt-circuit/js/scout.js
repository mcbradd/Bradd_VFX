import {studio, Loader, Mesh, Plane, Material, Texture, linear} from './view.js?v=scout1'
import {ground, visibility} from '../../../studies/principles/atelier-scout.mjs?v=1'

export function model() {
  const view = studio(document.querySelector('#viewer'), 'Survey robot', 1.34)
  const cache = new Map()
  const loader = new Loader()
  let current, wire = false, generation = 0

  function prepare(scene) {
    let vertices
    scene.traverse(mesh => {
      if (!mesh.isMesh) return
      // Both reconstructions use a single mesh at the origin.
      vertices = mesh.geometry.attributes.position.array
      for (const map of [mesh.material.map, mesh.material.roughnessMap]) {
        if (map) map.anisotropy = 4
      }
    })
    const {data, size, span, floor} = ground(vertices, view.light.position)
    const map = new Texture(data, size, size)
    map.magFilter = map.minFilter = linear
    map.needsUpdate = true
    const plane = new Mesh(new Plane(span, span), new Material({
      map, transparent: true, depthWrite: false, toneMapped: false
    }))
    plane.onBeforeRender = (_, __, camera) => {
      plane.material.opacity = visibility(wire, camera.position.y, floor)
    }
    plane.rotation.x = -Math.PI / 2
    plane.position.y = floor
    return {scene, plane}
  }

  function paint() {
    if (!current) return
    current.scene.traverse(mesh => {
      if (mesh.isMesh && mesh.material.wireframe !== wire) {
        mesh.material.wireframe = wire
        mesh.material.needsUpdate = true
      }
    })
    current.plane.visible = !wire
    // Preserve the neutral inspection settings when comparing topology.
    view.light.intensity = wire ? 2.1 : 2.65
    view.scene.environmentIntensity = wire ? .72 : .62
    view.paint()
  }

  return {
    async load(name) {
      const token = ++generation
      if (!cache.has(name)) {
        cache.set(name, loader.loadAsync('media/' + name + '.glb')
          .then(asset => prepare(asset.scene))
          .catch(error => {
            cache.delete(name)
            throw error
          }))
      }
      const entry = await cache.get(name)
      if (generation !== token) return
      current = entry
      view.group.clear()
      view.group.add(entry.scene, entry.plane)
      paint()
    },
    wire(on) {
      wire = on
      paint()
    },
    reset: view.reset
  }
}
