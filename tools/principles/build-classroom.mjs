// Run from Pages with a CreativeDirection checkout as the first argument.
// Vite transforms the source in memory and writes only the classroom bundle.
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { resolve, basename, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createHash } from 'node:crypto'

const pages = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const sourceRoot = resolve(process.argv[2] || '../CreativeDirection')
const require = createRequire(resolve(sourceRoot, 'package.json'))
const { build } = await import(pathToFileURL(require.resolve('vite')).href)
const { default: react } = await import(pathToFileURL(require.resolve('@vitejs/plugin-react')).href)
const runtime = readFileSync(resolve(pages, 'studies/principles/classroom.mjs'))
const revision = createHash('sha256').update(runtime).digest('hex').slice(0, 12)
const sceneModule = '/Bradd_VFX/studies/principles/classroom.mjs?v=' + revision

function patch(source, first, last, replacement) {
  const start = source.indexOf(first)
  const end = source.indexOf(last, start + first.length)
  if (start < 0 || end < 0 || source.indexOf(first, start + 1) >= 0)
    throw Error('Review the upstream classroom source before rebuilding ' + first)
  return source.slice(0, start) + replacement + source.slice(end)
}

function integrate(source) {
  source = 'import { lightModes, fixtures, dustAt, floorPixels } from "' + sceneModule + '"\n' + source
  source = patch(source, '  const floorTexture =', '  box(10.5,', `  const floorTexture = canvasTexture(1024, 1024, c => {
    c.putImageData(new ImageData(floorPixels(), 1024, 1024), 0, 0)
  })
`)
  source = patch(source, '  const dustPositions =', '  const hemi =', `  const dustGeo = new THREE.BufferGeometry()
  const positions = new THREE.BufferAttribute(new Float32Array(72 * 3), 3)
  const colors = new THREE.BufferAttribute(new Float32Array(72 * 4), 4)
  dustGeo.setAttribute("position", positions)
  dustGeo.setAttribute("color", colors)
  const dustMat = new THREE.PointsMaterial({
    color: 0xffffff, vertexColors: true, size: 0.025, transparent: true, depthWrite: false
  })
  materials.push(dustMat)
  const dust = new THREE.Points(dustGeo, dustMat)
  // The particles stay within the room. Their bounding volume is fixed.
  dustGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 2, 0), 7)
  world.add(dust)
  let dustTime = 0
  const lightColor = new THREE.Color()
  function updateDust() {
    const profile = lightModes[lightMode]
    for (let i = 0; i < positions.count; i++) {
      const mote = dustAt(i, dustTime, profile)
      positions.setXYZ(i, mote.x, mote.y, mote.z)
      lightColor.copy(sun.color).lerp(lamps[0].color, mote.reflected / (mote.direct + mote.reflected + 0.01))
      colors.setXYZW(i, lightColor.r, lightColor.g, lightColor.b, mote.opacity)
    }
    positions.needsUpdate = colors.needsUpdate = true
  }
`)
  source = patch(source, '  const lamp =', '  const shadow =', `  const lamps = fixtures.map(position => {
    const lamp = new THREE.PointLight(0xffcc86, 0, 15, 2)
    lamp.position.fromArray(position)
    scene.add(lamp)
    return lamp
  })
`)
  source = patch(source, '    lighting: (mode: Lighting)', '    dispose: () =>', '    lighting,\n')
  source = patch(source, '  const reducedMotion =', '  let spinning =', `  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches
  function lighting(mode: Lighting) {
    lightMode = mode
    const profile = lightModes[mode]
    background()
    fixture.emissiveIntensity = mode === "night" ? 2.5 : 0.8
    hemi.intensity = profile.sky
    sun.intensity = profile.power
    sun.color.set(profile.tint)
    sun.position.fromArray(profile.sun)
    fill.intensity = profile.fill
    for (const lamp of lamps) lamp.intensity = profile.lamp / lamps.length
    renderer.toneMappingExposure = profile.exposure
    renderer.shadowMap.needsUpdate = true
    updateDust()
  }
  lighting("day")
`)
  return patch(source, '    if (!reducedMotion) dust.rotation', '    if (now - poseTime', `    if (!reducedMotion && !paused) {
      dustTime += dt
      updateDust()
    }
`)
}

const hook = {
  name: 'portfolio-classroom',
  enforce: 'pre',
  transform(source, id) {
    if (id.endsWith('/src/classroom/scene.ts')) return integrate(source)
    if (id.endsWith('/src/classroom/Classroom.tsx'))
      return source.replace('href="./" className="room-brand"', 'href="/Bradd_VFX/" className="room-brand"')
        .replace('<span>little<span className="brand-italic">spaces</span>', '<span>Room to <span className="brand-italic">Wonder</span>')
  }
}
const result = await build({
  root: sourceRoot,
  configFile: false,
  base: '/creative-leadership/',
  plugins: [hook, react()],
  build: {
    write: false, copyPublicDir: false,
    rollupOptions: {
      external: [sceneModule],
      input: { main: 'index.html', classroom: 'classroom/index.html' }
    }
  }
})
const outputs = result.output
const chunk = outputs.find(item => item.type === 'chunk' && item.name === 'classroom')
if (!chunk?.code.includes(sceneModule)) throw Error('Missing classroom integration')
const htmlPath = resolve(pages, 'classroom/index.html')
const html = readFileSync(htmlPath, 'utf8')
const existing = html.match(/assets\/classroom-[\w-]+\.js/)
if (!existing) throw Error('Missing classroom entry')
for (const file of [...chunk.imports, ...chunk.viteMetadata.importedCss]) {
  if (file === sceneModule) continue
  const dependency = outputs.find(item => item.fileName === file)
  const path = resolve(pages, file)
  const bytes = dependency?.code ?? dependency?.source
  if (!bytes || !existsSync(path) || readFileSync(path, 'utf8').replaceAll('\r\n', '\n') !== bytes.toString())
    throw Error('Review changed classroom dependency ' + basename(file) + ' ' + String(bytes?.length))
}
writeFileSync(resolve(pages, chunk.fileName), chunk.code)
writeFileSync(htmlPath, html.replace(existing[0], chunk.fileName))
console.log(chunk.fileName, sceneModule)
