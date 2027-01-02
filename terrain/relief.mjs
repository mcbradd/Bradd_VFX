import { terrainShader } from '../studies/principles/terrain.mjs?v=1'

const query = new URLSearchParams(location.search)
const diagnostic = ['probe', 'bench', 'present', 'tour', 'legacy'].some(key => query.get(key) === '1')

// The original bundle composes the map variants from its GLSL templates.
// Supply only the optional snippets and release the reference after startup.
if (!diagnostic) globalThis.terrainRelief = terrainShader
try {
  await import('./app.js?v=relief1')
} finally {
  delete globalThis.terrainRelief
}
