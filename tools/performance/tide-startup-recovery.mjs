// From the Pages checkout run node tools/performance/tide-startup-recovery.mjs . [case ...]
// Chrome needs WebGL 2, KHR_parallel_shader_compile and WEBGL_lose_context.
// Each case uses a fresh context. JSON lines go to stdout, exit 1 on failure.
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import express from 'express'
import { chromium } from 'playwright'

const [root='.', ...selected] = process.argv.slice(2)
const batch = true
const cases = [
  'normal', 'serial', 'legacy', 'corrupt', 'delay0', 'delay1',
  'throw0', 'throw1', 'throw2', 'throw3', 'throw9', 'link',
  'loss-poll', 'loss-world', 'loss-draw', 'loss-fade', 'loss-upload'
]
for (const name of selected) assert.ok(cases.includes(name), name)
const app = express()
const lab = readFileSync(resolve(root, 'studies/lab/lab.js'), 'utf8')
const marker = 'if(boiler)renderer.userData={capture}'
assert.equal(lab.split(marker).length, 2)
app.get('/Bradd_VFX/studies/lab/lab.js', (_, res) => {
  res.type('js').send(lab.replace(marker, 'window.monitor(renderer)\n '+marker))
})
app.use('/Bradd_VFX', express.static(resolve(root)))

function instrument({name, batch}) {
  const glPrototype = WebGL2RenderingContext.prototype
  if (name === 'serial') {
    const extension = glPrototype.getExtension
    glPrototype.getExtension = function(key) {
      return key === 'KHR_parallel_shader_compile' ? null : extension.call(this, key)
    }
  }
  if (name === 'legacy') Object.defineProperty(window, 'crypto', {value: undefined})
  const log = window.report = {
    groups: [], uploads: 0, draws: 0, lost: 0, restored: 0, violations: [],
    polls: [], injected: false, premature: false
  }
  window.monitor = renderer => {
    const gl = renderer.getContext()
    const canvas = renderer.domElement
    const video = document.getElementById('preview')
    const loss = gl.getExtension('WEBGL_lose_context')
    log.parallel = renderer.extensions.has('KHR_parallel_shader_compile')
    const lose = () => {
      if (log.injected) return
      log.injected = true
      loss.loseContext()
    }
    canvas.addEventListener('webglcontextlost', event => {
      event.preventDefault()
      log.lost++
      log.draws = 0
      setTimeout(() => loss.restoreContext(), 500)
    })
    canvas.addEventListener('webglcontextrestored', () => { log.restored++; if (!log.draws) { log.aborted = log.groups; log.groups = []; pending.clear() } })
    new MutationObserver(() => {
      if (canvas.classList.contains('live') && name === 'loss-fade' && !log.injected) {
        lose()
        return
      }
      if (canvas.classList.contains('live') && name !== 'loss-fade' &&
        (!log.draws || gl.isContextLost())) log.violations.push('live before valid draw')
      if (video.hidden && (!log.draws || gl.isContextLost())) {
        log.violations.push('preview hidden before valid draw')
      }
    }).observe(document.body, {subtree: true, attributes: true, attributeFilter: ['class', 'hidden']})
    for (const key of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
      const draw = gl[key]
      gl[key] = function(...args) {
        if (gl.getParameter(gl.FRAMEBUFFER_BINDING) === null && !gl.isContextLost()) {
          if (name === 'loss-draw') lose()
          if (!gl.isContextLost()) log.draws++
        }
        return draw.apply(this, args)
      }
    }
    const programs = new WeakMap()
    const pending = new Set()
    let deadline = 0
    const compile = renderer.compile
    renderer.compile = function(...args) {
      const id = log.groups.length
      const group = {id, clip: renderer.clippingPlanes.length, target: !!renderer.getRenderTarget(),
        previousDone: log.groups.at(-1)?.done, done: false}
      log.groups.push(group)
      if (name === 'throw'+id) {
        args[0].traverse(object => {
          for (const material of [object.material].flat()) {
            if (!material) continue
            material.onBeforeCompile = () => {
              log.injected = true
              throw new Error('injected compile '+id)
            }
          }
        })
      }
      const materials = compile.apply(this, args)
      for (const material of materials) {
        const program = renderer.properties.get(material).currentProgram?.program
        if (program) programs.set(program, id)
      }
      if (batch && id === 9) {
        for (const entry of renderer.info.programs) pending.add(entry.program)
      }
      if (id === 2 && name === 'loss-world' && !log.injected) lose()
      return materials
    }
    const parameter = gl.getProgramParameter
    gl.getProgramParameter = function(program, key) {
      const id = programs.get(program)
      if (name === 'loss-poll' && key === 0x91b1 && id < 2 && !log.injected) {
        if (!log.polls.includes(id)) log.polls.push(id)
        if (log.polls.length === 2) queueMicrotask(lose)
        return false
      }
      if (batch && name === 'delay'+id && key === 0x91b1) {
        if (!deadline) deadline = performance.now()+350
        log.injected = true
        if (performance.now() < deadline) return false
      }
      if (batch && name === 'link' && key === gl.LINK_STATUS && pending.has(program)) {
        log.injected = true
        return false
      }
      const result = parameter.call(this, program, key)
      if (batch && key === gl.LINK_STATUS && result) pending.delete(program)
      return result
    }
    const asyncCompile = renderer.compileAsync
    renderer.compileAsync = function(...args) {
      const id = log.groups.length
      const completion = asyncCompile.apply(this, args)
      const group = log.groups[id]
      return completion.then(async () => {
        if (name === 'delay'+id || name === 'reject'+id) {
          log.injected = true
          await new Promise(resolve => setTimeout(resolve, 350))
          if (name === 'reject'+id) throw new Error('injected rejection '+id)
        }
        group.done = true
      })
    }
    const upload = renderer.initTexture
    renderer.initTexture = function(...args) {
      log.uploads++
      if (name === 'loss-upload' && log.uploads === 2) lose()
      if (batch ? pending.size || log.groups.length !== 10 :
        !log.groups[0]?.done || !log.groups[1]?.done) log.premature = true
      return upload.apply(this, args)
    }
    window.snapshot = () => ({
      ...log, live: canvas.classList.contains('live'), hidden: canvas.hidden,
      preview: !video.hidden, ready: video.readyState, contextLost: gl.isContextLost(),
      target: !!renderer.getRenderTarget(), clip: renderer.clippingPlanes.length,
      status: document.getElementById('status').textContent
    })
  }
}

