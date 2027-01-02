import { Battlefield as Table } from './assets/battlefield-Ci3658nV.js?base=1'
import {
  d as Mesh, g as CanvasTexture, h as MeshBasicMaterial, i as PlaneGeometry
} from './assets/three-core-8MAJqH5l.js'
import {
  bandWidth, cardWidth, cardLength, contact, finishMap, reflection, tableTop, tableRoughness
} from '../studies/principles/game.mjs?v=1'

function texture(width, height, pixels) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  canvas.getContext('2d').putImageData(new ImageData(pixels, width, height), 0, 0)
  return new CanvasTexture(canvas)
}

function shadowTexture() {
  const size = 64
  const pixels = new Uint8ClampedArray(size * size * 4)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const edge = Math.min(x, size - x - 1, y, size - y - 1)
      const offset = (y * size + x) * 4
      pixels[offset + 1] = 255 * Math.min(1, edge / 5)
      pixels[offset + 3] = 255
    }
  }
  return texture(size, size, pixels)
}

function reflectedRing(scene) {
  for (const group of scene.children) {
    const ring = group.children[0]
    if (ring?.geometry?.type !== 'RingGeometry') continue
    const { x, z } = group.position
    const { color, opacity } = ring.material
    return reflection({ x, z, opacity, scale: ring.scale.x, color: [color.r, color.g, color.b] })
  }
  return reflection(null)
}

function illuminate(material, light) {
  material.onBeforeCompile = shader => {
    shader.uniforms.tableRing = light.ring
    shader.uniforms.tableEmission = light.color
    shader.vertexShader = 'varying vec2 tablePosition;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n tablePosition = (modelMatrix * vec4(position, 1.0)).xz;'
    )
    shader.fragmentShader = `varying vec2 tablePosition;
      uniform vec3 tableRing;
      uniform vec3 tableEmission;
    ` + shader.fragmentShader.replace('#include <emissivemap_fragment>', `
      #include <emissivemap_fragment>
      float band = (distance(tablePosition, tableRing.xy) - tableRing.z) / ${bandWidth};
      totalEmissiveRadiance += tableEmission * exp(-band * band);
    `)
  }
}

// Extend the generated board through its public export. The original renderer owns
// game state, camera fitting, reduced motion, card artwork and burst timing.
export class Battlefield extends Table {
  constructor(container) {
    super(container)
    const surface = this.tableLayers.find(layer => layer.material.map)
    if (!surface) return
    const lacquer = texture(256, 128, finishMap(256, 128))
    const shadow = shadowTexture()
    const plane = new PlaneGeometry(cardWidth, cardLength)
    const light = { ring: { value: [0, 0, 0] }, color: { value: [0, 0, 0] } }
    const footprints = new Map()
    surface.material.roughness = tableRoughness
    surface.material.roughnessMap = lacquer
    surface.material.needsUpdate = true
    illuminate(surface.material, light)
    this.textures.add(lacquer)
    this.textures.add(shadow)
    this.scene.onBeforeRender = () => {
      const ring = reflectedRing(this.scene)
      light.ring.value = [ring.x, ring.z, ring.radius]
      light.color.value = ring.color
      for (const [id, mesh] of footprints) {
        if (this.figures.has(id)) continue
        mesh.removeFromParent()
        mesh.material.dispose()
        footprints.delete(id)
      }
      for (const [id, figure] of this.figures) {
        let mesh = footprints.get(id)
        if (!mesh) {
          mesh = new Mesh(plane, new MeshBasicMaterial({
            color: 0x100900, alphaMap: shadow, transparent: true, depthWrite: false
          }))
          footprints.set(id, mesh)
          this.scene.add(mesh)
        }
        const shadowPose = contact(figure.body.position, figure.angle)
        mesh.position.set(shadowPose.x, tableTop + 0.002, shadowPose.z)
        mesh.rotation.set(-Math.PI / 2, 0, -shadowPose.angle)
        mesh.material.opacity = shadowPose.opacity
        mesh.scale.setScalar(shadowPose.spread)
      }
    }
    this.releaseLighting = () => {
      this.scene.onBeforeRender = () => {}
      for (const mesh of footprints.values()) {
        mesh.removeFromParent()
        mesh.material.dispose()
      }
      plane.dispose()
    }
  }

  dispose() {
    this.releaseLighting?.()
    super.dispose()
  }
}
