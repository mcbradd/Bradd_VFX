# Light, water and scene construction

Kana’s dock comparison holds the camera and boat motion fixed. The offscreen tree contributes moving shadows, the water carries isolated glints, wear changes from plank to plank while dampness crosses the seams, and flowers move at different phases. A foreground wind chime gives the focus pull a clear starting point. The reported 3,060 leaves and 9,000 light points describe that shot. For this site, compare one change at a time at the same playback position, camera, resolution and effect intensity. [Original post](https://x.com/kanaworks_ai/status/2138845191582908785)

The links below pin the inspected upstream files. Package versions refer to source manifests. Retain the applicable notices with distributed copies. The existing gallery vendors Three.js r188.

## K01 Three.js

**Trial — filter Undertow’s surface glints.** Three supplies the renderer, scene graph and shader uniforms. The upstream manifest identifies 0.188.0. The local `studies/realtime/vendor/three.core.js` declares revision 188. `studies/undertow/ocean.js` assigns the ceiling material, and `reflection.js` invokes `seaSky` in a double-sided ShaderMaterial. The material passes linear radiance to the existing optics pipeline. [README](https://github.com/mrdoob/three.js/blob/1872dc4af7aaf861eb3018593f325e525f7bcb8b/README.md) · [ShaderMaterial](https://github.com/mrdoob/three.js/blob/1872dc4af7aaf861eb3018593f325e525f7bcb8b/src/materials/ShaderMaterial.js) · [Manifest](https://github.com/mrdoob/three.js/blob/1872dc4af7aaf861eb3018593f325e525f7bcb8b/package.json) · [MIT](https://github.com/mrdoob/three.js/blob/1872dc4af7aaf861eb3018593f325e525f7bcb8b/LICENSE)

The narrow shimmer term in `studies/undertow/water-light.js` peaks at facet 0.042 with a Gaussian exponent of 910. A single pixel can span that peak as the ripple slopes change. Estimate the variance of the facet across a pixel from its screen derivatives. Under a locally linear slope and Gaussian approximation to the pixel footprint, broadening the lobe and scaling its peak preserves the integrated energy. This follows the same principle as the two-dimensional lantern filter in `studies/undertow/nacre.js`.

```glsl
vec2 gradient = vec2(dFdx(facet), dFdy(facet));
float variance = dot(gradient, gradient) / 12.;
float width = 1. + 2. * 910. * variance;
float offset = facet - .042;
float shimmer = exp(-910. * offset * offset / width) * inversesqrt(width);
```

Compare a ceiling-facing view in the final pass at two drawing-buffer sizes, including adjacent frames. Check for broken or popping highlights and preserved broad reflections. A flat facet should reproduce the original response. Verify shader compilation, seek and loop playback. Accept a visible improvement with stable brightness and no obvious frame-time regression. Reject the change if the ceiling is obscured, the improvement is imperceptible or the glints wash out. Refresh versioned imports through the gallery entry when shipping.

## K02 postprocessing

**Rejected — replace the Undertow optics chain.** Version 6.39.7 declares Three versions from 0.168.0 up to but excluding 0.189.0. The current renderer fits. A composer can merge compatible effects into an EffectPass. A depth-of-field pass could shift attention from the diver to the distant creature, and a bloom pass could spread bright photophores. The documented HDR path uses half-float buffers and a final tone mapping effect. [README](https://github.com/pmndrs/postprocessing/blob/e51bb4eb878c6122a42011309c5c5d7dd1fd7ee0/README.md) · [Depth of field](https://github.com/pmndrs/postprocessing/blob/e51bb4eb878c6122a42011309c5c5d7dd1fd7ee0/src/effects/DepthOfFieldEffect.js) · [Manifest](https://github.com/pmndrs/postprocessing/blob/e51bb4eb878c6122a42011309c5c5d7dd1fd7ee0/package.json) · [Zlib](https://github.com/pmndrs/postprocessing/blob/e51bb4eb878c6122a42011309c5c5d7dd1fd7ee0/LICENSE.md)

`studies/undertow/optics.js` already integrates water along the view path, controls focus radius from depth and scales bloom by scene energy. The shot also exposes split and isolated views. A second composer adds full-screen work and requires matching the existing depth convention, exposure and comparison modes. The visible focus and glow controls already serve this use case.

## K03 webgl-noise

**Rejected — add simplex noise to the water shader.** The GLSL `snoise(vec2)` uses arithmetic and avoids a lookup texture. A low-frequency sample in world coordinates could vary the distribution of surface shimmer across the 32-metre field. The README points to Stefan Gustavson’s fork and identifies the authors of the individual noise families. [README](https://github.com/ashima/webgl-noise/blob/6abed1e77ed1e18b181627c35f688eb30c9fe75e/README) · [2D simplex source](https://github.com/ashima/webgl-noise/blob/6abed1e77ed1e18b181627c35f688eb30c9fe75e/src/noise2D.glsl) · [MIT](https://github.com/ashima/webgl-noise/blob/6abed1e77ed1e18b181627c35f688eb30c9fe75e/LICENSE) · [Maintainer fork](https://github.com/stegu/webgl-noise)

The existing `seaSky` combines two differently oriented chop samples with slope and density. `seaCaustic` also uses shared fields, and `water-fields.js` evaluates matching caustics on the CPU. Additional noise would require coordinated sampling across receivers, loop boundaries and world rebasing. The available evidence identifies a narrow sampling problem, so filtering the existing lobe is the smaller change.

## K04 three.quarks

**Rejected — reauthor the Undertow surge as a generic emitter.** The Three package manifest identifies 0.18.0 and requires Three 0.182.0 or later. The example creates a ParticleSystem, adds the emitter and registers it with a BatchedRenderer updated by elapsed time. A billboard system could reproduce a simple spray plume with a bounded lifetime and opacity ramp. The WebGPU path uses a separate batch renderer. [README](https://github.com/Alchemist0823/three.quarks/blob/9d0445c5949c7da570f412ad7007efecd0357886/README.md) · [Three package](https://github.com/Alchemist0823/three.quarks/blob/9d0445c5949c7da570f412ad7007efecd0357886/packages/three.quarks/package.json) · [MIT](https://github.com/Alchemist0823/three.quarks/blob/9d0445c5949c7da570f412ad7007efecd0357886/LICENSE)

`studies/undertow/fx-surge.js` already seeds its motion and defines separate spray, return wake, aeration, debris and drift fields. The aeration and drift capacities alone are 4,300 and 4,800. The pose receives the frame, camera and water state. `fx-light.js` and `fx-optics.js` give these fields distinct illumination and scattering. A conversion would need to reproduce the driven trajectory, direct seeking, depth and occlusion. Batching ordinary billboards offers no established gain for these existing fields.

## K05 lil-gui

**Rejected — add a public tuning panel.** Version 0.21.0 binds object properties to toggles, bounded sliders, lists and color controls. An author could bind a slider to the value of the shaft uniform and compare the result at a fixed time. [README](https://github.com/georgealways/lil-gui/blob/fbd4c363c5c1b158525b111d2716e37e4e10d9b8/README.md) · [Manifest](https://github.com/georgealways/lil-gui/blob/fbd4c363c5c1b158525b111d2716e37e4e10d9b8/package.json) · [MIT](https://github.com/georgealways/lil-gui/blob/fbd4c363c5c1b158525b111d2716e37e4e10d9b8/LICENSE.md)

`studies/undertow/ocean.js` already sets up the shared intensity, shaft, caustic, bloom and focus uniforms. `optics.js` consumes them alongside comparison modes. A second panel could override a value during playback, obscure the scene on a phone and leave the displayed state out of sync. A matched capture with the existing settings provides the needed comparison.

## K06 React Three Fiber

**Rejected — migrate Still Water to React.** Fiber supplies a declarative Three renderer. A Canvas and useFrame callback could own the scene and animate reusable objects. The upstream 9.8.1 manifest requires React 19 below 19.4 and Three 0.156 or later. The project’s compatibility notes pair Fiber 8 with React 18 and Fiber 9 with React 19. [README](https://github.com/pmndrs/react-three-fiber/blob/d23a8b4b6415ba8df3516a37d379c076c5343e28/readme.md) · [Fiber manifest](https://github.com/pmndrs/react-three-fiber/blob/d23a8b4b6415ba8df3516a37d379c076c5343e28/packages/fiber/package.json) · [MIT](https://github.com/pmndrs/react-three-fiber/blob/d23a8b4b6415ba8df3516a37d379c076c5343e28/LICENSE)

`studies/realtime/scenes/still-water.js` receives a shared renderer, asset resolver and abort signal. Its camera is orthographic, and the film explicitly updates its projection and applies orbit offsets. A separate border scene renders after the main image. A migration would need to transfer ownership of camera timing, render order and disposal. Component reuse offers little benefit for this single authored shot.

## K07 Drei

**Rejected — introduce React helpers for the film camera or terrain lighting.** Drei provides Fiber components including cameras, scene helpers and environment controls. Its inspected manifest specifies Fiber 9, React 19 and Three 0.159 or newer. The repository uses a semantic-release placeholder for the version. [README](https://github.com/pmndrs/drei/blob/cde4f6aedb2a8a2cc22ea6b6b5209ce4dca3d823/README.md) · [Manifest](https://github.com/pmndrs/drei/blob/cde4f6aedb2a8a2cc22ea6b6b5209ce4dca3d823/package.json) · [MIT](https://github.com/pmndrs/drei/blob/cde4f6aedb2a8a2cc22ea6b6b5209ce4dca3d823/LICENSE)

A camera helper could configure an orthographic view of Still Water. A contact shadow helper could ground a terrain model in the entity library. The film’s existing camera moves with the authored framing, and the library presents individual assets for inspection. A helper would introduce a React renderer to both workflows. A fixed shadow plane could also suggest contact where the viewer needs to inspect an underside or compare asset bounds.