const server = app.listen(0, '127.0.0.1')
await once(server, 'listening')
let browser
try {
  browser = await chromium.launch({channel: 'chrome', args: ['--mute-audio']})
  for (const name of selected.length ? selected : cases) {
    const batched = batch && name !== 'serial'
    const failure = /^(throw|reject|link)/.test(name)
    const page = await browser.newPage({viewport: {width: 1920, height: 1080},
      reducedMotion: name === 'loss-fade' || failure ? 'no-preference' : 'reduce'})
    const errors = []
    const requests = []
    const recovery = name.startsWith('loss-')
    page.on('pageerror', error => errors.push(error.message))
    page.on('console', msg => {
      if (msg.type() === 'error' && !msg.text().includes('injected ') &&
        !(failure && /Tide shader (context lost|link failed)/.test(msg.text())) &&
        !(name === 'corrupt' && msg.text().includes('ERR_ABORTED'))) errors.push(msg.text())
    })
    page.on('request', request => {
      const file = new URL(request.url()).pathname.split('/').at(-1)
      if (/^(reef|drift)-.*\.gz$/.test(file)) requests.push(file)
    })
    if (name === 'corrupt') {
      await page.route('**/reef-fields-*.gz*', route => route.fulfill({body: 'bad gzip'}))
    }
    try {
      await page.addInitScript(instrument, {name, batch: batched})
      await page.goto('http://127.0.0.1:'+server.address().port+'/Bradd_VFX/studies/lab/?study=water',
        {waitUntil: 'domcontentloaded'})
      await page.waitForFunction(recovery => {
        const state = window.snapshot?.()
        return state && (!recovery || state.restored) &&
          (state.status.includes('unavailable') || (state.live && !state.preview))
      }, recovery, {timeout: 60000})
      const state = await page.evaluate(() => window.snapshot())
      assert.deepEqual(errors, [])
      assert.deepEqual(state.violations, [])
      assert.equal(state.premature, false)
      assert.equal(state.contextLost, false)
      assert.equal(state.parallel, name !== 'serial')
      if (name !== 'normal' && !['legacy', 'corrupt', 'serial'].includes(name)) {
        assert.equal(state.injected, true)
      }
      const legacy = ['corrupt', 'legacy'].includes(name)
      assert.equal(requests.filter(file => file.includes('delta')).length, legacy ? 2 : 0)
      assert.equal(requests.filter(file => file.includes('fields')).length, name === 'legacy' ? 0 : 2)
      if (recovery) {
        assert.equal(state.lost, 1)
        assert.equal(state.restored, 1)
        if(['loss-poll','loss-world'].includes(name)){
          assert.equal(state.groups.length,10)
          assert.ok(state.aborted.length>=3)
          assert.equal(state.uploads,4)
        }
      }
      if (failure) {
        assert.ok(state.hidden && !state.live && state.preview && state.status.includes('unavailable'))
        if (batched) assert.ok(!state.target && !state.clip && !state.uploads)
        await page.waitForFunction(() => document.getElementById('preview').readyState >= 2)
      } else {
        assert.ok(state.live && !state.preview && !state.hidden && state.draws > 0)
        if (!recovery) {
          assert.equal(state.uploads, 4)
          assert.deepEqual(state.groups.map(g => g.clip), [0, 0, 0, ...Array(batched ? 7 : 1).fill(1)])
          assert.deepEqual(state.groups.map(g => g.target), [true, false, ...Array(batched ? 8 : 2).fill(true)])
          assert.ok(state.groups.every(g => g.done !== batched))
          if (name === 'serial' || name === 'delay0') {
            assert.equal(state.groups[1].previousDone, name === 'serial')
          }
        }
        const before = await page.evaluate(() => {
          const time = document.getElementById('time')
          time.value = '1263'
          time.dispatchEvent(new Event('input', {bubbles: true}))
          return window.report.draws
        })
        await page.waitForFunction(count => window.report.draws > count, before, {timeout: 8000})
      }
      assert.deepEqual(errors, [])
      console.log(JSON.stringify({name, pass: true, state, requests}))
    } catch (error) {
      const state = await page.evaluate(() => window.snapshot?.() ?? window.report).catch(() => null)
      console.log(JSON.stringify({name, pass: false, error: error.message, state, errors, requests}))
      process.exitCode = 1
    } finally {
      await page.context().close()
    }
  }
} finally {
  await browser?.close()
  server.close()
}
