# Reconstruction, simulation and interactive worlds

[Original post](https://x.com/0xnicc0/status/2139062234995200062) · [Map and landscape tools](maps.md)

The final ten entries cover capture, city simulation and exploration. Each decision uses the linked source revision and a specific production requirement. These are source inspections.

## W11 VGGT

Rejected. Estimate camera poses, depth and point tracks from overlapping photos. The COLMAP exporter could supply a starting camera solve for the classroom if a new photo set became available. The authored room already supports repeatable navigation and light changes. A solve would add calibration work without improving its existing collision boundaries. The upstream README distinguishes the commercial checkpoint from the original research checkpoint.

Source revision `a288dd0f14786c93483e45524328726ab7b1b4ce`. VGGT License. [README](https://github.com/facebookresearch/vggt/blob/a288dd0f14786c93483e45524328726ab7b1b4ce/README.md) · [Implementation](https://github.com/facebookresearch/vggt/blob/a288dd0f14786c93483e45524328726ab7b1b4ce/demo_colmap.py) · [License](https://github.com/facebookresearch/vggt/blob/a288dd0f14786c93483e45524328726ab7b1b4ce/LICENSE.txt) · [Site evidence](../../classroom/index.html)

## W12 Nerfstudio

Rejected. Train on a calibrated walk around a prop and export a point cloud or a textured mesh through TSDF or Poisson reconstruction. This could recover missing surfaces on a new scan. The terrain library already supplies selectable models and authored LODs. A novel-view preview would need separate geometry, quantified scale and a fresh LOD review before it could support the existing controls.

Source revision `50e0e3c70c775e89333256213363badbf074f29d`. Apache 2.0. [README](https://github.com/nerfstudio-project/nerfstudio/blob/50e0e3c70c775e89333256213363badbf074f29d/README.md) · [Implementation](https://github.com/nerfstudio-project/nerfstudio/blob/50e0e3c70c775e89333256213363badbf074f29d/nerfstudio/scripts/exporter.py) · [License](https://github.com/nerfstudio-project/nerfstudio/blob/50e0e3c70c775e89333256213363badbf074f29d/LICENSE) · [Site evidence](../../terrain/library/catalog.html)

## W13 SAM 3D Objects

Rejected. The example uses an image with an alpha mask to isolate an object and export a Gaussian splat. A masked view of the emerald could give an initial estimate of its volume. Contour lets visitors rotate the hand and compare model and lighting. A single-view estimate leaves the hidden side and finger contact uncertain, while a splat cannot directly provide the existing mesh comparison.

Source revision `f91db411c50efee93d8db7aeb323885650f6f722`. SAM License for code and checkpoints. [README](https://github.com/facebookresearch/sam-3d-objects/blob/f91db411c50efee93d8db7aeb323885650f6f722/README.md) · [Implementation](https://github.com/facebookresearch/sam-3d-objects/blob/f91db411c50efee93d8db7aeb323885650f6f722/demo.py) · [License](https://github.com/facebookresearch/sam-3d-objects/blob/f91db411c50efee93d8db7aeb323885650f6f722/LICENSE) · [Site evidence](../../studies/contour/index.html)

## W14 kepler.gl

Rejected. The browser tool accepts geospatial datasets and provides a React and Redux embedding path. Its layer actions include visibility and visual channel changes. A trip layer could reveal concentrations in a survey of tracked journeys. The workbench illustrates terrain and individual scene items across two areas, with no trip dataset to analyze. Adding another map would duplicate layer controls and separate the paths from the 3D ground.

Source revision `8bf46b8cf43766c81f2a4b83eb8fda55f2315b55`. MIT. [README](https://github.com/keplergl/kepler.gl/blob/8bf46b8cf43766c81f2a4b83eb8fda55f2315b55/README.md) · [Implementation](https://github.com/keplergl/kepler.gl/blob/8bf46b8cf43766c81f2a4b83eb8fda55f2315b55/src/actions/src/vis-state-actions.ts) · [License](https://github.com/keplergl/kepler.gl/blob/8bf46b8cf43766c81f2a4b83eb8fda55f2315b55/LICENSE) · [Product site](https://kepler.gl/) · [Site evidence](../../terrain/index.html)

## W15 A/B Street

Rejected. The Rust simulation models vehicles, pedestrians and trips. Compare travel times across a changed road network to assess a proposed street layout. The terrain evidence pages measure rendering and pipeline behavior. They lack an urban network and origin–destination records. Simulated congestion would answer a different question from the measured device results. The README points to successor planning tools.

Source revision `0964f29315820c91b171b585eb51e300164e9197`. Apache 2.0. [README](https://github.com/a-b-street/abstreet/blob/0964f29315820c91b171b585eb51e300164e9197/README.md) · [Implementation](https://github.com/a-b-street/abstreet/blob/0964f29315820c91b171b585eb51e300164e9197/sim/src/lib.rs) · [License](https://github.com/a-b-street/abstreet/blob/0964f29315820c91b171b585eb51e300164e9197/LICENSE) · [Site evidence](../../terrain/report/measurements.html)

## W16 CARLA

Rejected. The Unreal simulator exposes vehicle and camera controls through Python. A controlled road run could produce a reference for wheel travel and suspension. Salt Circuit uses a timed pursuit with displaced crust, dust and two camera cuts. An urban drive would require a matching terrain and tire setup before it could help evaluate the track region. The existing shot review already isolates the imprint and tire silhouette.

Source revision `8bc8bde3b344d993d2bf5d811716fb9ee3fbd057`. MIT for CARLA code, CC BY for CARLA assets, separate Unreal terms. [README](https://github.com/carla-simulator/carla/blob/8bc8bde3b344d993d2bf5d811716fb9ee3fbd057/README.md) · [Implementation](https://github.com/carla-simulator/carla/blob/8bc8bde3b344d993d2bf5d811716fb9ee3fbd057/PythonAPI/examples/manual_control.py) · [License](https://github.com/carla-simulator/carla/blob/8bc8bde3b344d993d2bf5d811716fb9ee3fbd057/LICENSE) · [Site evidence](../salt-rally.md)

## W17 Luanti

Rejected. Use its voxel map generator and game rules to test a classroom layout as an editable block world. The classroom’s first-person discoveries depend on individual props and their lighting. Rebuilding the room in a separate engine would require a new interaction model and would discard surface detail. The source post recommends Luanti as a starter tool for building a world.

Source revision `a7d047342d84dd4d967d74b44c89b1c4d3f77625`. LGPL 2.1 or later for engine code, separate asset terms. [README](https://github.com/luanti-org/luanti/blob/a7d047342d84dd4d967d74b44c89b1c4d3f77625/README.md) · [Implementation](https://github.com/luanti-org/luanti/blob/a7d047342d84dd4d967d74b44c89b1c4d3f77625/src/mapgen/mapgen.cpp) · [License](https://github.com/luanti-org/luanti/blob/a7d047342d84dd4d967d74b44c89b1c4d3f77625/LICENSE.txt) · [Site evidence](../../classroom/index.html)

## W18 HY-World 2.0

Rejected. WorldMirror estimates cameras, depth, normals and point clouds from images or video. World expansion adds generated views. A reconstruction could supply a provisional backdrop beyond the classroom windows. The current room needs stable, authored geometry across its lighting states. The license also restricts display of outputs outside its defined territory, which excludes the EU, UK and South Korea. That conflicts with unrestricted public distribution.

Source revision `df9988efb87bfc0f4947eb3889411cf957478b06`. Tencent HY-WORLD 2.0 Community License. [README](https://github.com/Tencent-Hunyuan/HY-World-2.0/blob/df9988efb87bfc0f4947eb3889411cf957478b06/README.md) · [Implementation](https://github.com/Tencent-Hunyuan/HY-World-2.0/blob/df9988efb87bfc0f4947eb3889411cf957478b06/DOCUMENTATION.md) · [License](https://github.com/Tencent-Hunyuan/HY-World-2.0/blob/df9988efb87bfc0f4947eb3889411cf957478b06/License.txt) · [Site evidence](../../classroom/index.html)

## W19 LingBot-World

Rejected. The inference script produces video from a starting image and camera or action controls. An exploratory pass could help plan a camera move through the forest. Forest Delivery needs repeatable poses and a frame-by-frame fruit handoff from arbitrary viewpoints. Generated frames lack the editable contact geometry required for those checks. The upstream latency claim describes its own inference setup.

Source revision `a43bec7f8091c83e9b30b16b912f6fc906236fa6`. Apache 2.0 repository license. [README](https://github.com/Robbyant/lingbot-world/blob/a43bec7f8091c83e9b30b16b912f6fc906236fa6/README.md) · [Implementation](https://github.com/Robbyant/lingbot-world/blob/a43bec7f8091c83e9b30b16b912f6fc906236fa6/generate.py) · [License](https://github.com/Robbyant/lingbot-world/blob/a43bec7f8091c83e9b30b16b912f6fc906236fa6/LICENSE.txt) · [Site evidence](../../studies/forest-delivery/index.html)

## W20 WebGL Water

Rejected. The pool stores height, velocity and two normal components in paired 256 × 256 floating-point textures. A drop changes local height, then a neighbor average drives the next update. The renderer uses the surface for reflection, refraction and caustics. This is a compact model for touch ripples on a flat pool. Tide Pools already combines a scanned bed, precomputed wave fields, short disturbances and depth-dependent optics. A stateful solver would need snapshots or replay to preserve arbitrary seeks across the 18-second loop. It also lacks the existing foam and wet-rock history. Keep the pool as a reference for small disturbances.

Source revision `73eda8be832b649367b25ea5690c1f0181bb56ad`. MIT notice in water.js. [README](https://github.com/evanw/webgl-water/blob/73eda8be832b649367b25ea5690c1f0181bb56ad/README.md) · [Implementation](https://github.com/evanw/webgl-water/blob/73eda8be832b649367b25ea5690c1f0181bb56ad/water.js) · [Renderer](https://github.com/evanw/webgl-water/blob/73eda8be832b649367b25ea5690c1f0181bb56ad/renderer.js) · [Water controls](../../studies/lab/water.js) · [Site evidence](../tide-entry.md)
